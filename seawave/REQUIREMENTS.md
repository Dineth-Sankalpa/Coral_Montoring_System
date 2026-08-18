# Requirements

SEAWAVE is a Node.js/Vite project, so its package dependencies are already
pinned in [package.json](package.json) and [package-lock.json](package-lock.json) —
`npm install` installs everything listed there. This file documents the
system-level prerequisites and configuration needed to run the project,
which package.json can't express on its own.

## System prerequisites

- **Node.js** 18.x or later (Vite 8 requires a current LTS Node release)
- **npm** 9.x or later (ships with Node)
- A **Supabase** project (free tier is fine) if you want live data —
  the app falls back to local-only demo data when Supabase isn't configured

## Install

```bash
npm install
```

## Environment variables

Copy `.env.example` to `.env` and fill in real values — see the
[Supabase setup](README.md#supabase-setup) section of the README for where
to find them. `.env` is git-ignored and must never be committed.

| Variable | Used by | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | frontend (Vite) | Supabase project URL |
| `VITE_SUPABASE_KEY` | frontend (Vite) | Supabase anon/public API key |
| `SUPABASE_URL` | backend (`server/index.js`) | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | backend (`server/index.js`) | Supabase service-role key (secret — server only) |
| `SUPABASE_STORAGE_BUCKET` | backend (`server/index.js`) | Storage bucket for device images (default `device-images`) |
| `PORT` | backend (`server/index.js`) | Ingestion API port (default `3001`) |

## Run

```bash
npm run dev      # frontend dev server (Vite)
npm run server   # backend ingestion API (Express)
npm run build    # production build
npm run preview  # preview the production build
```
