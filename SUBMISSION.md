# Submission — Ajaia Docs (Ayush Kumar Tiwari)

## Links

- **Live product (testable now):**
  https://muse.ai/files/1549282281593544/1163817629582945/mmnsllzgnrwzy0d7sigxfgng/ajaia-docs-live.html
  (single-file build of the same app; runs in Demo mode with browser-local
  persistence. Link expires 2026-12-21 — replace with the Vercel URL below
  before sending to Ajaia.)
- **Permanent deployment:** deploy this folder/repo on Vercel (import repo →
  Deploy, no settings needed) or any Node host with `npm start`. The same
  code then runs with server-side persistence. See README "Deploy".
- **Walkthrough video:** see `walkthrough-video.txt` (record using
  `docs/WALKTHROUGH-SCRIPT.md`, 3–5 min, unlisted Loom/YouTube).

## Test accounts (seeded, no password)

Use the **Acting as** switcher (top right):

- Ayush Kumar Tiwari — `ayush@ajaia.demo`
- Priya Sharma — `priya@ajaia.demo`
- Rahul Verma — `rahul@ajaia.demo`

Suggested review flow: as Ayush, open *Welcome to Ajaia Docs* → edit/format →
upload `samples/meeting-notes.md` → Share with `priya@ajaia.demo` as viewer →
switch to Priya → see it under *Shared with me* (read-only) → switch back,
promote to editor → Priya can now edit.

## Exactly what is included

- `public/` — frontend (vanilla JS editor UI)
- `lib/app.js`, `lib/store.js` — API, permissions, persistence, upload conversion
- `server.js` — Node entry point; `api/[...path].js` — Vercel entry point
- `test/app.test.js` — 5 automated tests (`npm test`, all passing)
- `samples/meeting-notes.md` — sample file for the upload flow
- `README.md` — setup/run/deploy instructions
- `ARCHITECTURE.md` — architecture + prioritisation note
- `AI-WORKFLOW.md` — AI-native workflow note
- `docs/WALKTHROUGH-SCRIPT.md` — script for the walkthrough video
- `walkthrough-video.txt` — video URL (fill in after recording)
- `ajaia-docs-live.html` — single-file build used for the live link above

## What is working

Create, rename, rich-text edit (bold/italic/underline/H1/H2/lists), autosave,
reopen with formatting, delete; `.txt`/`.md` upload → editable document;
sharing with owner/editor/viewer roles enforced server-side; owned vs shared
lists; persistence across refresh/restart (server JSON store; browser-local
in the single-file demo); search; validation/error handling; automated tests.

## What is incomplete / partial

- Auth is mocked with seeded users (allowed by the brief); no real signup.
- No real-time co-editing or presence; concurrent edits are last-write-wins.
- Upload supports `.txt`/`.md` only, not `.docx` (stated in the UI).
- On Vercel the JSON store lives in `/tmp` and can reset on instance recycle;
  locally/on a Node host it is durable.

## With another 2–4 hours

Postgres-backed store for a fully durable deployment, version history,
Markdown/PDF export, then presence indicators and comments.
