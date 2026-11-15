# Vesalius3D: project plan

Roadmap, design reference and decisions. For setup and day-to-day commands, see the [README](../README.md).

**Design reference:** [Figma mockup](https://www.figma.com/design/v3zpKR5fllYbu0iR7vORL0/Untitled?node-id=0-1) (frames: `Vesalius3D landing page` 4:1681, `Explore Section` 2:98). The design is the source of truth for look and layout. Content may change; the design does not.

---

## 1. Goal and scope

**Current goal (v1):** a working, responsive website with the 3D models loading and displayed.

| In v1 | Later (v2+) |
|---|---|
| Landing page, About page, 404, header/footer | Region explode animation |
| `/explore`: live 3D model (skeletal and muscular), system switch, region buttons that move the camera, region info panel, reset view | Click a part: label and short definition |
| Loading and error states for models | Part list and search, hover highlight, floating labels |
| Fully responsive (phone, tablet, desktop) | Chatbot ("Ask Vesalius"), as a Vercel serverless function in `api/` |
| Light theme | Dark theme, muscle-specific content, quizzes |

The landing page uses static 2D images (as in the design). Live 3D only runs on `/explore`.

---

## 2. Status

- [x] Phase 0: cleanup, compressed tagged models in the repo
- [x] Phase 1: foundations (router, tokens, Inter font, header/footer)
- [x] Phase 2: landing page (slide-fade scroll reveals, waist-up figures)
- [ ] Phase 3: explore page v1 (3D viewer)
- [ ] Phase 4: About and 404 (basic versions exist; content to finish)
- [ ] Phase 5: responsive pass
- [ ] Phase 6: QA and deploy
- [ ] v2: explode, part definitions, part list, chatbot, dark theme
  - Ask Vesalius implementation uses Gemini, a generated JSON embedding index,
    Redis quotas, streamed answers, citations, and validated viewer focus.
    Its accent trigger opens a dedicated chat surface over the anatomy panel,
    with transform/opacity transitions, reduced-motion support, Escape dismissal,
    and focus return. Smaller screens use a viewport-sized sheet.
    The reference layout uses a compact tagline header, outlined starter
    questions, a pill composer with a paper-plane send control, and expandable
    privacy details inside the conversation area.
    Landing and Explore share warm neutral text/surfaces and theme-aware gold
    tokens. Viewer region pills, readable definitions, chat accents, and 3D
    selection outlines follow those same tokens.
    See README for setup and checks. Deployment verification and a real-phone
    check remain release requirements.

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
| `--band` | `#10151b` | Features band background |
| `--band-ink` | `#d1dbe5` | text and borders on the dark band |
| `--pan` | `#ffffff` | panels, button arrow circle |
| `--acc` (Explore "Worth knowing") | amber, about `#e8a33d` (picked by eye) | small label only |

These live in `src/index.css` and are mapped to Tailwind utilities (`bg-bg`, `text-ink`, `text-mut`, `border-line`, `bg-band`, and so on).

**Font:** Inter. Weights 400, 700, 800. Installed locally with `@fontsource-variable/inter` (no Google Fonts request).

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

**Breakpoint:** the desktop layout starts at 820 px (Tailwind variant `app:`). Below that is the phone layout.

---

## 5. Page specs

### 5.1 Header (all pages, sticky)
Wordmark `VESALIUS3D` left. Centre: HOME, EXPLORE, FEATURES, ABOUT (active link has a 1 px underline). Right: sun/moon toggle and a black **GET STARTED** pill linking to `/explore`. Bottom border `--line`. On Explore the same header is used (no "Log in": there are no accounts).
Phones: wordmark plus hamburger; the menu is a full-screen overlay with the same links.

### 5.2 Landing page `/` (sections in order)
1. **Hero:** eyebrow "INTERACTIVE 3D ANATOMY", title VESALIUS3D, promise text, description, **START EXPLORING** button, half-skeleton / half-muscle figure on the right (waist up, fading out toward the waist).
2. **Explore** (`border-top`): eyebrow, heading "SKELETAL & MUSCULAR SYSTEMS", description, **EXPLORE THE 3D MODEL** button; right side is the muscular back view or the skeleton front view (waist up) with the two-option system selector. Selecting an option slides the old image out and the new one in.
3. **Anatomy regions:** eyebrow, heading "LEARN BY REGION", small description and arrow line on the right, five region cards (cropped image on top, name and arrow below). The cards appear one by one. Each links to `/explore?region=<id>`.
4. **Features** (id `features`, dark band): eyebrow, heading "BUILT FOR BETTER LEARNING", intro, three tools (Take it apart, Click any part, Ask Vesalius), side-view skull image flush to the right and bottom edges.
5. **Get started:** eyebrow "READY TO EXPLORE?", heading, description, **GET STARTED** button, stats row (216 bones, 462 muscles, 5 regions), the same half/half waist-up figure as the hero.
6. **Footer:** wordmark, links (Home, Explore, Features, About), GitHub icon, copyright.

**Scroll animation:** every block slides and fades in (images from the right, text from below) when it is at least about 15% visible, and slides and fades out once it is fully off screen, in the direction it left. It replays every time and uses the `Reveal` component. People who prefer reduced motion get the static layout.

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

**Rebuilding or recompressing models:** extract the GLB, then `npx @gltf-transform/cli meshopt in.glb out.glb --level high`. After compressing, check that the tag count is unchanged. The original uncompressed source model is not in the repo; keep it in shared cloud storage.

---

## 7. Project structure

Current layout (the viewer files marked old are replaced in Phase 3):

```
src/
  main.jsx, App.jsx           router setup
  index.css                   tokens, Tailwind theme, reveal animation
  components/
    layout/  SiteLayout, Header, Footer          (AppShell, SideMenu, RightPanel: old viewer shell)
    ui/      Button, Icons, Reveal
    home/    Hero, SystemsSection, RegionsSection, FeaturesBand, CtaSection, CroppedFigure
    viewer/  Viewer, Scene, SkeletonModel, CameraRig, BoneLabels, LoadingScreen, MuscularPlaceholder   (old viewer)
    info/, chat/                                  (old viewer panels)
  pages/     Home.jsx, Explore.jsx, About.jsx, NotFound.jsx
  data/      landingRegions.js, parts.index.json, placeholderRegions.js (old)
  config/    figures.js, models.js
  hooks/     useBoneInteraction, useExplode, useModelDownload
  store/     useAppStore.js (theme)
  utils/     boneNames.js, regions.js
public/
  models/    glb files
  images/    half, back, skeleton, muscle, profile (WebP cutouts)
```

Target for Phase 3: an `explore/` component folder (ExplorePage, RegionList, SystemSwitch, InfoCard, AskAccordion, ModelView) and `data/regions.json`. State: `system` and `region` live in zustand and are mirrored into the URL query so links and the back button work.

---

## 8. Image assets

The landing page uses five transparent WebP cutouts, all 1024x1536, in `public/images/`:

| File | Used in |
|---|---|
| `half.webp` | Hero and Get started (half skeleton, half muscle) |
| `back.webp` | Systems section, Muscular option; also the Pelvis region crop source is `skeleton.webp` |
| `skeleton.webp` | Systems section, Skeletal option; Pelvis & Lower Back card |
| `muscle.webp` | Leg & Foot and Arm & Hand cards |
| `profile.webp` | Features band; Head & Neck card. It is cut off at its right and bottom edges by design |

Region cards are CSS crops of these images (`src/data/landingRegions.js`), so no separate thumbnails are needed. The hero, systems and CTA figures show the top 46% of the image (`shown` in `src/config/figures.js`).

Still to export from Figma for the Explore page: small region thumbnails (`thumb-*.webp`, one per region) and, if wanted, custom feature icons (the current ones are inline SVG).

Keep each image under about 350 KB; lazy-load everything below the hero (`loading="lazy"`, width and height set to avoid layout shift).

---

## 9. Build steps

Each phase ends with something that runs. Run `npm run lint` and `npm run build` before every commit.

### Phase 0: cleanup and models (done)
Removed Vite leftovers, fixed the `Models.js` import case, added compressed tagged models and the parts index.

### Phase 1: foundations (done)
Router, tokens, Inter font, header (with mobile menu and theme toggle), footer, button pill, About and 404 pages. The old viewer shell stays on `/explore`.

### Phase 2: landing page (done)
Six sections from 5.2, slide-fade scroll reveals, waist-up figures, region cards linking to `/explore?region=<id>`.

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

### Phase 4: About and 404
Finish the About content (5.4), page titles per route.

### Phase 5: responsive pass
Check at 360, 390, 768, 1024, 1440, 1920 px.
- Header collapses at under 820 px.
- Hero, Systems, Features, CTA: two columns from 820 px, stacked below with the image under the copy.
- Region cards: 5 across at 1024+, 3 across tablet, horizontal scroll strip on phones.
- Explore: three columns at 1024+, two columns (canvas and card) at tablet, stacked on phones. The canvas must not block page scroll on touch: on phones use `touch-action: pan-y` until the user taps the canvas, or keep the canvas in a fixed-height block.
- Tap targets at least 44 px; text at least 16 px body on phones.

### Phase 6: QA and deploy
Checklist:
- [ ] `npm run lint` and `npm run build` pass, no console errors
- [ ] Every route works on refresh (needs an SPA rewrite on the host)
- [ ] Keyboard: skip link, visible focus, region buttons usable without a mouse
- [ ] Reduced motion: no camera tween or auto-rotate when `prefers-reduced-motion`
- [ ] Alt text on every image; the canvas has an `aria-label`
- [ ] Lighthouse mobile: performance 80+, accessibility 95+
- [ ] Tested on a real phone: rotate, zoom, scroll past the viewer, rotate the screen
- [ ] No secrets in Git

Deployment is not decided yet. If using Vercel: import the repo, build command `npm run build`, output `dist`, a `vercel.json` rewrite of all non-file paths to `/index.html`, and any API keys set in Vercel's environment settings, never in the repo.

### v2 (after v1 ships)
1. **Explode:** clicking a region moves its parts outward from the region centre (offset = part centre minus region mean, scaled about 1.6; muscles 2.0), fades other regions to about 7%, left and right sides of arms and legs grouped separately.
2. **Click a part:** highlight, camera focus, floating label, and a short definition in the right card. Needs `parts.json` (about 779 entries; draft in batches and review for accuracy; fall back to name plus region text when missing).
3. **Part list and search** in the left column.
4. **Chatbot:** add `api/chat.js`, pass the selected region or part as context, limit to covered topics.
5. **Dark theme** (needs a design first), fascia toggle, quizzes.

---

## 10. Conventions

- Complete, readable files; small components; Tailwind utility classes with the tokens above (no raw hex in components).
- Semantic HTML: one `h1` per page, `nav`, `main`, `footer`, buttons for actions and links for navigation.
- Commit messages: short, imperative ("Add landing hero"). One feature per branch.
- Keep the Figma mockup and this plan in sync: when the design or a decision changes, update both.

## 11. Decisions and open questions

| # | Item | Status |
|---|---|---|
| D1 | No accounts, so no "Log in" button anywhere | decided |
| D2 | Systems selector needs a skeletal image | decided: `skeleton.webp` (front view) is used for the Skeletal option |
| D3 | The theme toggle is in the header as designed, but only the light theme is designed. The dark colours are a temporary mirror of the tokens until a dark design exists | open |
| D4 | Features text mentions "Take it apart" and "Click any part", which arrive in v2 | open |
| D5 | Explore mockup is a flat image, so Explore measurements are approximate; part-selected, exploded and mobile states are not designed | open |
| D6 | Confirm rights and source for the landing page images and the 3D models | open |
| D7 | No licence for the repository yet | decided: none for now |
| D8 | The original uncompressed skeleton source model is not kept in the repo | decided: stored outside Git |

## 12. Credits

3D models and images: add the source and licence here before launch.
