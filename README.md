# Vesalius3D

Interactive 3D human anatomy for students: a digital textbook for the **skeletal** and **muscular** systems. Rotate, zoom, pick a region, read what it is.

**Stack:** React 19, Vite, Tailwind CSS 4, Three.js via react-three-fiber and drei, zustand (UI state), react-router (pages). Chatbot runs as a Vercel serverless function in `api/`.

**Design reference:** [Figma mockup](https://www.figma.com/design/v3zpKR5fllYbu0iR7vORL0/Untitled?node-id=0-1) (frames: `Vesalius3D landing page` 4:1681, `Explore Section` 2:98). The design is the source of truth for look and layout. Content may change; the design does not.

---

## 1. Goal and scope

**Current goal (v1):** a working, responsive website with the 3D models loading and displayed.

| In v1 | Later (v2+) |
|---|---|
| Landing page, About page, 404, header/footer | Region explode animation |
| `/explore`: live 3D model (skeletal and muscular), system switch, region buttons that move the camera, region info panel, reset view | Click a part: label and short definition |
| Loading and error states for models | Part list and search, hover highlight, floating labels |
| Fully responsive (phone, tablet, desktop) | Chatbot ("Ask Vesalius") wired to `api/chat.js` |
| Light theme | Dark theme, muscle-specific content, quizzes |

The landing page uses static images (as in the design). Live 3D only runs on `/explore`.

---

## 2. Status

- [x] Phase 0: cleanup, compressed tagged models in the repo
- [x] Phase 1: foundations (router, tokens, Inter font, header/footer)
- [ ] Phase 2: landing page
- [ ] Phase 3: explore page v1 (3D viewer)
- [ ] Phase 4: About and 404
- [ ] Phase 5: responsive pass
- [ ] Phase 6: QA and deploy
- [ ] v2: explode, part definitions, part list, chatbot, dark theme

---

## 3. Site map

| Route | Page |
|---|---|
| `/` | Landing page |
| `/explore` | 3D viewer. Query params: `?system=skeletal\|muscular&region=<id>` |
| `/about` | About, how to use, credits |
| `*` | 404 |

"Features" in the nav scrolls to the Features band on `/` (`/#features`); it is not a separate page.

**Region ids** (match the `region` tag inside the models): `head-and-neck`, `chest-and-upper-back`, `abdomen-and-lower-back`, `arm-and-hand`, `leg-and-foot`.
Labels differ by system: the third region is **"Pelvis & Lower Back"** for skeletal and **"Abdomen & Lower Back"** for muscular. The landing cards use "Pelvis & Lower Back".

---

## 4. Design tokens (from Figma)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#f0f5fa` | page and card background |
| `--line` | `#dfe7f0` | borders, dividers |
| `--ink` | `#0b1219` | text, buttons |
| `--mut` | `#526075` | muted text, nav links, labels |
| `--dark` | `#10151b` | Features band background |
| `--dark-ink` | `#d1dbe5` | text and borders on the dark band |
| white | `#ffffff` | button arrow circle, panels |
| accent (Explore "Worth knowing") | amber, about `#e8a33d` (picked by eye) | small label only |

**Font:** Inter. Weights 400, 700, 800. Install with `@fontsource-variable/inter` (no Google Fonts request).

**Shapes:** pill buttons and chips (`rounded-full`), cards radius about 18 px at desktop, 1 px borders, no heavy shadows.

**Button:** black pill, white uppercase bold label, white circular arrow at the right end.

**Scale warning:** the landing frame in Figma is 863 px wide, so its text looks tiny (7 to 9.5 px). Multiply by about 1.6 for a 1440 px desktop. The Explore image is 1931 px wide, so multiply by about 0.75 for 1440 px.

| Element | Figma px | Desktop (1440) | Notes |
|---|---|---|---|
| Nav link | 7.5 bold | 12 | uppercase |
| Eyebrow label | 9.5 | 14 | uppercase, tracking |
| Hero title | 56 extrabold, lh 1.16 | `clamp(44px, 6.5vw, 96px)` | |
| Hero promise | 15, lh 1.3 | 22 to 24 | uppercase |
| Body / lead | 11 / 13 | 16 / 20 | lh 1.4 |
| Section heading | 31 to 33 bold, lh about 0.95 | `clamp(32px, 4vw, 56px)` | uppercase |
| CTA heading | 28 | `clamp(30px, 3.4vw, 48px)` | |
| Button label | 9 bold | 14 | |
| Stat value / label | 20 / 8 | 32 / 13 | |
| Footer link / copyright | 7 | 12 | |

---

## 5. Page specs

### 5.1 Header (all pages, sticky)
Wordmark `VESALIUS3D` left. Centre: HOME, EXPLORE, FEATURES, ABOUT (active link has a 1 px underline). Right: sun/moon toggle and a black **GET STARTED** pill linking to `/explore`. Bottom border `--line`. On Explore the same header is used (no "Log in": there are no accounts).
Phones: wordmark plus hamburger; the menu is a full-screen overlay with the same links.

### 5.2 Landing page `/` (sections in order)
1. **Hero:** eyebrow "INTERACTIVE 3D ANATOMY", title VESALIUS3D, promise text, description, **START EXPLORING** button, hero image on the right (half-skeleton / half-muscle figure) bleeding to the edge.
2. **Explore** (`border-top`): eyebrow, heading "SKELETAL & MUSCULAR SYSTEMS", description, **EXPLORE THE 3D MODEL** button; right side is the back-view muscle image with the two-option system selector (Skeletal / Muscular) on top. Selecting an option swaps the image.
3. **Anatomy regions:** eyebrow, heading "LEARN BY REGION", small description and arrow line on the right, five region cards (image on top, name and arrow below). Each links to `/explore?region=<id>`.
4. **Features** (id `features`, dark band): eyebrow, heading "BUILT FOR BETTER LEARNING", intro, three tools (Take it apart, Click any part, Ask Vesalius), skull image on the right.
5. **Get started:** eyebrow "READY TO EXPLORE?", heading, description, **GET STARTED** button, stats row (216 bones, 462 muscles, 5 regions), faded full-body image on the right.
6. **Footer:** wordmark, links (Home, Explore, Features, About), GitHub icon, copyright.

Stats come from the models: 216 bones, 462 muscles (the model also has 14 tendons and 87 fascia pieces), 5 regions.

### 5.3 Explore page `/explore`
Layout from the Figma mockup (three columns on desktop):
- **Left:** eyebrow EXPLORE, title "INTERACTIVE 3D ANATOMY", description, segmented control Skeletal / Muscular, five region rows (thumbnail, name, arrow; the active one is filled black), and a "Whole skeleton" row that resets.
- **Centre:** the 3D canvas on a soft background with a faint orbit ring. A small Skeletal / Muscular radio pill in the top right (kept in sync with the left control). A cube icon button bottom left resets the view.
- **Right card:** region thumbnail, region name, description, "WORTH KNOWING" fact, and a collapsed "Ask Vesalius" accordion (disabled until the chatbot exists).

v1 behaviour: the model loads and can be rotated and zoomed; the system switch swaps models; a region button frames that region (camera moves to its bounds) and fills the right card; "Whole skeleton" and the cube button reset the camera; Esc resets. Loading progress and an error message are shown. No explode, no part picking yet.

Phones and tablets (below 820 px): canvas on top (about 60 vh), region chips as a horizontal scroll strip under it, info card below. Left column content moves above the canvas or collapses into the strip.

### 5.4 About `/about` (no Figma design yet)
Built from existing styles: eyebrow, heading, three short blocks (What it is, Who it's for, How to use), credits for the 3D models, and a note that the chatbot only answers about the covered content. Keep it text-only and simple.

---

## 6. 3D models and data

| File | Size | Contents |
|---|---|---|
| `public/models/skeletal.glb` | 1.5 MB | 216 bones, meshopt-compressed |
| `public/models/muscular.glb` | 4.8 MB | 563 parts: 462 muscles, 14 tendons, 87 fascia |
| `public/models/skeleton-bones.glb` | 4.5 MB | old untagged skeleton, still used by the current viewer; delete in Phase 3 |
| `src/data/parts.index.json` | 84 KB | list of every part: `structure`, `side`, `region`, `kind` |
| `src/config/models.js` | | `MODEL_PATHS` for both systems |

Every part inside the GLB is a node with `userData`: `{ region, kind, side, structure }`. Use these tags to group by region and to find a part. Both files need the meshopt decoder (drei's `useGLTF` handles it).

Region text (description, "worth knowing") comes from the prototype `Vesalius3D_1.html`: move it into `src/data/regions.json` as `{ id, label: {skeletal, muscular}, description, facts[] }`. Per-part definitions (later) go in `src/data/parts.json` keyed by `structure` + `side`.

**Rebuilding or recompressing models:** extract the GLB, then `npx @gltf-transform/cli meshopt in.glb out.glb --level high`. After compressing, check that the tag count is unchanged.

---

## 7. Project structure (target)

```
src/
  main.jsx, App.jsx           router setup
  index.css                   tokens + Tailwind theme
  components/
    layout/  SiteLayout, Header, MobileMenu, Footer
    ui/      Button (pill + arrow), Eyebrow, SectionHeading
    home/    Hero, SystemsSection, RegionsSection, FeaturesBand, CtaStats
    explore/ ExplorePage, RegionList, SystemSwitch, InfoCard, AskAccordion,
             Viewer (canvas), Scene, ModelView, CameraRig, ResetButton
  pages/     Home.jsx, Explore.jsx, About.jsx, NotFound.jsx
  data/      regions.json, parts.index.json
  config/    models.js
  hooks/     useModelDownload, useMediaQuery
  store/     useAppStore.js (theme, system, region)
public/
  models/    glb files
  images/    exported Figma images (see section 8)
api/chat.js  chatbot endpoint (later)
```

State: `system` and `region` live in zustand and are mirrored into the URL query so links and the back button work.

---

## 8. Image assets (export from Figma)

The build environment cannot download from Figma, so **export these yourself** and put them in `public/images/` (WebP or PNG, 2x size, transparent background where the figure floats):

| File | Used in | Figma node |
|---|---|---|
| `hero-figure.webp` | Hero | "Interactive anatomical model" |
| `muscular-back.webp` | Systems section | "Posterior muscular anatomy" |
| `skeletal-back.webp` | Systems toggle (skeletal option) | needs to be made (see decision D2) |
| `region-head.webp`, `region-chest.webp`, `region-pelvis.webp`, `region-arm.webp`, `region-leg.webp` | Region cards | "Anatomical region" ×5 |
| `feature-skull.webp` | Features band | "db3dc54e-… removalai_preview 1" |
| `cta-figure.webp` | Get started | "Full body anatomy" |
| `icon-explode.svg`, `icon-click.svg`, `icon-chat.svg` | Feature icons | "Tool icon" ×3 |
| `thumb-*.webp` | Explore region rows, one per region | from the Explore mockup |

In Figma several of these (region cards, feature icons, CTA) are crops of one large image; export each crop as its own file so the site does not load a big sheet for small pictures. Keep each image under about 200 KB; lazy-load everything below the hero (`loading="lazy"`, set width and height to avoid layout shift).

Icons (sun, moon, arrow, github, move-right) are small SVGs: export from Figma or use `lucide-react`.

---

## 9. Build steps

Each phase ends with something that runs. Run `npm run lint` and `npm run build` before every commit. The **Prompt** under each phase is what to paste to Claude.

### Phase 0: cleanup and models (done)
Removed Vite leftovers, fixed the `Models.js` import case, added compressed tagged models and the parts index.

### Phase 1: foundations
Tasks:
1. `npm i react-router @fontsource-variable/inter` (add `lucide-react` only if you do not export the icons).
2. Replace the tokens in `src/index.css` with section 4; remove the Google Fonts import; import Inter locally.
3. Router in `App.jsx`: `/`, `/explore`, `/about`, `*`, inside `SiteLayout`.
4. `Header` (with active link state, theme toggle button, mobile menu), `Footer`, reusable `Button` pill component.
5. Move the current `AppShell` to the `/explore` route unchanged so nothing breaks while the new page is built.

Done when: all routes render, header and footer match the design on desktop and phone, theme toggle changes `data-theme`. (Done.)

> **Prompt:** "Do Phase 1 of the README. Follow the Figma mockup for header and footer. Complete files only, no snippets."

### Phase 2: landing page
Tasks: build the six sections in 5.2 with the exported images; Systems selector swaps the image; region cards link to `/explore?region=<id>`; "Features" nav link scrolls to `#features`; fix the hero copy ("digital textbook", not "text-book").

Done when: the page matches the Figma at desktop width and stacks cleanly on phones with no horizontal scroll.

> **Prompt:** "Do Phase 2 of the README using the Figma landing page frame. Images are in public/images."

### Phase 3: explore page v1 (3D viewer)
Tasks:
1. Create `regions.json` (labels, descriptions, facts) from the prototype.
2. `ModelView`: load `MODEL_PATHS[system]` with `useGLTF`, colour parts (bone `#e2d6b8`; muscle keep original materials), hide fascia by default.
3. Only load the muscular model when it is first selected; show download progress (reuse `useModelDownload`).
4. `CameraRig`: tween to the bounds of the selected region (union of boxes of nodes whose `userData.region` matches) or back to the home view.
5. Left column, system switch (left control and canvas pill share one state), region rows, "Whole skeleton", cube reset button, Esc to reset.
6. Right info card from `regions.json`; "Ask Vesalius" accordion present but disabled.
7. URL sync for `system` and `region`.
8. Delete `skeleton-bones.glb`, `SkeletonModel.jsx`, `placeholderRegions.js`, and the old `AppShell`, `SideMenu`, `RightPanel` once replaced.

Done when: skeleton and muscle models load, rotate and zoom, region buttons frame the right region on both systems, reset works, and a bad model path shows the error state.

> **Prompt:** "Do Phase 3 of the README: the Explore page v1 using the Figma Explore mockup. Models are in public/models."

### Phase 4: About and 404
Tasks: About page (5.4), 404 page with a link home, page titles per route.

> **Prompt:** "Do Phase 4 of the README."

### Phase 5: responsive pass
Breakpoints: 640, 820, 1024, 1440. Check at 360, 390, 768, 1024, 1440, 1920 px.
- Header collapses at under 820 px.
- Hero, Systems, Features, CTA: two columns from 820 px, stacked below with the image under the copy.
- Region cards: 5 across at 1024+, 3 across tablet, horizontal scroll strip on phones.
- Explore: three columns at 1024+, two columns (canvas and card) at tablet, stacked on phones. Canvas must not block page scroll on touch: on phones use `touch-action: pan-y` until the user taps the canvas, or keep the canvas in a fixed-height block.
- Tap targets at least 44 px; text at least 16 px body on phones.

> **Prompt:** "Do the responsive pass (Phase 5) of the README and report anything that does not fit."

### Phase 6: QA and deploy
Checklist:
- [ ] `npm run lint` and `npm run build` pass, no console errors
- [ ] Every route works on refresh (Vercel rewrite for single-page app)
- [ ] Keyboard: skip link, visible focus, region buttons usable without a mouse
- [ ] Reduced motion: no camera tween or auto-rotate when `prefers-reduced-motion`
- [ ] Alt text on every image; the canvas has an `aria-label`
- [ ] Lighthouse mobile: performance 80+, accessibility 95+
- [ ] Tested on a real phone: rotate, zoom, scroll past the viewer, rotate the screen
- [ ] No secrets in Git

Deploy to Vercel: import the repo, build command `npm run build`, output `dist`. Add `vercel.json` with a rewrite of all non-file paths to `/index.html`. Set `ANTHROPIC_API_KEY` (or your provider key) in Vercel's environment settings, never in the repo.

> **Prompt:** "Do Phase 6 of the README: run the checklist and fix what fails."

### v2 (after v1 ships)
1. **Explode:** clicking a region moves its parts outward from the region centre (offset = part centre minus region mean, scaled about 1.6; muscles 2.0), fades other regions to about 7%, left and right sides of arms and legs grouped separately.
2. **Click a part:** highlight, camera focus, floating label, and a short definition in the right card. Needs `parts.json` (about 779 entries; draft with Claude in batches and review for accuracy; fall back to name plus region text when missing).
3. **Part list and search** in the left column.
4. **Chatbot:** implement `api/chat.js`, pass the selected region or part as context, limit to covered topics.
5. **Dark theme** (needs a design first), fascia toggle, quizzes.

---

## 10. Conventions

- Complete, readable files; small components; Tailwind utility classes with the tokens above (no raw hex in components).
- Semantic HTML: one `h1` per page, `nav`, `main`, `footer`, buttons for actions and links for navigation.
- Commit messages: short, imperative ("Add landing hero"). One phase per branch or a few commits per phase.
- Keep the Figma mockup and this README in sync: when the design or a decision changes, update both.

## 11. Commands

```
npm install      # install
npm run dev      # dev server
npm run build    # production build
npm run preview  # serve the build
npm run lint     # ESLint
```

## 12. Decisions and open questions

| # | Item | Status |
|---|---|---|
| D1 | No accounts, so no "Log in" button anywhere | decided |
| D2 | Systems selector on the landing page needs a skeletal back-view image; without one, the Skeletal option is shown as selected with the muscular image until one exists | open |
| D3 | The theme toggle is in the header as designed, but only the light theme is designed. The dark colours are a temporary mirror of the tokens until a dark design exists | open |
| D4 | Features text mentions "Take it apart" and "Click any part", which arrive in v2 | open |
| D5 | Explore mockup is a flat image, so Explore measurements are approximate; part-selected, exploded and mobile states are not designed | open |
| D6 | Confirm rights and resolution for the landing page images (one filename says "removalai_preview", which suggests a preview-size file) | open |

## 13. Credits

3D models: add the source and licence of the skeletal and muscular models here before launch.
