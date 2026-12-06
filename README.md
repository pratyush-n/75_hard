<div align="center">

# 75 Hard — Public Accountability Tracker

### Daily Proof-of-Work Logbook, 75-Day Scoreboard & Media Feed

**Next.js 14 App Router • TypeScript • Tailwind CSS • Supabase Auth, Postgres RLS & Storage • Client-Side Image Compression • Zero Public Signups**

![Next.js 14](https://img.shields.io/badge/Next.js-14.2-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS_%2B_Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)

[Overview](#overview) · [Architecture](#architecture) · [Security Model](#security-model) · [Local Setup](#local-setup) · [Owner Workflow](#owner-workflow) · [Project Structure](#project-structure) · [Deploy to Vercel](#deploy-to-vercel)

</div>

---

## Overview

**75 Hard** is a fast, minimal, publicly verifiable accountability web app built with **Next.js 14 App Router** and **Supabase**. Anyone on the internet can inspect your live 75-day streak scoreboard, completed daily rules, and photo/video proof feed, while write access is locked down exclusively to a single authenticated owner account enforced at **both** the Next.js server layer and PostgreSQL Row-Level Security (RLS).

### Key Features

| Feature | Implementation Details |
| :--- | :--- |
| **75-Day Visual Scoreboard** | Responsive `15 × 5` desktop grid (`StreakGrid.tsx`) highlighting completed, missed, and current challenge days. |
| **Public Proof Feed & Lightbox** | Chronological daily log (`Feed.tsx`) with photo/video gallery (`MediaGallery.tsx`) supporting keyboard `Escape` dismissal and full-resolution preview. |
| **Owner-Only Logbook (`/log`)** | Protected form (`LogForm.tsx`) for logging or editing any day (`/log?day=12`), preserving local timezone timestamps and managing attached media. |
| **Browser-Side Media Optimization** | Automatically downscales images wider than `1600px` in the browser via `createImageBitmap` + `<canvas>` before upload (videos capped at 40 MB), with automatic orphan-blob cleanup if saving fails. |
| **Defense-in-Depth Auth** | Middleware route protection (`middleware.ts`), safe internal redirect validation (`LoginForm.tsx`), server-side `ADMIN_USER_ID` verification (`app/api/entries/route.ts`), and Postgres RLS policies (`supabase/schema.sql`). |

---

## Architecture

```mermaid
flowchart LR
    subgraph PUBLIC["Public Visitors (Read-Only)"]
        V["Browser Visitor"] --> HOME["GET / (SSR Scoreboard & Media Feed)"]
    end

    subgraph OWNER["Authenticated Owner"]
        O["Owner Browser"] --> LOGIN["/login (Supabase Email/Password)"]
        LOGIN --> MW["middleware.ts (Session + ?day=... Redirect)"]
        MW --> LOG["/log (LogForm + Client 1600px Image Resize)"]
        LOG -->|"1. Upload Media"| STORAGE["Supabase Storage (Public Bucket)"]
        LOG -->|"2. POST /api/entries"| API["Server Route (Verify user.id === ADMIN_USER_ID)"]
    end

    HOME -->|"Anon Key (RLS SELECT)"| PG[("Supabase Postgres<br/>entries + media")]
    API -->|"Service Role Key + Path Validation"| PG
```

---

## Security Model

- **Read-Only Public Access:** Anonymous visitors can only `SELECT` from `entries`, `media`, and read files from the public media bucket.
- **No Public Registration:** Users are provisioned manually in Supabase Auth; there is intentionally no signup route.
- **Triple-Layer Write Enforcement:**
  1. `middleware.ts` blocks unauthenticated requests to `/log` and preserves query parameters (e.g. `?day=12`) on redirect.
  2. `app/api/entries/route.ts` re-verifies the authenticated Supabase user ID against `ADMIN_USER_ID`, validates every `storage_path` against `^<day>/[a-zA-Z0-9._-]+$` (preventing path traversal), and only then uses the server-only `SUPABASE_SERVICE_ROLE_KEY`.
  3. `supabase/schema.sql` enforces Row-Level Security (RLS) policies restricting direct database and storage writes to the owner UUID.
- **Safe Redirects:** `LoginForm.tsx` restricts post-login redirects strictly to internal relative paths, preventing open-redirect attacks.

---

## Local Setup

### Prerequisites
- **Node.js 20+** and **npm**
- A free [Supabase](https://supabase.com) project

### 1. Clone & Install

```bash
git clone https://github.com/Pratyush-bit69/75_hard.git
cd 75_hard
npm install
```

### 2. Provision Supabase Schema & Owner User

1. In your Supabase dashboard, go to **Authentication → Users** and create your single owner account (email + password). Copy its **User UUID**.
2. Open [`supabase/schema.sql`](supabase/schema.sql), replace every occurrence of `REPLACE_WITH_ADMIN_USER_UUID` with your User UUID, and execute the script in Supabase's **SQL Editor**.

### 3. Configure Environment Variables

Copy [`.env.example`](.env.example) to `.env.local`:

```bash
cp .env.example .env.local
```

| Variable | Visibility | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Your Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Project anon/public key (read-only via RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Service role key used only inside `app/api/entries/route.ts` — never prefix with `NEXT_PUBLIC_` |
| `ADMIN_USER_ID` | **Server-only** | Owner's Supabase Auth User UUID |

### 4. Run & Build

```bash
npm run dev      # Start local dev server at http://localhost:3000
npm run build    # Verify production Next.js build & TypeScript checks
```

---

## Owner Workflow

1. Navigate to `/login` and sign in with your owner credentials.
2. Click **Log Today →** on the home page or visit `/log` directly.
3. To edit an earlier day, open `/log?day=12` (replacing `12` with any day `1–75`).
4. Save your entry and open `/` in an incognito window to verify the public feed.

---

## Project Structure

```text
75_hard/
├── app/
│   ├── api/entries/route.ts   # Owner-verified entry & media persistence API
│   ├── log/page.tsx           # Protected daily logbook page
│   ├── login/page.tsx         # Suspense-wrapped login page
│   ├── page.tsx               # Public SSR dashboard, scoreboard & feed
│   ├── layout.tsx             # Root layout & metadata
│   └── globals.css            # Tailwind base & custom styles
├── components/
│   ├── Feed.tsx               # Public chronological entry feed
│   ├── LogForm.tsx            # Entry editor + client-side image compression
│   ├── LoginForm.tsx          # Email/password login + safe redirect handling
│   ├── MediaGallery.tsx       # Responsive gallery & keyboard-accessible lightbox
│   └── StreakGrid.tsx         # 75-day 15×5 completion scoreboard
├── lib/
│   ├── auth.ts                # Owner authentication helpers
│   ├── types.ts               # Shared TypeScript interfaces
│   └── supabase/              # Browser, SSR server, and admin Supabase clients
├── supabase/
│   └── schema.sql             # Tables, public storage bucket & RLS policies
├── middleware.ts              # Auth guard for /log with query preservation
├── .env.example               # Environment variable template
└── LICENSE                    # MIT License
```

---

## Deploy to Vercel

1. Import `Pratyush-bit69/75_hard` in Vercel (**Add New → Project**) keeping the default Next.js preset.
2. Add all four variables from `.env.example` under **Project Settings → Environment Variables**.
3. Deploy — the public media bucket serves public URLs directly without signed-URL configuration.

---

## License

Released under the [MIT License](LICENSE) © 2026 Pratyush Nandan.
