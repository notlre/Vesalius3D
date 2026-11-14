# Vesalius3D

Interactive 3D human anatomy for students: a digital textbook for the **skeletal** and **muscular** systems. Rotate, zoom, pick a region, read what it is.

**Stack:** React 19, Vite 8, Tailwind CSS 4, Three.js via react-three-fiber and drei, zustand (UI state), react-router 7.

**Design:** [Figma mockup](https://www.figma.com/design/v3zpKR5fllYbu0iR7vORL0/Untitled?node-id=0-1). The design is the source of truth for look and layout. Content may change; the design does not.

## Status

| Area | State |
|---|---|
| Site shell (header, footer, routing, responsive layout) | Done |
| Landing page (scroll animations, region cards) | Done |
| About and 404 pages | Basic version done |
| `/explore` 3D viewer | In progress: still the old viewer, being rebuilt |
| Part definitions, region explode, chatbot, dark theme | Planned |

The full roadmap, design tokens, page specs and open decisions are in [docs/PLAN.md](docs/PLAN.md).

## Getting started

You need **Node.js 20.19+, 22.13+ or 24** (the repo's `.nvmrc` says 24) and npm.

```bash
git clone https://github.com/notlre/Vesalius3D.git
cd Vesalius3D
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173).

If you use nvm, run `nvm use` in the project folder to pick the right Node version.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |

Run `npm run lint` and `npm run build` before you commit.

## Project structure

```
public/
  images/        Landing page figure cutouts (WebP, 1024x1536, transparent)
  models/        3D models (GLB): skeletal.glb, muscular.glb, skeleton-bones.glb (old, to be removed)
src/
  components/
    home/        Landing page sections
    layout/      Header, footer, site layout (and the old viewer shell)
    ui/          Shared pieces (Button, Icons, Reveal)
    viewer/      3D scene and viewer (old viewer, being replaced)
    chat/        Chat panel (not connected yet)
    info/        Info panel for the old viewer
  config/        Model paths, image poses
  data/          Landing region cards, parts index of the 3D models
  hooks/         Viewer hooks
  pages/         Home, Explore, About, NotFound
  store/         zustand store (theme)
  utils/         Region and bone name helpers
docs/
  PLAN.md        Roadmap, design tokens, page specs, decisions
```

## The 3D models

| File | Size | Contents |
|---|---|---|
| `public/models/skeletal.glb` | 1.5 MB | 216 bones, meshopt-compressed |
| `public/models/muscular.glb` | 4.8 MB | 563 parts: 462 muscles, 14 tendons, 87 fascia |
| `public/models/skeleton-bones.glb` | 4.5 MB | Old untagged skeleton, used by the current viewer only |

Every part in the GLB files carries `userData` with `{ region, kind, side, structure }`. `src/data/parts.index.json` lists all of them. The five region ids are `head-and-neck`, `chest-and-upper-back`, `abdomen-and-lower-back`, `arm-and-hand` and `leg-and-foot`.

## Working on the project

- Create a branch for your change, and keep one feature or fix per branch.
- Run `npm run lint` and `npm run build` before you commit.
- Commit messages: short and imperative ("Add landing hero").
- Don't commit `node_modules`, `dist`, `.env` files or large unoptimised model files. Compress GLB files first (see docs/PLAN.md, section 6).
- Follow the Figma mockup for anything visual. If a design or decision changes, update `docs/PLAN.md` too.

## Troubleshooting

**`npm` is blocked in PowerShell** ("running scripts is disabled on this system"): run this once, then open a new terminal.
```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

**Dev server shows an old version or a missing import:** clear the Vite cache and restart.
```bash
npm run dev -- --force
```

**Install errors or `Cannot read properties of null (reading 'edgesOut')`:** delete `node_modules`, then run `npm install` again. Avoid `npm audit fix --force`.

**"Unsupported engine" warning:** your Node version is too old. Install Node 24 (or run `nvm use`).

## Ask Vesalius development

The chat endpoint runs through Vercel. Put these server-only values in
`.env.local` and the Vercel Development, Preview, and Production environments.

```dotenv
GEMINI_API_KEY=...
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

Run `npx vercel@latest dev` to serve the frontend and `/api/chat` together.
Plain `npm run dev` serves the frontend only. The verified default text model
is `gemini-3.1-flash-lite`; `GEMINI_MODEL` can override it. The embedding model
is `gemini-embedding-001` with 768 dimensions.

```powershell
npm run build:kb -- --dry
npm run build:kb
npm run test:chat
npm run check:retrieval
```

The dry run makes no API calls. Building the knowledge base embeds changed
website content and atomically saves progress to `api/_lib/kb.json`. Re-run
after content edits, then commit the completed generated file. A partial or
outdated index makes the endpoint unavailable until the build finishes.
Vercel deployment builds do not call the embedding API.

Sources are the site's own definitions and region descriptions. Reference links
are background reading, not downloaded textbook content. PDFs are not indexed.
Chat history stays in page memory. Gemini's unpaid data handling is explained
inside the chat and on About.

Redis reserves quotas before any provider call, with separate counters per
Vercel environment. Defaults are 20 attempts per IP per UTC hour, 200 total per
UTC day, 10 total per minute, and two simultaneous requests. Fixed windows can
allow bursts around boundaries. Hashed IP counters expire, and failed attempts
count toward the limits. Requests stop if Redis is unavailable.

Set `CHAT_ENABLED=false` in Vercel and redeploy to pause chat. Free-tier provider
quotas may stop requests sooner than these application limits. They do not
guarantee service availability. Prompt rules and relevance checks reduce
unsupported answers but cannot guarantee factual accuracy or prevent every
prompt injection.

Before public release, verify Vercel's trusted forwarding headers, test the
deployed API and SPA refresh routes, and test on a real phone. The chatbot is
configured for the project's adult college audience.

## Credits and licence

3D models: source and licence still to be added before launch.

Landing page images: source still to be added before launch.

No licence has been chosen for this repository yet.
