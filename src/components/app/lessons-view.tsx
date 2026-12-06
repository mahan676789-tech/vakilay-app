"use client";

import { useState } from "react";
import { BookOpen, Target, Layers, ChevronDown, CheckCircle2 } from "lucide-react";
import type { StationData } from "./dashboard-view";

export function LessonsView({
  stations, progress, onOpenLesson,
}: {
  stations: StationData[]; progress: { lessonKey: string; percent: number }[];
  onOpenLesson: (id: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(stations[0]?.id ?? null);
  const pMap = new Map(progress.map(p => [p.lessonKey, p.percent]));

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-28 pt-6">
      <h1 className="font-logo text-2xl sm:text-3xl font-extrabold mb-1">درس‌نامه‌ها</h1>
      <p className="text-sm text-[#9A9AA2] mb-5">حقوق مدنی ۱ — فصل اول: اشخاص، در ۶ ایستگاه</p>

      <div className="grid gap-3">
        {stations.map(s => {
          const done = s.lessons.filter(l => (pMap.get(l.id) ?? 0) >= 90).length;
          const isOpen = open === s.id;
          return (
            <div key={s.id} className="card-vk overflow-hidden">
              <button
                onClick={() => setOpen(isOpen ? null : s.id)}
                className="w-full p-4 sm:p-5 flex items-center gap-3 text-right"
                aria-expanded={isOpen}
              >
                <span className="w-10 h-10 rounded-xl btn-gold flex items-center justify-center font-extrabold shrink-0">
                  {s.order}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm sm:text-base font-bold truncate">{s.title}</span>
                  <span className="block text-[11px] text-[#9A9AA2] mt-0.5">
                    {s.lessons.length} درس · {done} خوانده‌شده
                  </span>
                </span>
                <ChevronDown size={18} className={`text-[#9A9AA2] transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen ? (
                <div className="px-3 pb-3 grid gap-2">
                  {s.lessons.map(l => {
                    const p = pMap.get(l.id) ?? 0;
                    const isDone = p >= 90;
                    const isCk = l._count.checkpoints > 0;
                    const isFc = l._count.flashcards > 0 && !isCk;
                    return (
                      <button
                        key={l.id}
                        onClick={() => onOpenLesson(l.id)}
                        className="flex items-center gap-3 rounded-xl border border-[#2B2B31] bg-[#141417] px-3.5 py-3 hover:border-[#e8b54d] transition-colors text-right"
                      >
                        {isDone ? (
                          <CheckCircle2 size={18} className="text-[#3fbf7f] shrink-0" />
                        ) : isCk ? (
                          <Target size={18} className="text-[#f0c75e] shrink-0" />
                        ) : isFc ? (
                          <Layers size={18} className="text-[#7fd1ae] shrink-0" />
                        ) : (
                          <BookOpen size={18} className="text-[#9A9AA2] shrink-0" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm truncate">{l.title}</span>
                          {l.subtitle ? <span className="block text-[10px] text-[#9A9AA2] truncate">{l.subtitle}</span> : null}
                        </span>
                        <span className="text-[10px] text-[#9A9AA2] shrink-0">{l.readingMinutes}′</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
