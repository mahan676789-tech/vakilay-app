import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.lessonId) return NextResponse.json({ error: "lessonId required" }, { status: 400 });
  const percent = Math.max(0, Math.min(100, Math.round(body.percent ?? 0)));
  const scrollY = Math.max(0, Math.round(body.scrollY ?? 0));
  const p = await db.progress.upsert({
    where: { lessonKey: String(body.lessonId) },
    create: { lessonKey: String(body.lessonId), percent, scrollY },
    update: { percent, scrollY, updatedAt: new Date() },
  });
  return NextResponse.json({ ok: true, progress: p });
}
