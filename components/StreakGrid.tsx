"use client";

import type { Entry } from "@/lib/types";

function score(entry: Entry) { return Object.values(entry.rules).filter(Boolean).length; }

export function StreakGrid({ entries }: { entries: Entry[] }) {
  const byDay = new Map(entries.map((entry) => [entry.day, entry]));
  return <section aria-labelledby="grid-heading" className="rounded-2xl border border-white/10 bg-[#121218] p-4 sm:p-6">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="mono text-[10px] uppercase tracking-[.18em] text-[#2ee6d6]">The scoreboard</p><h2 id="grid-heading" className="display text-3xl">75 DAYS. NO GAPS.</h2></div><div className="flex gap-3 text-[10px] uppercase text-white/50"><span><i className="mr-1 inline-block h-2 w-2 bg-[#ff4d2e]" />Perfect</span><span><i className="mr-1 inline-block h-2 w-2 bg-[#2ee6d6]" />Partial</span><span><i className="mr-1 inline-block h-2 w-2 bg-white/10" />Open</span></div></div>
    <div className="grid grid-cols-5 gap-2 sm:grid-cols-10 md:grid-cols-[repeat(15,minmax(0,1fr))]">
      {Array.from({ length: 75 }, (_, i) => { const day = i + 1; const entry = byDay.get(day); const points = entry ? score(entry) : 0; const klass = !entry ? "bg-white/[.07] text-white/35" : points === 5 ? "bg-[#ff4d2e] text-black" : "bg-[#2ee6d6] text-black"; return <a key={day} href={entry ? `#day-${day}` : undefined} aria-label={entry ? `Day ${day}: ${points} of 5 rules complete` : `Day ${day}: not logged`} className={`grid-cell relative flex items-center justify-center rounded-sm text-sm font-extrabold ${klass}`}>{day}{entry && <span className="absolute bottom-1 text-[8px] opacity-70">{points}/5</span>}</a>; })}
    </div>
  </section>;
}
