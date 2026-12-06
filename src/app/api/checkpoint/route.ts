import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.checkpointId || typeof body.correct !== "boolean") {
    return NextResponse.json({ error: "checkpointId and correct required" }, { status: 400 });
  }
  await db.quizAnswer.create({
    data: { checkpointId: String(body.checkpointId), correct: !!body.correct },
  });
  const gained = body.correct ? 10 : 2;
  await db.xpEvent.create({
    data: { amount: gained, reason: String(body.code ?? "checkpoint") },
  });
  const total = await db.xpEvent.aggregate({ _sum: { amount: true } });
  return NextResponse.json({ ok: true, xpGained: gained, totalXp: total._sum.amount ?? 0 });
}
