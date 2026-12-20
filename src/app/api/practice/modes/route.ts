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
        .sort((a, b) => {
          const civil = (name: string) => {
            const normalized = name.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
              .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
            const match = normalized.match(/مدنی\s*(\d+)/);
            return match ? Number(match[1]) : null;
          };
          const an = civil(a.name), bn = civil(b.name);
          return an !== null && bn !== null ? an - bn : a.order - b.order;
        });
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
  const requestedLimit = Number(searchParams.get('limit') || '10');
  const limit = Number.isFinite(requestedLimit) ? Math.min(30, Math.max(1, Math.floor(requestedLimit))) : 10;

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

  const candidates = shuffle(questions);

  // Match only complete words: for example «کار» must not blank «کارخانه».
  function maskAnswer(text: string, answer: string): string | null {
    if (!text || !answer) return null;
    const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_])(${escaped})(?=$|[^\\p{L}\\p{N}_])`, 'gu');
    let matches = 0;
    const result = text.replace(pattern, (_match, prefix: string) => { matches++; return prefix + '......'; });
    return matches ? result : null;
  }
  const blankText = (q: typeof questions[number]): { sentence: string; fromStem: boolean } | null => {
    const choices = [q.choice1, q.choice2, q.choice3, q.choice4];
    const answer = choices[q.correctChoice - 1]?.trim();
    if (!answer || answer.length < 3 || choices.filter(c => c?.trim() === answer).length !== 1) return null;
    // If the stem contains the answer, use the stem as the blank, never as context.
    const maskedStem = maskAnswer(q.stem, answer);
    if (maskedStem) return { sentence: maskedStem, fromStem: true };
    // Avoid exposing a spelling-normalised answer in the context.
    if (faNorm(q.stem).includes(faNorm(answer))) return null;
    const maskedExplanation = maskAnswer(q.explanation, answer);
    return maskedExplanation ? { sentence: maskedExplanation, fromStem: false } : null;
  };

  // Select blank candidates from the full fetched pool, not only an arbitrary first slice.
  if (mode === 'mcq') {
    const selectedBlanks = candidates.map(q => ({ q, blank: blankText(q) }))
      .filter((item): item is { q: typeof questions[number]; blank: { sentence: string; fromStem: boolean } } => item.blank !== null)
      .slice(0, Math.max(1, Math.floor(Math.min(limit, candidates.length) / 2)));
    const blankById = new Map(selectedBlanks.map(item => [item.q.id, item.blank]));
    const remaining = candidates.filter(q => !blankById.has(q.id)).slice(0, Math.max(0, limit - selectedBlanks.length));
    const picked = shuffle([...selectedBlanks.map(item => item.q), ...remaining]);
    return NextResponse.json({ questions: picked.map((q, i) => {
      const choices = [q.choice1, q.choice2, q.choice3, q.choice4];
      const blank = blankById.get(q.id);
      const common = { stem: blank?.fromStem ? blank.sentence : q.stem, choices, correctChoice: q.correctChoice,
        explanation: q.explanation, hint: q.hint, difficulty: q.difficulty, year: q.year, topic: q.topic };
      if (blank) return { ...common, id: `${q.id}#bl${i}`, realQuestionId: q.id, sentence: blank.sentence, format: 'blank' as const };
      return { ...common, id: q.id, format: 'mcq' as const };
    }) });
  }

  const picked = candidates.slice(0, limit);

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
