"use client";

import { useEffect, useState } from "react";
import type { TrackerMedia } from "@/lib/types";

export function MediaGallery({ media }: { media: TrackerMedia[] }) {
  const [selected, setSelected] = useState<TrackerMedia | null>(null);
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);
  if (!media.length) return null;
  return <><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{media.map((item) => <button type="button" key={item.id} onClick={() => setSelected(item)} className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-white/5 text-left">{item.type === "image" ? <img src={item.url} alt="75 Hard progress" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" /> : <video src={item.url} className="h-full w-full object-cover" preload="metadata" muted />}{item.type === "video" && <span className="absolute inset-0 grid place-items-center bg-black/25 text-2xl">▶</span>}</button>)}</div>
  {selected && <div role="dialog" aria-modal="true" aria-label="Media preview" onClick={() => setSelected(null)} className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"><button type="button" onClick={(e) => { e.stopPropagation(); setSelected(null); }} className="absolute right-5 top-4 text-2xl" aria-label="Close preview">×</button><div onClick={(e) => e.stopPropagation()} className="max-h-full max-w-5xl">{selected.type === "image" ? <img src={selected.url} alt="Full-size 75 Hard progress" className="max-h-[88vh] max-w-full rounded-lg object-contain" /> : <video src={selected.url} controls autoPlay className="max-h-[88vh] max-w-full rounded-lg" />}</div></div>}</>;
}
