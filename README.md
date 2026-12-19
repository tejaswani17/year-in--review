# Year in Review Analyst

An evidence-based reflection assistant that turns raw material from your year (journal notes, calendar exports, expense or activity CSVs, and JSON logs) into cited insights, an honest next-year plan, and a privacy-checked shareable story.

## Features

- **Multi-format parsing**: Supports CSV (`.csv`), iCalendar (`.ics`), Markdown/plain text (`.md`, `.txt`), and JSON (`.json`) with plain-language validation errors.
- **Granular privacy controls**: Mark whole files, individual entries, or sensitive keywords/themes as Private. Private items inform personal analysis but are excluded from generated stories and re-checked on the server before export.
- **Evidence-first insights**: Every insight and Q&A response includes exact citations (file name, date, excerpt), a confidence badge (`Strong evidence`, `Moderate evidence`, or `Thin evidence`), and explicit caveats when evidence is sparse.
- **Challenge & revision history**: Challenge any insight or answer to force an evidence re-check, with a visible log of revised or defended conclusions.
- **Next-year plan**: Three to five goals linked directly to insights, editable and reorderable, with overload conflict warnings and ambition scaling.
- **Shareable story**: Swipeable 6–8 card summary with tone options (`Reflective`, `Professional`, `Upbeat`), server-side privacy audit panel, PDF print export, Markdown download, and copy-to-clipboard.
- **Local session persistence**: Sessions persist in IndexedDB (with `localStorage` fallback). A **Delete all my data** button wipes everything locally.

## Project Structure

- `server.ts` — Express server serving Vite in dev mode (or `dist/` in production) and proxying all Gemini API calls.
- `server/gemini.ts` — `@google/genai` Interactions API wrapper (`gemini-helium`) with strict AI behavior rules, monthly chunking for large inputs, and Zod validation retry.
- `src/shared/` — Shared TypeScript types, Zod schemas, file parsers, privacy filter/auditor, sample 12-month dataset, and deterministic mock responses.
- `src/components/` — All seven connected screens (`Welcome`, `Upload & Privacy`, `Overview`, `Insights`, `Ask & Challenge`, `Next-Year Plan`, `Share Your Story`) plus accessible UI components.
- `src/lib/` — IndexedDB/localStorage session storage and typed API client.
- `tests/` — Vitest unit tests for file parsers and the privacy filter.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (copy `.env.example` to `.env`):
   - `GEMINI_API_KEY` — Server-side Gemini API key (never exposed to the browser).
   - `VITE_USE_MOCKS` — Set to `"true"` to run with realistic canned AI responses without an API key. (If `GEMINI_API_KEY` is unset, the server also defaults cleanly to mock mode.)
   - `PORT` — Server port (defaults to `3000`).
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run unit tests:
   ```bash
   npm test
   ```
5. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   ```

## Deployment

### Google Cloud Run (recommended for full-stack proxy)

1. Build the client bundle:
   ```bash
   npm run build
   ```
2. Deploy with `GEMINI_API_KEY` stored as a secret or environment variable:
   ```bash
   gcloud run deploy year-in-review-analyst \
     --source . \
     --region us-central1 \
     --set-env-vars NODE_ENV=production \
     --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest \
     --allow-unauthenticated
   ```
   The Express server runs on `process.env.PORT` (default `3000`), serves `dist/` static assets, and keeps `GEMINI_API_KEY` strictly on the server.

### Firebase Hosting + Cloud Run

You can place Firebase Hosting in front of the Cloud Run service by pointing a rewrite rule in `firebase.json` at the Cloud Run service ID so `/api/**` routes execute server-side and static assets benefit from CDN caching.
