<div align="center">

<img src="public/favicon.svg" alt="Vesalius3D" width="72" height="72" />

# Vesalius3D

**Explore human anatomy in an interactive 3D textbook.**

Study skeletal and muscular systems, practice major structures, write linked notes, and ask anatomy questions.

![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r186-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.13%2B%20%7C%2024-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)

[Explore](#explore-and-learn) · [Setup](#getting-started) · [API](#notes-rest-api) · [Ask Vesalius](#ask-vesalius)

</div>

## Overview

Vesalius3D is a responsive anatomy learning website. The Explore page loads tagged skeletal and muscular models in a Three.js viewer. Learners can focus regions, inspect structures, take apart the model, and practice with Learn.

The site includes five anatomical regions and models containing 216 bones and 462 muscles, with tendons and fascia in the muscular model. Anatomy descriptions and selected reference excerpts support the region panels and Ask Vesalius.

## Features

| Feature | What it does |
|---|---|
| **3D viewer** | Rotate, zoom, isolate regions, inspect parts, show labels, and adjust the take-apart view. |
| **Learn** | Practice a region with typed **Name It** questions or **Find It** model selections. Major bilateral structures count as one learning item. |
| **Per-region tracker** | Shows the best score by region, system, and mode. Skeletal and muscular progress are tracked separately. |
| **Study notebook** | Create notes, autosave edits, and link anatomy references by typing `@`. On larger screens the window can be moved, resized, and minimized. |
| **Ask Vesalius** | Ask anatomy questions answered from the anatomy catalog and selected source excerpts, with citations. |
| **Explore sounds** | Optional low-volume interface and answer sounds, including typing sounds in Name It. The preference is saved in the browser. |
| **Responsive pages** | Landing, model selection, Explore, About, and not-found pages adapt to desktop, tablet, and phone layouts. |

## Routes

| Path | Page |
|---|---|
| `/` | Landing page |
| `/choose-model` | Choose a model system |
| `/explore` | 3D viewer, region descriptions, Learn, notes, and chat |
| `/about` | About the project |
| `*` | Not-found page |

Explore accepts `system=skeletal` or `system=muscular` and a `region` query parameter. Region IDs are `head-and-neck`, `chest-and-upper-back`, `abdomen-and-lower-back`, `arm-and-hand`, and `leg-and-foot`. The skeletal UI labels the abdomen/lower-back region as **Pelvis & Lower Back**.

## Getting started

**Requirements:** Node.js `20.19+`, `22.13+`, or `24`, plus npm. The `.nvmrc` file selects Node 24 when using nvm.

```bash
git clone https://github.com/notlre/Vesalius3D.git
cd Vesalius3D
npm install
npm run dev
```

Open the Vite URL, usually <http://localhost:5173>. `npm run dev` serves the frontend only. To run the Vercel serverless API routes locally, configure the environment below and start Vercel's local server:

```bash
npx vercel@latest dev
```

## Configuration

Copy `.env.example` to `.env.local`. Add the server-only values required by the features you want to run:

```dotenv
DATABASE_URL=               # Neon PostgreSQL connection string
NOTES_COOKIE_SECRET=        # Random secret, at least 32 characters
GEMINI_API_KEY=             # Gemini API key for Ask Vesalius and knowledge builds
UPSTASH_REDIS_REST_URL=     # Upstash Redis REST URL for chat limits
UPSTASH_REDIS_REST_TOKEN=   # Upstash Redis REST token
```

Optional chat settings:

| Variable | Purpose |
|---|---|
| `GEMINI_MODEL` | Override the default answer model, `gemini-3.1-flash-lite`. |
| `CHAT_ENABLED=false` | Disable the chat endpoint. |

Set production values in the matching Vercel Development, Preview, and Production environments. Never expose these credentials in client-side code.

### Notebook database

1. Create a Neon PostgreSQL database.
2. Run [`db/migrations/001_create_notes.sql`](db/migrations/001_create_notes.sql) once.
3. Set `DATABASE_URL` and `NOTES_COOKIE_SECRET` in `.env.local` and Vercel.
4. Run `npx vercel@latest dev` to use the Notes API locally.

The API assigns notes to an anonymous browser using a signed, HTTP-only cookie. There are no user accounts or cross-device sync. Clearing the cookie makes those notes inaccessible.

### Ask Vesalius services

Ask Vesalius uses Gemini for embeddings and streamed answers, and Upstash Redis for rate limits. The checked-in knowledge base at `api/_lib/kb.json` is used at runtime; Vercel builds do not call the embedding API.

Type `@` in the chat input to attach up to five anatomy references from either system: whole models, regions, or parts. Attachments clear when sent and remain visible with the submitted question. Selection-dependent wording such as “what is this?” asks for an attachment or named structure; the viewer selection alone is not treated as a reference. Cross-system questions retrieve evidence from both models and abstain when sources do not support the connection.

Attachment lookups use a reviewed local evidence table. Requests to show supported muscle–bone attachments can switch models and highlight a group, with clickable result pills and citations. These are examples supported by current sources, not complete anatomical lists. Click a result to focus it, or its `@` action to attach it to the next question. The lookup can also find bones attached to a muscle. Movement or proximity alone does not establish an attachment. Ordinary explanation questions do not move the viewer.

The default limits are 20 requests per IP per hour, 200 per project per Pacific day, 10 per project per rolling minute, and two concurrent requests. Chat is unavailable if Gemini or Redis is not configured.

## Explore and Learn

Select a system and region to focus the viewer. Part descriptions come from `src/data/skeletalDescriptions.json` and `src/data/muscularDescriptions.json`; region descriptions are in `src/data/regions.json`. The model files are `public/models/skeletal.glb` and `public/models/muscular.glb`. Part metadata is indexed in `src/data/parts.index.json`.

| Model | Approx. size | Contents |
|---|---:|---|
| `public/models/skeletal.glb` | 1.5 MB | 216 bones |
| `public/models/muscular.glb` | 4.9 MB | 462 muscles, 14 tendons, and 87 fascia structures |

Learn draws questions from the curated catalog in `src/utils/learn.js`. The number of questions depends on the selected system and region. Name It accepts normalized names and configured aliases; Find It asks learners to select the target in the model.

Learn stores best scores in browser `localStorage`, separated by skeletal/muscular system, region, and mode. The region tracker displays the strongest saved mode score. Progress stays on that browser and is lost if its site data is cleared. Sound preference is also stored in browser `localStorage`.

## Notes REST API

The Notes API uses standard HTTP methods and status codes. The item route is rewritten internally by Vercel from `/api/notes/:id` to `api/note.js`.

| Request | Success |
|---|---|
| `GET /api/notes` | `200 OK` |
| `POST /api/notes` | `201 Created` with a `Location` header |
| `GET /api/notes/:id` | `200 OK` |
| `PATCH /api/notes/:id` | `200 OK` |
| `DELETE /api/notes/:id` | `204 No Content` |

Invalid requests return `400`, disallowed cross-origin mutations return `403`, missing or unowned notes return `404`, unsupported methods return `405` with `Allow`, oversized data returns `413`, and unavailable storage returns a sanitized `503`. Responses use `Cache-Control: no-store`.

## Knowledge sources

Ask Vesalius uses the anatomy catalog, region descriptions, and selected passages from eight anatomy PDFs. The original PDFs are not hosted by the site. Citations retain PDF page numbers and link to verified PDF or article URLs. These materials are for learning, not independently validated clinical references.

After changing anatomy or source content, rebuild and check the knowledge base:

```bash
npm run build:kb -- --dry   # Preview chunks without provider calls
npm run build:kb            # Embed changed chunks and rebuild api/_lib/kb.json
npm run test:chat
```

The full source-PDF extraction workflow is documented in [`scripts/pdf-sources.json`](scripts/pdf-sources.json) and [`scripts/extract-pdf-sources.py`](scripts/extract-pdf-sources.py). It requires Python and `pypdf`; deployment does not require the source PDFs or Python.

## Commands and checks

| Command | Purpose |
|---|---|
| `npm run dev` | Start the frontend development server. |
| `npx vercel@latest dev` | Start the frontend and Vercel API routes locally. |
| `npm run build` | Create a production build in `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run lint` | Run ESLint. |
| `npm run test:notes` | Run Notes API tests. |
| `npm run test:chat` | Run chat, source-resolution, knowledge, and RAG tests. |
| `npm run test:orientation` | Run the Playwright browser suite under `tests/browser/` using installed Google Chrome. |
| `npm run check:retrieval` | Run the live Gemini retrieval benchmark; requires local API credentials and uses provider quota. |

Part-description and search checks can also be run directly:

```bash
node tests/partDescriptions.test.mjs
node tests/searchParts.test.mjs
```

## Project layout

```text
api/                 Vercel handlers and chat/notes server code
db/migrations/       PostgreSQL schema migrations
docs/                Project design and planning documents
public/               Static images and 3D models
scripts/              Knowledge-base build, checks, and PDF extraction
src/components/       Layout, viewer, Explore panels, chat, and notes UI
src/data/              Region text, part index, and definitions
src/hooks/             Explore, Learn, chat, and Notes state
src/pages/             Route pages
src/utils/             Anatomy, Learn, and browser-storage helpers
tests/                 Node and Playwright tests
```

Named after Andreas Vesalius, whose 1543 *De humani corporis fabrica* helped shape modern anatomy.

Third-party sound-code and asset notices are in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

### Reviewed RAG builds and free-tier budgets

Set `GEMINI_QUOTA_NAMESPACE` to the same stable value in production, preview, local builds, and evaluation sharing the Gemini project. The namespace is required; do not use environment-specific values. Provider reservations enforce 10 RPM / 200,000 input-token budget / 400 RPD for Flash-Lite and 60 RPM / 24,000 input-token budget / 800 RPD for embeddings. Input reservations conservatively use UTF-8 bytes plus overhead. These are application budgets, not a guarantee of Google capacity. Confirm current project quotas in AI Studio before deployment.

Extraction preserves page-local section parents and sentence-bounded child evidence, including source offsets. Only reviewed passages enter the manifest. Article links retain page attribution without pretending an HTML URL is a PDF.

```powershell
python scripts/extract-pdf-sources.py
python tests/structured_chunks_test.py
npm run build:kb:reviewed
npm run test:chat
npm run check:retrieval
```

Extraction writes `tmp/rag-staging`; deployment does not run Python or regenerate embeddings. The reviewed build checkpoints up to 400 changed embedding inputs, reuses unchanged vectors, and copies a complete staged index and document set for the next deployment. On interruption or quota exhaustion, rerun the same build after capacity returns. Do not deploy while this local copy is in progress. The prior complete set is saved under `tmp/rag-rollback`.

The 60-case retrieval evaluation uses 40 development cases to choose a threshold and reports 20 held-out cases separately. Its local query-vector cache avoids repeated provider calls. It caps new embedding calls at 120 per invocation; shared provider budgets still apply. `node scripts/evaluate-rag.mjs --baseline` requires the baseline snapshot under `tmp/rag-baseline`. Evaluation reports are local artifacts under `tmp/rag-evaluation`.

Runtime uses at most one query embedding and one answer generation. Direct answers and explicit medical refusals use neither. Complete answers pass policy and citation checks before display. The helper explains structures, condition mechanisms, and aging; it declines personal assessment, treatment, doses, rehabilitation, and prevention plans. Citation checks do not establish semantic correctness. No autonomous retrieval retries, model fallback, paid cache, external reranker, or asynchronous Batch API are used.

Generated-answer evaluation: `node scripts/check-rag-answers.mjs` reuses cached query vectors and saves answers with their actual evidence for manual review. Its persistent run budget includes failed attempts and stops at 30 generation calls. A provider outage does not count as successful semantic validation.
