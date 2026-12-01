<div align="center">

<img src="public/favicon.svg" alt="Vesalius3D" width="72" height="72" />

# Vesalius3D

**Explore human anatomy in an interactive 3D textbook.**

Study skeletal and muscular systems, practice major structures, write linked notes, and ask anatomy questions.

![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r186-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Postgres-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.13%2B%20%7C%2024-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)

[Explore](#explore-and-learn) · [Setup](#getting-started) · [Supabase](#supabase-auth-and-database) · [Ask Vesalius](#ask-vesalius-services) · [Commands](#commands-and-checks)

</div>

## Overview

Vesalius3D is a responsive anatomy learning website. The Explore page loads tagged skeletal and muscular models in a Three.js viewer. Learners can focus regions, inspect structures, take apart the model, and practice with Learn.

The site includes five anatomical regions and models containing 216 bones and 462 muscles, with tendons and fascia in the muscular model. Anatomy descriptions and selected reference excerpts support the region panels and Ask Vesalius.

## Features

| Feature | What it does |
|---|---|
| **3D viewer** | Rotate, zoom, isolate regions, inspect parts with inward-glowing highlights (red for skeletal, gold for muscular), show labels, and adjust the take-apart view. |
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
VITE_SUPABASE_URL=          # Supabase project URL (Auth + PostgreSQL)
VITE_SUPABASE_ANON_KEY=     # Supabase publishable / anon key (protected by RLS)
GEMINI_API_KEY=             # Gemini API key for Ask Vesalius and knowledge builds
UPSTASH_REDIS_REST_URL=     # Upstash Redis REST URL for chat limits
UPSTASH_REDIS_REST_TOKEN=   # Upstash Redis REST token
GEMINI_QUOTA_NAMESPACE=vesalius3d
```

Optional chat settings:

| Variable | Purpose |
|---|---|
| `GEMINI_MODEL` | Override the primary answer model (default: `gemini-3.1-flash-lite`). |
| `GEMINI_FALLBACK_MODEL` | Override the retry fallback model (default: `gemini-3.5-flash-lite`). |
| `CHAT_ENABLED=false` | Disable the chat endpoint. |

> [!IMPORTANT]
> Set production values in the matching Vercel environments and keep `GEMINI_QUOTA_NAMESPACE` identical across all environments sharing the same Gemini project. Never expose server secrets in client-side code.

### Supabase auth and database

1. Create a Supabase project with Email + Password authentication enabled.
2. Run [`supabase/schema.sql`](supabase/schema.sql) once in the Supabase SQL Editor. It creates `notes`, `note_references`, `learn_progress`, Row Level Security (RLS) policies, and the atomic `save_note` RPC.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` and Vercel.

The 3D viewer is publicly browsable without signing in. **Learn**, **My notes**, and **Ask Vesalius** require an authenticated Supabase session; notes and Learn scores sync per account via RLS, and `/api/chat` verifies the Supabase Bearer JWT server-side. Account creation stores a **Username** in Supabase `user_metadata` so the Study panel displays a username (or email prefix fallback for legacy accounts) instead of the user's email. Signing out flushes pending note edits first and clears the local session.

### Ask Vesalius services

Ask Vesalius uses Gemini (`gemini-embedding-001` for embeddings, `gemini-3.1-flash-lite` primary with `gemini-3.5-flash-lite` fallback) and Upstash Redis for rate limits and provider budgets. The checked-in knowledge base at `api/_lib/kb.json` (`904` chunks and `91` parent sections) is used at runtime; Vercel builds do not call the embedding API.

Type `@` in the chat input to attach up to five anatomy references from either system: whole models, regions, or parts. Attachments clear when sent and remain visible with the submitted question. Recent conversation turns (up to six messages) resolve follow-up pronouns such as *"What is its function?"* from earlier user messages; unanchored deictic phrases without a prior subject ask for a reference or structure name.

Deterministic fast paths answer reviewed muscle–bone attachment lookups, explicit `show`/`locate` requests, region part counts, and canonical superlatives (`femur`, `stapes`, `gluteus maximus`) without calling Gemini. Curated superlatives and RAG answers automatically attach clickable 3D catalog part references under **Sources** and auto-focus the 3D viewer whenever a single structure is resolved (even on `"what is..."` questions). Unsided paired structures default to the right side while explicit `"left"` requests focus the left side; multi-part answers attach clickable chips without moving the camera.

> [!NOTE]
> Chat limits default to `20` requests/hour per user, `200`/day (Pacific Time), `10`/minute, and `2` concurrent requests. Ask Vesalius is unavailable if Gemini or Upstash Redis is not configured.

## Explore and Learn

Select a system and region to focus the viewer. Part descriptions come from `src/data/skeletalDescriptions.json` and `src/data/muscularDescriptions.json`; region descriptions are in `src/data/regions.json`. The model files are `public/models/skeletal.glb` and `public/models/muscular.glb`. Part metadata is indexed in `src/data/parts.index.json`.

| Model | Approx. size | Contents |
|---|---:|---|
| `public/models/skeletal.glb` | 1.5 MB | 216 bones |
| `public/models/muscular.glb` | 4.9 MB | 462 muscles, 14 tendons, and 87 fascia structures |

Learn draws questions from the curated catalog in `src/utils/learn.js`. The number of questions depends on the selected system and region. Name It accepts normalized names and configured aliases; Find It asks learners to select the target in the model.

Learn stores best scores per signed-in user in Supabase (`learn_progress`), separated by skeletal/muscular system, region, and mode. The region tracker displays the strongest saved mode score. Sound preference is stored in browser `localStorage`.

## Knowledge sources

Ask Vesalius uses the anatomy catalog, region descriptions, and selected passages from eight anatomy PDFs. The original PDFs are not hosted by the site. Citations retain PDF page numbers and link to verified PDF or article URLs. These materials are for learning, not independently validated clinical references.

After changing anatomy or source content, rebuild and check the knowledge base:

```bash
npm run build:kb -- --dry   # Preview chunks without provider calls
npm run build:kb            # Embed changed chunks and rebuild api/_lib/kb.json
npm run test:chat
```

The full source-PDF extraction workflow is documented in [`scripts/pdf-sources.json`](scripts/pdf-sources.json) and [`scripts/extract-pdf-sources.py`](scripts/extract-pdf-sources.py). It requires Python and `pypdf`; deployment does not require the source PDFs or Python.

### Reviewed RAG builds and free-tier budgets

Provider reservations enforce `10 RPM / 200k TPM / 400 RPD` for `gemini-3.1-flash-lite`, `15 RPM / 250k TPM / 500 RPD` for `gemini-3.5-flash-lite`, and `60 RPM / 24k TPM / 800 RPD` for `gemini-embedding-001` across all environments sharing `GEMINI_QUOTA_NAMESPACE`. Input reservations conservatively use UTF-8 bytes plus overhead.

Extraction preserves page-local section parents and sentence-bounded child evidence (`<= 180`–`240` words, `<= 2048` bytes). Only reviewed passages enter `scripts/pdf-sources.json`:

```powershell
python scripts/extract-pdf-sources.py
python tests/structured_chunks_test.py
npm run build:kb:reviewed
npm run test:chat
npm run check:retrieval
```

Extraction writes to `tmp/rag-staging` (with rollback snapshots in `tmp/rag-rollback`); deployment does not run Python or regenerate embeddings. At runtime, retrieval fuses dense cosine similarity and BM25 via RRF (`0.56` score floor, `0.48` for top-3 BM25 hits, `0.60` for unreferenced named structures) and expands child PDF chunks to complete `kb.parents` sections within a `12 KB` budget.

Generation streams `gemini-3.1-flash-lite` (`15s` attempt-1 timeout, `thinkingBudget: 0`) and retries once on upstream `503` or `provider_timeout` using `gemini-3.5-flash-lite` (up to `25s`, `thinkingLevel: 'MINIMAL'`) inside the 55s serverless deadline. Complete answers enforce medical-advice policy checks and inline `[n]` citation validity (permitting `0`-citation general-anatomy fallback when retrieved excerpts lack a detail, while abstaining on off-topic queries).

Offline evaluation (`npm run check:retrieval`, `node scripts/check-rag-answers.mjs`) caches query vectors under `tmp/rag-evaluation/` (requiring `>= 0.9` held-out recall@5 and `100%` unsupported-query abstention).

## Commands and checks

| Command | Purpose |
|---|---|
| `npm run dev` | Start the frontend development server. |
| `npx vercel@latest dev` | Start the frontend and Vercel API routes locally. |
| `npm run build` | Create a production build in `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm run lint` | Run ESLint. |
| `npm run test:notes` | Run note validation, Learn progress, and auth checks. |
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
api/                 Vercel chat serverless handler and RAG/auth libraries
supabase/            Supabase PostgreSQL schema and RLS policies
docs/                Project design and planning documents
public/              Static images and 3D models
scripts/             Knowledge-base build, checks, and PDF extraction
src/audio/           SoundCN playback engine and UI sound assets
src/components/      Layout, auth modal, viewer, Explore panels, chat, and notes UI
src/context/         Supabase auth context provider and hook
src/data/            Region text, part index, and definitions
src/hooks/           Explore, Learn, chat, and Notes state
src/lib/             Supabase client setup
src/pages/           Route pages
src/utils/           Anatomy, Learn, and browser-storage helpers
tests/               Node and Playwright tests
```

Named after Andreas Vesalius, whose 1543 *De humani corporis fabrica* helped shape modern anatomy.

Third-party sound-code and asset notices are in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
