"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { VakiloScaleIcon } from "./vakilo-scale-icon";

export type LawItem = { id: string; group: string; code: string; title: string; body: string };

export function LawsView({ laws }: { laws: LawItem[] }) {
  const [q, setQ] = useState("");
  const filtered = laws.filter(
    l => !q.trim() || l.title.includes(q) || l.body.includes(q) || l.code.includes(q),
  );
  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pb-28 pt-6">
      <h1 className="font-logo text-2xl sm:text-3xl font-extrabold flex items-center gap-2 mb-1">
        <VakiloScaleIcon size={22} className="text-[#e8b54d]" /> قوانین
      </h1>
      <p className="text-sm text-[#9A9AA2] mb-4">مواد ارجاع‌شده در درسنامهٔ اشخاص</p>
      <div className="relative max-w-xl mb-4">
        <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9A9AA2]" />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="جستجوی شماره ماده یا متن…"
          className="w-full rounded-xl border border-[#2B2B31] bg-[#141417] py-3 pr-10 pl-4 text-sm outline-none focus:border-[#e8b54d]"
        />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {filtered.map(l => (
          <div key={l.id} className="card-vk p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-bold text-[#f0c75e]">{l.title}</span>
              <span className="text-[10px] text-[#9A9AA2]">{l.group}</span>
            </div>
            <p className="text-xs leading-6 text-[#D4D4D8]">{l.body}</p>
          </div>
        ))}
        {!filtered.length ? (
          <p className="text-sm text-[#9A9AA2] py-8 text-center sm:col-span-2">چیزی پیدا نشد.</p>
        ) : null}
      </div>
    </div>
  );
}
