import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Entry, TrackerMedia } from "@/lib/types";
import { StreakGrid } from "@/components/StreakGrid";
import { Feed } from "@/components/Feed";

export const dynamic = "force-dynamic";

function statify(entries: Entry[]) {
  const days = new Set(entries.map((entry) => entry.day));
  const last = Math.max(0, ...days);
  let streak = 0; for (let day = last; day > 0 && days.has(day); day--) streak++;
  return { last, streak, logged: days.size, perfect: entries.filter((e) => Object.values(e.rules).every(Boolean)).length };
}

export default async function Home() {
  const supabase = createClient();
  const [{ data: entriesData, error: entriesError }, { data: mediaData, error: mediaError }, { data: authData }] = await Promise.all([
    supabase.from("entries").select("*").order("day", { ascending: false }),
    supabase.from("media").select("*").order("created_at", { ascending: true }),
    supabase.auth.getUser()
  ]);
  const entries = (entriesData ?? []) as Entry[];
  const media = (mediaData ?? []) as TrackerMedia[];
  const byDay = new Map<number, TrackerMedia[]>();
  media.forEach((item) => { const { data } = supabase.storage.from("media").getPublicUrl(item.storage_path); const list = byDay.get(item.entry_day) ?? []; list.push({ ...item, url: data.publicUrl }); byDay.set(item.entry_day, list); });
  const hydrated = entries.map((entry) => ({ ...entry, media: byDay.get(entry.day) ?? [] }));
  const stats = statify(hydrated);
  const dataUnavailable = entriesError || mediaError;
  const signedInOwner = Boolean(process.env.ADMIN_USER_ID && authData.user?.id === process.env.ADMIN_USER_ID);
  return <main className="min-h-screen overflow-hidden"><section className="noise border-b border-white/10"><div className="mx-auto max-w-6xl px-5 py-5 sm:px-8"><nav className="flex items-center justify-between"><Link href="/" className="mono text-xs font-bold tracking-[.18em]">75<span className="text-[#ff4d2e]">HARD</span> / LOG</Link>{signedInOwner ? <Link href="/log" className="rounded-full border border-[#2ee6d6]/70 px-4 py-2 text-xs font-bold text-[#2ee6d6]">LOG TODAY →</Link> : <Link href="/login" className="rounded-full border border-white/20 px-4 py-2 text-xs font-bold transition hover:border-[#2ee6d6] hover:text-[#2ee6d6]">OWNER SIGN IN</Link>}</nav><div className="py-16 sm:py-24"><p className="mono text-xs uppercase tracking-[.2em] text-[#2ee6d6]">No compromises. Daily proof.</p><div className="mt-4 flex flex-wrap items-end gap-x-5"><h1 className="display text-[clamp(5rem,19vw,13rem)] leading-[.78]">DAY <span className="text-[#ff4d2e]">{stats.last || "00"}</span></h1><p className="mb-1 max-w-xs text-base leading-6 text-white/65 sm:mb-3">One day at a time. Every workout, every page, every promise kept in public.</p></div><p className="display mt-8 text-2xl tracking-wide text-white/90">OUT OF 75. <span className="text-[#2ee6d6]">STAY HARD.</span></p></div></div></section>
  <div className="mx-auto max-w-6xl space-y-8 px-5 py-8 sm:px-8 sm:py-12"><section aria-label="Challenge statistics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Current streak", stats.streak], ["Days logged", stats.logged], ["Days remaining", 75 - stats.logged], ["Perfect days", stats.perfect]].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-white/10 bg-[#121218] p-4"><p className="mono text-[10px] uppercase tracking-wider text-white/45">{label}</p><p className="display mt-2 text-4xl text-[#f5f2ed]">{value}</p></div>)}</section>
  {dataUnavailable && <p className="rounded-lg border border-[#ff4d2e]/40 bg-[#ff4d2e]/10 p-3 text-sm text-white/75">The public log is not connected yet. Add your Supabase environment variables and run the schema to bring it online.</p>}
  <StreakGrid entries={hydrated} /><Feed entries={hydrated} /></div><footer className="border-t border-white/10 px-5 py-8 text-center mono text-[10px] tracking-widest text-white/35">75 HARD / DAILY ACCOUNTABILITY</footer></main>;
}
