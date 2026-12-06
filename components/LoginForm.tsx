"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

function getSafeNextPath(next: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
    return next;
  }
  return "/log";
}

export function LoginForm() {
  const router = useRouter(); const params = useSearchParams(); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [saving, setSaving] = useState(false);
  async function submit(event: React.FormEvent) { event.preventDefault(); setSaving(true); setError(""); const { error } = await createClient().auth.signInWithPassword({ email, password }); if (error) { setError(error.message); setSaving(false); return; } router.replace(getSafeNextPath(params.get("next"))); router.refresh(); }
  return <section className="w-full max-w-md rounded-2xl border border-white/15 bg-[#121218] p-7 shadow-2xl"><Link href="/" className="mono text-xs tracking-widest text-[#2ee6d6]">← BACK TO LOG</Link><p className="mono mt-8 text-[10px] tracking-[.18em] text-white/45">OWNER ACCESS</p><h1 className="display mt-2 text-5xl">CLOCK IN.</h1><form onSubmit={submit} className="mt-7 space-y-4"><label className="block text-sm font-semibold">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-3 text-white" /></label><label className="block text-sm font-semibold">Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-3 text-white" /></label>{error && <p role="alert" className="text-sm text-[#ff775e]">{error}</p>}<button disabled={saving} className="w-full rounded-lg bg-[#ff4d2e] px-4 py-3 text-sm font-extrabold text-black disabled:opacity-60">{saving ? "SIGNING IN…" : "SIGN IN →"}</button></form></section>;
}
