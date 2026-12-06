"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { emptyRules, type Entry, type Rules, type TrackerMedia } from "@/lib/types";

type DraftFile = { file: File; preview: string; type: "image" | "video" };
const fields = ["workout1", "workout2", "diet", "reading", "water_litres", "notes"] as const;

function toLocalDateTimeInput(input?: string | Date): string {
  const value = input ? new Date(input) : new Date();
  const offsetMs = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offsetMs).toISOString().slice(0, 16);
}

async function compressImage(file: File): Promise<File> {
  const image = await createImageBitmap(file);
  try {
    const longest = Math.max(image.width, image.height);
    if (longest <= 1600) return file;
    const scale = 1600 / longest;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }) : file;
  } finally {
    image.close();
  }
}

export function LogForm({ entry, existingMedia, initialDay }: { entry: Entry | null; existingMedia: TrackerMedia[]; initialDay?: number }) {
  const router = useRouter();
  const [day, setDay] = useState(entry?.day ?? initialDay ?? 1);
  const [date, setDate] = useState(() => toLocalDateTimeInput(entry?.date));
  const [rules, setRules] = useState<Rules>(entry?.rules ?? emptyRules);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((field) => [field, entry?.[field] == null ? "" : String(entry[field])])));
  const [files, setFiles] = useState<DraftFile[]>([]);
  const [keptMedia, setKeptMedia] = useState(existingMedia);
  const [removed, setRemoved] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  const filesRef = useRef<DraftFile[]>(files);
  filesRef.current = files;

  useEffect(() => {
    setKeptMedia(existingMedia);
  }, [existingMedia]);

  useEffect(() => {
    return () => {
      filesRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    };
  }, []);

  function addFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    const valid: DraftFile[] = [];
    for (const file of selected) {
      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
        setStatus(`${file.name} is not an image or video.`);
        continue;
      }
      if (file.type.startsWith("video/") && file.size > 40 * 1024 * 1024) {
        setStatus(`${file.name} exceeds the 40 MB video limit.`);
        continue;
      }
      valid.push({ file, preview: URL.createObjectURL(file), type: file.type.startsWith("video/") ? "video" : "image" });
    }
    setFiles((current) => [...current, ...valid]);
    event.target.value = "";
  }

  function removeDraftFile(index: number) {
    setFiles((current) => {
      const target = current[index];
      if (target) URL.revokeObjectURL(target.preview);
      return current.filter((_, i) => i !== index);
    });
  }

  async function uploadFiles() {
    const supabase = createClient();
    const paths: { storage_path: string; type: "image" | "video" }[] = [];
    try {
      for (const draft of files) {
        const file = draft.type === "image" ? await compressImage(draft.file) : draft.file;
        const extension = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "") || (draft.type === "image" ? "jpg" : "mp4");
        const path = `${day}/${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("media").upload(path, file, { contentType: file.type, upsert: false });
        if (error) throw new Error(`Upload failed: ${error.message}`);
        paths.push({ storage_path: path, type: draft.type });
      }
      return paths;
    } catch (error) {
      if (paths.length > 0) {
        await supabase.storage.from("media").remove(paths.map((item) => item.storage_path)).catch(() => undefined);
      }
      throw error;
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!Number.isInteger(day) || day < 1 || day > 75) {
      setStatus("Day must be between 1 and 75.");
      return;
    }
    setSaving(true);
    setStatus("Uploading proof…");
    let uploadedMedia: { storage_path: string; type: "image" | "video" }[] = [];
    try {
      uploadedMedia = await uploadFiles();
      setStatus("Saving entry…");
      const response = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          day,
          date: new Date(date).toISOString(),
          rules,
          workout1: values.workout1 || null,
          workout2: values.workout2 || null,
          diet: values.diet || null,
          reading: values.reading || null,
          water_litres: values.water_litres ? Number(values.water_litres) : null,
          notes: values.notes || null,
          media: uploadedMedia,
          removeMedia: removed,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not save entry.");
      files.forEach((item) => URL.revokeObjectURL(item.preview));
      setStatus("Saved. Public log updated.");
      setFiles([]);
      setRemoved([]);
      router.replace(`/log?day=${day}`);
      router.refresh();
    } catch (error) {
      if (uploadedMedia.length > 0) {
        await createClient().storage.from("media").remove(uploadedMedia.map((item) => item.storage_path)).catch(() => undefined);
      }
      setStatus(error instanceof Error ? error.message : "Could not save entry.");
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry() {
    if (!entry || !confirm(`Delete day ${entry.day} and all attached media?`)) return;
    setSaving(true);
    const response = await fetch(`/api/entries?day=${entry.day}`, { method: "DELETE" });
    if (!response.ok) {
      const body = await response.json();
      setStatus(body.error || "Could not delete entry.");
      setSaving(false);
      return;
    }
    router.push("/");
    router.refresh();
  }

  const inputClass = "mt-1.5 w-full rounded-lg border border-white/15 bg-black/25 px-3 py-2.5 text-sm text-white placeholder:text-white/25";
  return <div className="mx-auto max-w-4xl"><div className="mb-7 flex items-center justify-between"><Link href="/" className="mono text-xs tracking-widest text-[#2ee6d6]">← PUBLIC LOG</Link><span className="mono text-[10px] tracking-wider text-white/35">OWNER MODE</span></div><header className="mb-8"><p className="mono text-[10px] tracking-[.18em] text-[#ff4d2e]">DAILY CHECK-IN</p><h1 className="display mt-1 text-5xl sm:text-6xl">LOG THE WORK.</h1></header><form onSubmit={save} className="space-y-6"><section className="rounded-2xl border border-white/10 bg-[#121218] p-5 sm:p-6"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Challenge day<input className={inputClass} type="number" min="1" max="75" value={day} onChange={(e) => setDay(Number(e.target.value))} /></label><label className="text-sm font-semibold">Date & time<input className={inputClass} type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} /></label></div><div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-5">{(Object.keys(rules) as (keyof Rules)[]).map((rule) => <label key={rule} className={`cursor-pointer rounded-lg border p-3 text-center text-xs font-bold uppercase transition ${rules[rule] ? "border-[#ff4d2e] bg-[#ff4d2e] text-black" : "border-white/15 text-white/55"}`}><input type="checkbox" className="sr-only" checked={rules[rule]} onChange={(e) => setRules({ ...rules, [rule]: e.target.checked })} />{rule === "read" ? "Reading" : rule}</label>)}</div></section><section className="grid gap-5 rounded-2xl border border-white/10 bg-[#121218] p-5 sm:grid-cols-2 sm:p-6"><label className="text-sm font-semibold">Workout 01<input className={inputClass} value={values.workout1} onChange={(e) => setValues({ ...values, workout1: e.target.value })} placeholder="45 min outdoor walk" /></label><label className="text-sm font-semibold">Workout 02<input className={inputClass} value={values.workout2} onChange={(e) => setValues({ ...values, workout2: e.target.value })} placeholder="Strength session" /></label><label className="text-sm font-semibold">Diet<textarea className={inputClass} rows={3} value={values.diet} onChange={(e) => setValues({ ...values, diet: e.target.value })} placeholder="Meals / adherence note" /></label><label className="text-sm font-semibold">Reading<textarea className={inputClass} rows={3} value={values.reading} onChange={(e) => setValues({ ...values, reading: e.target.value })} placeholder="10 pages — book title" /></label><label className="text-sm font-semibold">Water (litres)<input className={inputClass} type="number" step="0.1" min="0" value={values.water_litres} onChange={(e) => setValues({ ...values, water_litres: e.target.value })} placeholder="3.8" /></label><label className="text-sm font-semibold">Notes<textarea className={inputClass} rows={3} value={values.notes} onChange={(e) => setValues({ ...values, notes: e.target.value })} placeholder="What did today take?" /></label></section><section className="rounded-2xl border border-white/10 bg-[#121218] p-5 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-sm font-bold">Progress media</p><p className="mt-1 text-xs text-white/45">Images are reduced to a 1600px edge before upload. Videos max 40 MB.</p></div><label className="cursor-pointer rounded-lg border border-[#2ee6d6]/60 px-4 py-2 text-xs font-bold text-[#2ee6d6]">ADD FILES<input type="file" accept="image/*,video/*" multiple className="sr-only" onChange={addFiles} /></label></div>{(keptMedia.length > 0 || files.length > 0) && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{keptMedia.map((item) => <div key={item.id} className="relative overflow-hidden rounded-lg bg-black/30 p-3 text-xs"><p className="truncate">Saved {item.type}</p><button type="button" onClick={() => { setKeptMedia(keptMedia.filter((m) => m.id !== item.id)); setRemoved([...removed, item.id]); }} className="mt-2 text-[#ff775e]">Remove</button></div>)}{files.map((item, index) => <div key={item.preview} className="relative aspect-square overflow-hidden rounded-lg bg-black/30">{item.type === "image" ? <img src={item.preview} alt="New media preview" className="h-full w-full object-cover" /> : <video src={item.preview} className="h-full w-full object-cover" muted />}<button type="button" aria-label="Remove new file" onClick={() => removeDraftFile(index)} className="absolute right-1 top-1 rounded bg-black/70 px-2 py-1 text-xs">×</button></div>)}</div>}</section>{status && <p role="status" className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white/75">{status}</p>}<div className="flex flex-wrap gap-3"><button disabled={saving} className="rounded-lg bg-[#ff4d2e] px-6 py-3 text-sm font-extrabold text-black disabled:opacity-60">{saving ? "WORKING…" : "SAVE ENTRY →"}</button>{entry && <button type="button" disabled={saving} onClick={removeEntry} className="rounded-lg border border-[#ff4d2e]/50 px-5 py-3 text-sm font-bold text-[#ff775e]">DELETE DAY</button>}</div></form></div>;
}
