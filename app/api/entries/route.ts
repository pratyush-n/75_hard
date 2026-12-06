import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { emptyRules, type Rules } from "@/lib/types";

const textFields = ["workout1", "workout2", "diet", "reading", "notes"] as const;
const isRuleSet = (value: unknown): value is Rules => typeof value === "object" && value !== null && Object.keys(emptyRules).every((key) => typeof (value as Record<string, unknown>)[key] === "boolean");

async function isOwner() { return Boolean(await requireAdmin()); }

export async function POST(request: Request) {
  if (!await isOwner()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json(); const day = Number(body.day); const date = new Date(body.date);
    if (!Number.isInteger(day) || day < 1 || day > 75 || Number.isNaN(date.valueOf()) || !isRuleSet(body.rules)) return NextResponse.json({ error: "Invalid entry data." }, { status: 400 });
    const water = body.water_litres === null || body.water_litres === undefined ? null : Number(body.water_litres);
    if (water !== null && (!Number.isFinite(water) || water < 0)) return NextResponse.json({ error: "Water must be a positive number." }, { status: 400 });
    const row: Record<string, unknown> = { day, date: date.toISOString(), rules: body.rules, water_litres: water };
    for (const field of textFields) row[field] = typeof body[field] === "string" || body[field] === null ? body[field] : null;
    const safePathPattern = new RegExp(`^${day}/[a-zA-Z0-9._-]+$`);
    const media: { entry_day: number; storage_path: string; type: "image" | "video" }[] = [];
    if (Array.isArray(body.media)) {
      for (const item of body.media) {
        if (typeof item !== "object" || item === null) {
          return NextResponse.json({ error: "Invalid media attachment." }, { status: 400 });
        }
        const storagePath = (item as Record<string, unknown>).storage_path;
        const mediaType = (item as Record<string, unknown>).type;
        if (
          typeof storagePath !== "string" ||
          !safePathPattern.test(storagePath) ||
          storagePath.includes("..") ||
          (mediaType !== "image" && mediaType !== "video")
        ) {
          return NextResponse.json({ error: "Invalid media storage path." }, { status: 400 });
        }
        media.push({ entry_day: day, storage_path: storagePath, type: mediaType });
      }
    }
    const removeMedia = Array.isArray(body.removeMedia) ? body.removeMedia.filter((id: unknown) => typeof id === "string") : [];
    const admin = createAdminClient(); const { error } = await admin.from("entries").upsert(row, { onConflict: "day" }); if (error) throw error;
    if (removeMedia.length) { const { data: files, error: findError } = await admin.from("media").select("id,storage_path").in("id", removeMedia).eq("entry_day", day); if (findError) throw findError; if (files?.length) { const { error: deleteDbError } = await admin.from("media").delete().in("id", files.map((file) => file.id)); if (deleteDbError) throw deleteDbError; const { error: deleteStorageError } = await admin.storage.from("media").remove(files.map((file) => file.storage_path)); if (deleteStorageError) throw deleteStorageError; } }
    if (media.length) { const { error: mediaError } = await admin.from("media").insert(media); if (mediaError) throw mediaError; }
    return NextResponse.json({ ok: true });
  } catch (error) { console.error("Save entry failed", error); return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save entry." }, { status: 500 }); }
}

export async function DELETE(request: Request) {
  if (!await isOwner()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const day = Number(new URL(request.url).searchParams.get("day")); if (!Number.isInteger(day) || day < 1 || day > 75) return NextResponse.json({ error: "Invalid day." }, { status: 400 });
  try { const admin = createAdminClient(); const { data: files, error: findError } = await admin.from("media").select("storage_path").eq("entry_day", day); if (findError) throw findError; const { error: deleteError } = await admin.from("entries").delete().eq("day", day); if (deleteError) throw deleteError; if (files?.length) { const { error: storageError } = await admin.storage.from("media").remove(files.map((file) => file.storage_path)); if (storageError) throw storageError; } return NextResponse.json({ ok: true }); } catch (error) { console.error("Delete entry failed", error); return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete entry." }, { status: 500 }); }
}
