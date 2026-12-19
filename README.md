# Ajaia Docs — Lightweight Collaborative Document Editor

A small full-stack document editor (Google Docs-inspired) built for the Ajaia
Full Stack Product Engineer assignment. Zero runtime dependencies: Node.js
built-ins only, so it runs anywhere Node 18+ runs.

## Live demo

- Live URL: see `SUBMISSION.md` (also in `walkthrough-video.txt` folder listing)
- Seeded test users (no password — use the **Acting as** switcher, top right):
  - `ayush@ajaia.demo` — Ayush Kumar Tiwari (owns the Welcome doc)
  - `priya@ajaia.demo` — Priya Sharma (editor on Welcome; owns a doc shared with Ayush as viewer)
  - `rahul@ajaia.demo` — Rahul Verma (starts with no documents; share one with him)

## What works

- **Create / rename / edit / save / reopen / delete** documents. Autosave after
  1.2 s of no typing, plus a manual Save button and a visible save state.
- **Rich text:** bold, italic, underline, H1/H2/body text, bulleted and
  numbered lists. Formatting is stored as HTML and preserved on reopen.
- **File upload:** upload a `.txt` or `.md` file (max 500 KB) and it becomes a
  new editable document. Markdown headings, bold/italic and lists are
  converted; other file types are rejected with a clear message in the UI.
  A sample file is in `samples/meeting-notes.md`.
- **Sharing:** the owner can share by email as **viewer** (read-only) or
  **editor**, change the role, or revoke access. The sidebar separates
  **My documents** from **Shared with me**, and permissions are enforced on
  the server (a viewer cannot edit even via the API; a non-shared user gets 403).
- **Persistence:** documents and sharing are stored server-side in a JSON file
  (`data/db.json` locally), so they survive refresh and server restart.
- **Search** documents by title; validation and error messages for empty
  titles, unknown users, unknown share emails, oversized/invalid uploads.

## Run locally

```bash
npm start          # http://localhost:3000  (PORT=4000 npm start to change port)
npm test           # automated tests (node:test, no install needed)
```

No `npm install` is required — there are no dependencies.

## Deploy

- **Vercel:** import this repo/folder in Vercel and deploy with defaults.
  `public/` is served as the frontend and `api/[...path].js` runs the same
  API handler as a serverless function. Note: on Vercel the JSON store lives
  in `/tmp`, so data can reset when the function instance recycles — see
  `ARCHITECTURE.md` for the tradeoff and the one-line path to Postgres.
- **Any Node host (Render/Railway/a VM):** `npm start`, set `PORT` if needed,
  and optionally `DATA_FILE=/path/to/db.json` for a persistent disk location.
- **Static-only hosting:** if `index.html` is served without the API, the app
  automatically falls back to a browser-local store (same seeded users,
  sharing rules and upload conversion), labelled "Demo mode" in the header.
  Data then persists in that browser via localStorage.

## Project layout

```
public/          Frontend (index.html, styles.css, app.js — vanilla JS)
lib/app.js       HTTP API + static file serving (shared by server & Vercel)
lib/store.js     Data store, seeded users/docs, sharing rules, txt/md → HTML
server.js        Local / Node-host entry point
api/[...path].js Vercel serverless entry point (same handler)
test/app.test.js Automated tests: CRUD+persistence, sharing permissions,
                 upload conversion/rejection, validation, HTML escaping
samples/         Sample .md file to try the upload flow
ARCHITECTURE.md  Architecture note and prioritisation
AI-WORKFLOW.md   AI-native workflow note
SUBMISSION.md    Exactly what is included, what is partial, next steps
```

## API summary

All API calls send the acting user as the `x-user-id` header (`ayush`,
`priya`, or `rahul`) — a deliberate mock-auth simplification, documented in
`ARCHITECTURE.md`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/documents` | Documents the user owns or that are shared with them |
| POST | `/api/documents` | Create document |
| GET / PUT / DELETE | `/api/documents/:id` | Open / rename+edit / delete (owner only) |
| POST | `/api/documents/:id/share` | Grant/change/revoke sharing (owner only) |
| POST | `/api/upload` | `{filename, content}` (.txt/.md) → new document |
