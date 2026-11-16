<div align="center">

<img src="public/favicon.svg" alt="Vesalius3D logo" width="84" height="84" />

# Vesalius3D

**A digital textbook for human anatomy, in 3D.**
Rotate. Zoom. Pick a region. Learn what it is.

<br />

![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r186-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Node](https://img.shields.io/badge/Node-20.19%2B%20%7C%2022.13%2B%20%7C%2024-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)

[**Design (Figma)**](https://www.figma.com/design/v3zpKR5fllYbu0iR7vORL0/Untitled?node-id=0-1) &nbsp;•&nbsp; [**Project Plan**](docs/PLAN.md) &nbsp;•&nbsp; [**Getting Started**](#-getting-started) &nbsp;•&nbsp; [**Ask Vesalius**](#-ask-vesalius-ai-chat)

</div>

<br />

---

## Overview

Vesalius3D is an interactive anatomy site for students, covering the **skeletal** and **muscular** systems. Models load in the browser, the camera moves to the region you choose, and short definitions explain each part.

<table>
  <tr>
    <td align="center" width="25%"><b>216</b><br/>bones</td>
    <td align="center" width="25%"><b>462</b><br/>muscles</td>
    <td align="center" width="25%"><b>101</b><br/>tendons &amp; fascia</td>
    <td align="center" width="25%"><b>5</b><br/>body regions</td>
  </tr>
</table>

## Features

| Feature | Description |
|---|---|
| **Landing page** | Scroll-reveal sections and region cards built from static figure cutouts |
| **3D viewer** | Live skeletal and muscular models with react-three-fiber and drei |
| **Region camera** | Pick a region and the camera moves to it |
| **Ask Vesalius** | AI chat grounded in the site's own definitions, with citations |
| **Responsive** | Phone, tablet and desktop layouts |
| **Design-led** | The Figma mockup is the source of truth for look and layout |

## Status

| Area | State |
|---|---|
| Site shell: header, footer, routing, responsive layout | Done |
| Landing page: scroll animations, region cards | Done |
| About and 404 pages | Basic version |
| `/explore` 3D viewer | In progress |
| Part definitions, region explode, dark theme | Planned |

Full roadmap, design tokens and page specs: **[docs/PLAN.md](docs/PLAN.md)**

## Getting Started

**Requirements:** Node.js `20.19+`, `22.13+` or `24` (see `.nvmrc`) and npm.

```bash
git clone https://github.com/notlre/Vesalius3D.git
cd Vesalius3D
npm install
npm run dev
```

Open the address Vite prints, usually <http://localhost:5173>.

> [!TIP]
> Using nvm? Run `nvm use` in the project folder to pick the right Node version.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server (frontend only) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run ESLint |
| `npm run build:kb` | Build the chat knowledge base (`api/_lib/kb.json`) |
| `npm run check:retrieval` | Check chat retrieval quality |
| `npm run test:chat` | Run chat tests |

## The 3D Models

| File | Size | Contents |
|---|---:|---|
| `public/models/skeletal.glb` | 1.5 MB | 216 bones, meshopt-compressed |
| `public/models/muscular.glb` | 4.8 MB | 563 parts: 462 muscles, 14 tendons, 87 fascia |

Every part carries `userData` with `{ region, kind, side, structure }`, and `src/data/parts.index.json` lists them all.

<details>
<summary><b>The five region ids</b></summary>

<br />

| Region id |
|---|
| `head-and-neck` |
| `chest-and-upper-back` |
| `abdomen-and-lower-back` |
| `arm-and-hand` |
| `leg-and-foot` |

</details>

## Ask Vesalius (AI chat)

A chat assistant answers from the site's own definitions and region descriptions. It runs as a Vercel serverless function (`api/chat.js`) using Gemini for answers, an embedding index for retrieval, and Upstash Redis for rate limits.

<details>
<summary><b>Setup and configuration</b></summary>

<br />

Put these server-only values in `.env.local` and in the Vercel Development, Preview and Production environments:

```dotenv
GEMINI_API_KEY=...
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

Run the frontend and `/api/chat` together:

```bash
npx vercel@latest dev
```

Plain `npm run dev` serves the frontend only.

Optional variables:

| Variable | Purpose |
|---|---|
| `GEMINI_MODEL` | Override the default text model (`gemini-3.1-flash-lite`) |
| `CHAT_ENABLED=false` | Pause chat; redeploy to apply |

Build and test the knowledge base:

```bash
npm run build:kb -- --dry   # no API calls
npm run build:kb            # embeds changed content, saves progress to api/_lib/kb.json
npm run test:chat
npm run check:retrieval
```

Re-run `build:kb` after content edits and commit the finished `kb.json`. A partial or outdated index makes the endpoint unavailable until the build finishes. Vercel builds do not call the embedding API.

**Limits (per Vercel environment):** 20 attempts per IP per UTC hour, 200 per UTC day, 10 per minute, and 2 simultaneous requests. Requests stop if Redis is unavailable.

**Good to know**
- Embeddings use `gemini-embedding-001` at 768 dimensions.
- Chat history stays in page memory.
- Reference links are background reading, not downloaded textbook content. PDFs are not indexed.
- Prompt rules reduce unsupported answers but cannot guarantee accuracy or block every prompt injection.

</details>

## Project Structure

```text
Vesalius3D/
├── api/                  Vercel serverless chat endpoint
├── docs/PLAN.md          Roadmap, design tokens, decisions
├── public/
│   ├── images/           Landing page figure cutouts (WebP)
│   └── models/           GLB models: skeletal, muscular
├── scripts/              Knowledge base build and retrieval checks
├── tests/                Chat and part description tests
└── src/
    ├── components/       home · layout · ui · viewer · explore · chat
    ├── config/           Model paths, image poses
    ├── data/             Region cards, parts index, descriptions
    ├── hooks/            Viewer and chat hooks
    ├── pages/            Home · Explore · About · NotFound
    ├── store/            zustand store
    └── utils/            Region, part and chat helpers
```

## Contributing

1. Create a branch and keep one feature or fix per branch.
2. Run `npm run lint` and `npm run build` before you commit.
3. Write short, imperative commit messages, like `Add landing hero`.
4. Don't commit `node_modules`, `dist`, `.env` files or large unoptimised models. Compress GLB files first (see [docs/PLAN.md](docs/PLAN.md)).
5. Follow the Figma mockup for anything visual. If a decision changes, update `docs/PLAN.md` too.

## Troubleshooting

<details>
<summary><b><code>npm</code> is blocked in PowerShell</b></summary>

<br />

Run this once, then open a new terminal:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

</details>

<details>
<summary><b>Dev server shows an old version or a missing import</b></summary>

<br />

```bash
npm run dev -- --force
```

</details>

<details>
<summary><b>Install errors or <code>Cannot read properties of null (reading 'edgesOut')</code></b></summary>

<br />

Delete `node_modules`, then run `npm install` again. Avoid `npm audit fix --force`.

</details>

<details>
<summary><b>"Unsupported engine" warning</b></summary>

<br />

Your Node version is too old. Install Node 24 or run `nvm use`.

</details>

## Orientation checks

Run `npm run test:orientation` after `npm install`. The Playwright suite uses installed Google Chrome and starts its own local Vite server. It checks small and large touch phones, compact tablets, iPad Mini, a large touch tablet, and the desktop viewer. Phone/tablet tests rotate portrait to landscape and back across Home, model choice, About, and Explore, including selected-part and open-chat state.

Screenshots and failure traces are written to ignored `test-results/`. Browser emulation does not replace checks on a real phone, especially its keyboard and browser chrome.

## Credits and License

- **3D models:** source and licence to be added before launch.
- **Landing page images:** source to be added before launch.
- **License:** none chosen yet.

<div align="center">

<br />

Named after **Andreas Vesalius**, whose 1543 *De humani corporis fabrica* helped found modern anatomy.

</div>