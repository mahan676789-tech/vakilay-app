"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Layers, Target } from "lucide-react";

export type CheckpointData = {
  id: string; code: string; kind: string; question: string;
  options: string[]; correctIndex: number; explanation: string;
  tag?: string | null; lessonTitle?: string;
};

/**
 * Inline checkpoint (نقطهٔ کنترلی).
 * CRITICAL (user bug fix): answering NEVER scrolls or jumps the page —
 * feedback renders in place, no scrollIntoView / focus scrolling anywhere.
 */
export function CheckpointCard({ cp, index, onAnswered }: { cp: CheckpointData; index?: number; onAnswered?: (correct: boolean) => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const correct = picked === cp.correctIndex;

  const choose = (i: number) => {
    if (answered) return;
    setPicked(i);
    setAnswered(true);
    const ok = i === cp.correctIndex;
    fetch("/api/checkpoint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checkpointId: cp.id, code: cp.code, correct: ok }),
    })
      .then(r => r.json())
      .then((d) => {
        if (d?.ok) toast.success(`+${d.xpGained} امتیاز تجربه`, { description: ok ? "آفرین! پاسخ درست بود" : "اشکالی ندارد — توضیح را بخوان" });
      })
      .catch(() => {});
    onAnswered?.(ok);
  };

  return (
    <div className="card-vk p-5 sm:p-6 my-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E1E23] btn-gold rounded-full px-3 py-1">
          <Target size={13} /> نقطهٔ کنترلی {typeof index === "number" ? `${index + 1}` : ""}
        </span>
        {cp.tag ? <span className="text-[11px] text-[#9A9AA2] truncate">{cp.tag}</span> : null}
      </div>
      <p className="font-semibold leading-8 text-[15px] sm:text-base">{cp.question}</p>
      <div className="grid gap-2 mt-4">
        {cp.options.map((opt, i) => {
          const isCorrect = i === cp.correctIndex;
          const isPicked = i === picked;
          let cls = "border-[#2B2B31] hover:border-[#e8b54d] hover:bg-[#1E1E23]";
          if (answered && isCorrect) cls = "border-[#3fbf7f] bg-[#12301f]";
          else if (answered && isPicked && !isCorrect) cls = "border-[#e4574d] bg-[#331717]";
          else if (answered) cls = "border-[#2B2B31] opacity-60";
          return (
            <button
              key={i}
              type="button"
              onClick={() => choose(i)}
              disabled={answered}
              className={`w-full text-right rounded-xl border px-4 py-3 text-sm leading-7 transition-colors ${cls}`}
            >
              <span className="flex items-start gap-2.5">
                <span className="shrink-0 mt-1">
                  {answered && isCorrect ? <CheckCircle2 size={17} className="text-[#3fbf7f]" />
                    : answered && isPicked ? <XCircle size={17} className="text-[#e4574d]" />
                    : <span className="inline-block w-4 h-4 rounded-full border border-[#9A9AA2]" />}
                </span>
                <span>{opt}</span>
              </span>
            </button>
          );
        })}
      </div>
      {answered && cp.explanation ? (
        <div className="mt-4 rounded-xl border border-[#33333A] bg-[#1B1B1F] p-4 text-sm leading-7 text-[#D4D4D8]">
          <b className={correct ? "text-[#3fbf7f]" : "text-[#e8b54d]"}>
            {correct ? "درست! " : "پاسخ درست: گزینهٔ " + faNum(cp.correctIndex + 1) + ". "}
          </b>
          {cp.explanation}
        </div>
      ) : null}
    </div>
  );
}

export function FlashcardRow({ front, back, label }: { front: string; back: string; label?: string | null }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setFlipped(f => !f)}
      className="card-vk p-5 w-full text-right min-h-[104px] flex flex-col justify-center gap-2 transition-transform active:scale-[0.99]"
    >
      <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9A9AA2]">
        <Layers size={12} /> {label || "فلش‌کارت"} — {flipped ? "پاسخ" : "برای دیدن پاسخ بزن"}
      </span>
      <span className="text-sm leading-7">{flipped ? back : front}</span>
    </button>
  );
}

export function faNum(n: number): string {
  return String(n).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[+d]);
}
