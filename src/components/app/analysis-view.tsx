"use client";

import { BarChart3, Star, Target, Flame, BookOpen } from "lucide-react";
import type { AppData } from "./dashboard-view";

export function AnalysisView({ data }: { data: AppData | null }) {
  if (!data?.course) return null;
  const { course, profile, progress } = data;
  const pMap = new Map(progress.map(p => [p.lessonKey, p.percent]));
  const all = course.stations.flatMap(s => s.lessons);
  const done = all.filter(l => (pMap.get(l.id) ?? 0) >= 90).length;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-28 pt-6">
      <h1 className="font-logo text-2xl sm:text-3xl font-extrabold flex items-center gap-2 mb-5">
        <BarChart3 size={24} className="text-[#e8b54d]" /> تحلیل من
      </h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Big icon={<Star size={20} />} v={profile.xp} l="امتیاز تجربه" />
        <Big icon={<Target size={20} />} v={`${profile.accuracy}٪`} l="دقت پاسخ‌ها" />
        <Big icon={<Flame size={20} />} v={profile.streak} l="روز پیاپی" />
        <Big icon={<BookOpen size={20} />} v={`${done}/${all.length}`} l="درس خوانده‌شده" />
      </div>

      <section className="card-vk p-5 mt-4">
        <h2 className="font-logo font-bold mb-4">پیشرفت به تفکیک ایستگاه</h2>
        <div className="grid gap-4">
          {course.stations.map(s => {
            const d = s.lessons.filter(l => (pMap.get(l.id) ?? 0) >= 90).length;
            const pct = s.lessons.length ? Math.round((d / s.lessons.length) * 100) : 0;
            return (
              <div key={s.id}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-semibold">{s.subtitle} — {s.title}</span>
                  <span className="text-[#f0c75e]">{pct}٪</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#1E1E23] overflow-hidden">
                  <div className="h-full bg-gradient-to-l from-[#f0c75e] to-[#c9932f] rounded-full" style={{ width: `${Math.max(pct, 2)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card-vk p-5 mt-4">
        <h2 className="font-logo font-bold mb-3">نقاط قوت و تمرکز</h2>
        <ul className="text-sm leading-8 text-[#D4D4D8] list-disc ps-5">
          <li>دقت فعلی پاسخ‌های تو {profile.accuracy}٪ است؛ با مرور فلش‌کارت‌ها بالاتر می‌رود.</li>
          <li>پاسخ‌های ثبت‌شده: {profile.answers} — درست: {profile.correct}</li>
          <li>هر پاسخ درست ۱۰ امتیاز تجربه دارد؛ با تمرین سریع سریع‌تر جمع می‌شود.</li>
        </ul>
      </section>
    </div>
  );
}

function Big({ icon, v, l }: { icon: React.ReactNode; v: React.ReactNode; l: string }) {
  return (
    <div className="card-vk p-5 flex flex-col items-center gap-1.5 text-center">
      <span className="w-11 h-11 rounded-full bg-[#1E1E23] border border-[#33333A] flex items-center justify-center text-[#f0c75e]">{icon}</span>
      <span className="text-2xl font-extrabold" style={{ fontVariantNumeric: "tabular-nums" }}>{v}</span>
      <span className="text-[11px] text-[#9A9AA2]">{l}</span>
    </div>
  );
}
