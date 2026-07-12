import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Entry, TrackerMedia } from "@/lib/types";
import { LogForm } from "@/components/LogForm";

export const dynamic = "force-dynamic";

export default async function LogPage({ searchParams }: { searchParams: { day?: string } }) {
  if (!await requireAdmin()) redirect("/login");
  const day = Number(searchParams.day);
  let entry: Entry | null = null; let media: TrackerMedia[] = [];
  if (Number.isInteger(day) && day >= 1 && day <= 75) {
    const supabase = createClient();
    const [{ data: entryData }, { data: mediaData }] = await Promise.all([supabase.from("entries").select("*").eq("day", day).maybeSingle(), supabase.from("media").select("*").eq("entry_day", day).order("created_at")]);
    entry = entryData as Entry | null; media = (mediaData ?? []) as TrackerMedia[];
  }
  return <main className="min-h-screen bg-[#0b0b0f] px-5 py-7 sm:px-8"><LogForm entry={entry} existingMedia={media} initialDay={Number.isInteger(day) && day >= 1 && day <= 75 ? day : undefined} /></main>;
}
