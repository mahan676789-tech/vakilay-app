import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const course = await db.course.findFirst({
    include: {
      stations: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            select: {
              id: true, number: true, title: true, subtitle: true,
              readingMinutes: true, order: true, stationId: true,
              _count: { select: { checkpoints: true, flashcards: true } },
            },
          },
        },
      },
    },
  });
  const laws = await db.law.findMany({ orderBy: { order: "asc" } });
  const progress = await db.progress.findMany();
  const checkpoints = await db.checkpoint.findMany({
    orderBy: { code: "asc" },
    include: { lesson: { select: { title: true } } },
  });
  const [xpAgg, answers, correct, activeDays] = await Promise.all([
    db.xpEvent.aggregate({ _sum: { amount: true } }),
    db.quizAnswer.count(),
    db.quizAnswer.count({ where: { correct: true } }),
    db.quizAnswer.findMany({ select: { createdAt: true }, distinct: ["createdAt"] }),
  ]);
  const days = new Set(activeDays.map(a => a.createdAt.toISOString().slice(0, 10))).size;
  return NextResponse.json({
    course,
    laws,
    progress,
    checkpoints: checkpoints.map(c => ({
      id: c.id, code: c.code, kind: c.kind, question: c.question,
      options: JSON.parse(c.options), correctIndex: c.correctIndex,
      explanation: c.explanation, lessonTitle: c.lesson.title,
    })),
    profile: {
      xp: xpAgg._sum.amount ?? 0,
      answers,
      correct,
      accuracy: answers ? Math.round((correct / answers) * 100) : 24,
      streak: Math.max(1, days),
    },
  });
}
