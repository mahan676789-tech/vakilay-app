// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

/**
 * API حالت‌های تمرین — فلش‌کارت / درست و غلط / چهارگزینه‌ای / جا خالی
 *
 * GET ?meta=1                          → درس‌ها + فصل‌ها + تعداد سوال/کارت هرکدام
 * GET ?mode=mcq&subjectId&chapter&limit → سوالات فرمت‌شده برای آن حالت
 *   mode = mcq | truefalse | blank
 */

// نرمال‌سازی متن فارسی برای تشخیص «پاسخ داخل توضیحات»
function faNorm(s: string): string {
  return (s || '')
    .replace(/\u200c/g, ' ')
    .replace(/ك/g, 'ک')
    .replace(/ي/g, 'ی')
    .replace(/ة/g, 'ه')
    .replace(/[«»"'(),.،؛:!؟?\-\u0640]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);

  // ============ META: درس‌ها + فصل‌ها ============
  if (searchParams.get('meta')) {
    const subjects = await db.subject.findMany({
      orderBy: { order: 'asc' },
      select: { id: true, slug: true, title: true, description: true, color: true, icon: true },
    });

    const topics = await db.topic.findMany({
      select: {
        id: true, subjectId: true, chapter: true, chapterDesc: true, chapterOrder: true,
        _count: { select: { questions: true } },
      },
    });

    const flashCounts = await db.flashcard.groupBy({
      by: ['subjectId'],
      _count: { _all: true },
    });
    const flashMap: Record<string, number> = {};
    flashCounts.forEach(f => { if (f.subjectId) flashMap[f.subjectId] = f._count._all; });

    const meta = subjects.map(s => {
      const st = topics.filter(t => t.subjectId === s.id);
      // تجمیع مبحث‌ها بر اساس فصل
      const chapterMap: Record<string, { name: string; desc: string | null; order: number; topics: number; questions: number }> = {};
      st.forEach(t => {
        const key = t.chapter || 'بدون فصل';
        if (!chapterMap[key]) chapterMap[key] = {
          name: key,
          desc: t.chapterDesc || null,
          order: t.chapterOrder || 1,
          topics: 0,
          questions: 0,
        };
        chapterMap[key].topics += 1;
        chapterMap[key].questions += t._count.questions;
      });
      const chapters = Object.values(chapterMap)
        .filter(c => c.name !== 'بدون فصل' || st.length === 1)
        .sort((a, b) => a.order - b.order);
      const totalQuestions = st.reduce((sum, t) => sum + t._count.questions, 0);
      return {
        id: s.id, slug: s.slug, title: s.title, description: s.description, color: s.color, icon: s.icon,
        topics: st.length,
        questions: totalQuestions,
        flashcards: flashMap[s.id] || 0,
        chapters,
      };
    });

    return NextResponse.json({ subjects: meta });
  }

  // ============ سوالات یک حالت ============
  const mode = searchParams.get('mode') || 'mcq';
  const subjectId = searchParams.get('subjectId') || undefined;
  const chapter = searchParams.get('chapter') || undefined;
  const limit = Math.min(30, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)));

  const topicWhere: any = {};
  if (subjectId) topicWhere.subjectId = subjectId;
  if (chapter) topicWhere.chapter = chapter;

  const questions = await db.question.findMany({
    where: { topic: topicWhere },
    take: Math.min(60, limit * 4),
    orderBy: { createdAt: 'desc' },
    include: {
      topic: {
        select: {
          id: true, title: true, chapter: true,
          subject: { select: { id: true, title: true, slug: true, color: true, icon: true } },
        },
      },
    },
  });

  if (questions.length === 0) {
    return NextResponse.json({ questions: [] });
  }

  const picked = shuffle(questions).slice(0, limit);

  // ===== چهارگزینه‌ای =====
  if (mode === 'mcq') {
    return NextResponse.json({
      questions: picked.map(q => ({
        id: q.id,
        stem: q.stem,
        choices: [q.choice1, q.choice2, q.choice3, q.choice4],
        correctChoice: q.correctChoice,
        explanation: q.explanation,
        hint: q.hint,
        difficulty: q.difficulty,
        year: q.year,
        topic: q.topic,
        format: 'mcq' as const,
      })),
    });
  }

  // ===== درست و غلط — از دل سوالات چهارگزینه‌ای =====
  if (mode === 'truefalse') {
    return NextResponse.json({
      questions: picked.map((q, i) => {
        const allChoices = [q.choice1, q.choice2, q.choice3, q.choice4];
        const wrongs = allChoices.filter((_, idx) => idx + 1 !== q.correctChoice);
        const claimCorrect = i % 2 === 0 || wrongs.length === 0;
        const claim = claimCorrect
          ? allChoices[q.correctChoice - 1]
          : wrongs[Math.floor(Math.random() * wrongs.length)];
        return {
          id: `${q.id}#tf${claimCorrect ? 'y' : 'n'}${i}`,
          realQuestionId: q.id,
          stem: q.stem,
          claim,
          choices: ['درست', 'غلط'],
          correctChoice: claimCorrect ? 1 : 2,
          explanation: q.explanation,
          hint: q.hint,
          difficulty: q.difficulty,
          year: q.year,
          topic: q.topic,
          format: 'truefalse' as const,
        };
      }),
    });
  }

  // ===== جا خالی — جمله با جای خالی + ۴ گزینه =====
  if (mode === 'blank') {
    const out = picked.map((q, i) => {
      const choices = [q.choice1, q.choice2, q.choice3, q.choice4];
      const correctText = choices[q.correctChoice - 1];
      const nExp = faNorm(q.explanation);
      const nAns = faNorm(correctText || '');
      let sentence = '';
      if (correctText && nAns.length >= 3 && nExp.includes(nAns)) {
        // جای پاسخ درست را در توضیحات خالی می‌کنیم
        sentence = q.explanation.replace(correctText.trim(), '......');
      } else if (correctText && nAns.length >= 3 && faNorm(q.stem).includes(nAns)) {
        sentence = q.stem.replace(correctText.trim(), '......');
      } else {
        sentence = q.stem;
      }
      const shuffled = shuffle(choices.map((c, idx) => ({ text: c, orig: idx + 1 })));
      return {
        id: `${q.id}#bl${i}`,
        realQuestionId: q.id,
        sentence,
        choices: shuffled.map(c => c.text),
        correctChoice: shuffled.findIndex(c => c.orig === q.correctChoice) + 1,
        explanation: q.explanation,
        hint: q.hint,
        difficulty: q.difficulty,
        year: q.year,
        topic: q.topic,
        format: 'blank' as const,
      };
    });
    return NextResponse.json({ questions: out });
  }

  return NextResponse.json({ error: 'unknown mode' }, { status: 400 });
}
