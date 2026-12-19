# Architecture Note — Ajaia Docs

## What I prioritised (and why)

The brief is wide (editing, upload, sharing, persistence, deployment, tests,
video) with a 4–6 hour box, so I optimised for a **complete, testable slice**
over surface area:

1. **The core loop must feel real:** create → rename → format → autosave →
   reopen with formatting intact. This is the product; everything else
   supports it.
2. **Sharing must be enforced, not just displayed.** Owner / editor / viewer
   roles are checked on the server for every read, edit, delete and share
   change, and the UI separates "My documents" from "Shared with me".
   A viewer sees a read-only editor *and* gets 403 from the API.
3. **Upload must land inside the product**, not as an attachment nobody
   opens: a `.txt`/`.md` file becomes a normal editable document, with
   Markdown structure (headings, lists, bold/italic) converted to the same
   HTML the editor stores.
4. **Zero dependencies.** Node built-ins only (`http`, `fs`, `node:test`).
   Reviewers can run it with `npm start` — no install step, no paid service,
   no build step that can break. The same handler runs locally, on any Node
   host, and as a Vercel serverless function.

## How it works

- **Frontend** (`public/`): vanilla JS single page. `contenteditable` editor
  with `document.execCommand` formatting (bold/italic/underline, H1/H2,
  lists). Debounced autosave (1.2 s) with visible save state; title editing
  is inline. Seeded-user switcher stands in for auth so reviewers can test
  sharing in seconds without signing up.
- **Backend** (`lib/app.js`): one request handler — REST API under `/api/*`
  plus static file serving. `server.js` wraps it in `http.createServer`;
  `api/[...path].js` exports the same handler for Vercel.
- **Store** (`lib/store.js`): documents, users and shares in one JSON file
  (`data/db.json`; `DATA_FILE` env to relocate; `/tmp` on Vercel). Every
  mutation writes through to disk, so data survives refresh and restart.
  Access resolution (`owner` / `editor` / `viewer` / none) lives here and is
  the single source of truth for permissions.
- **Upload conversion** (`textToHtml`): line-based Markdown subset →
  sanitised HTML. Uploaded text is HTML-escaped before any formatting is
  applied, so a file containing `<script>` cannot inject markup (covered by
  a test).
- **Static fallback:** if the page is hosted without the API, the frontend
  detects the failed fetch and switches to an equivalent localStorage store
  with the same rules, labelled "Demo mode". This keeps a plain static link
  fully testable; the server version remains the real persistence story.

## Deliberate scope cuts

- **Mock auth** (seeded users + switcher, `x-user-id` header) instead of
  real login/passwords — the brief explicitly allows seeded/mocked users,
  and it makes sharing reviewable without account creation.
- **No real-time co-editing / OT / CRDT.** Concurrent edits are
  last-write-wins. Presence indicators were the stretch item I cut first:
  they demo well but don't prove product correctness the way enforced
  permissions do.
- **`.txt`/`.md` upload only** (stated in the UI). `.docx` parsing needs a
  dependency and a lot of edge cases; converting Markdown well was the
  better trade.
- **JSON file instead of Postgres.** Right-sized for the timebox and for
  zero-setup review; the store is one small class, so swapping in Postgres/
  Supabase later means replacing `Store.load/save` and making handlers
  async — the API and frontend don't change.
- Editor uses `execCommand` (deprecated but universally supported) instead
  of pulling in TipTap/ProseMirror — fewer moving parts, and the stored
  format is plain HTML either way.

## Known limitations

- On Vercel, the JSON store in `/tmp` can reset when the function instance
  recycles. Locally / on a Node host with a disk it is durable. First
  production step would be Postgres (see above).
- Last-write-wins on simultaneous edits; no version history.
- Rich-text HTML from the editor is stored as-is (own content, mock auth);
  a production version would sanitise on save with an allowlist.
- Sharing is limited to the three seeded users by design.

## With another 2–4 hours I would add

1. Postgres-backed store (Supabase) so the deployed demo is fully durable.
2. Version history (snapshot on save, restore) — cheap with the current model.
3. Export to Markdown/PDF from the stored HTML.
4. Presence ("Priya is viewing") via polling, then comments if time remained.
