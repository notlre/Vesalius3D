# Vesalius3D — Complete Codebase Guide

This guide explains how **Vesalius3D** is organized, how every part of the frontend, 3D viewer, backend, and database connects, and every HTTP/API call the application makes.

---

## 1. High-Level Architecture

Vesalius3D is a **React 19 + Three.js** single-page application (SPA) paired with:
- **Supabase** for user authentication (JWT) and PostgreSQL storage (`notes`, `note_references`, `learn_progress`) protected by Row Level Security (RLS).
- **Vercel Serverless Functions** (`api/chat.js`) for the **Ask Vesalius** AI anatomy assistant.
- **Google Gemini API** for embeddings and streaming answers grounded in a pre-built knowledge base (`api/_lib/kb.json`).
- **Upstash Redis** for atomic request quotas, concurrency leases, and Gemini free-tier budgets.

```mermaid
flowchart TB
  subgraph Browser["Browser (React 19 + Vite + Three.js)"]
    UI["Pages & Components<br/>(Home, ModelChoice, Explore, About)"]
    Viewer["3D Viewer<br/>(Viewer → Scene → ModelView + OutlinePass)"]
    Hooks["Feature Hooks<br/>(AuthContext, useExploreState, useNotes, useLearn, useChat)"]
    UI --> Viewer
    UI --> Hooks
  end

  subgraph Supabase["Supabase (Auth + PostgreSQL + RLS)"]
    Auth["Auth API<br/>/auth/v1/*"]
    DB["PostgREST & RPC<br/>/rest/v1/notes, learn_progress, rpc/save_note"]
  end

  subgraph Vercel["Vercel Serverless (api/chat.js)"]
    ChatAPI["POST /api/chat<br/>(NDJSON Stream)"]
    KB["Bundled Knowledge Base<br/>api/_lib/kb.json (904 chunks)"]
    ChatAPI --> KB
  end

  subgraph External["External Services"]
    Redis["Upstash Redis REST<br/>(Quotas + Provider Budgets)"]
    Gemini["Google Gemini API<br/>(Embedding + Flash-Lite)"]
  end

  Hooks -- "JWT Auth" --> Auth
  Hooks -- "Bearer JWT + RLS" --> DB
  Hooks -- "POST /api/chat (Bearer JWT)" --> ChatAPI
  ChatAPI -- "Verify JWT (/auth/v1/user)" --> Auth
  ChatAPI -- "Lua Scripts (EVAL / ZREM)" --> Redis
  ChatAPI -- "embedContent / streamGenerateContent" --> Gemini
```

---

## 2. File Structure & Module Map

```text
vesalius3d/
├── api/                          # Vercel serverless backend (Node ESM)
│   ├── chat.js                   # POST /api/chat entrypoint & NDJSON streaming handler
│   └── _lib/                     # Private server modules (not exposed as routes)
│       ├── auth.js               # Verifies Supabase Bearer JWT via /auth/v1/user
│       ├── validate.js           # Validates request body size, messages, context, @references
│       ├── limits.js             # Upstash Redis user/day/min/active quota & concurrency lease
│       ├── providerBudget.js     # Upstash Redis Gemini RPM/TPM/RPD budget reservations
│       ├── policy.js             # Medical-advice gate (blocks diagnosis/treatment requests)
│       ├── anatomyTerms.js       # Canonical anatomy synonyms, region scope terms, location intent
│       ├── catalog.js            # Memoized catalog chunk builder (779 parts, 10 regions, 20 facts)
│       ├── subject.js            # Subject & longest-match structure resolution (namedTargets)
│       ├── questionIntent.js     # Deterministic fast paths (counts, superlatives: femur/stapes/gluteus)
│       ├── attachmentEvidence.js # Curated muscle–bone attachment ledger & startup validator
│       ├── attachmentLookup.js   # Deterministic attachment & explicit-show responder
│       ├── knowledge.js          # Runtime loader & SHA-256 validator for kb.json
│       ├── retrieve.js           # Hybrid Dense + BM25 RRF retrieval & parent section expansion
│       ├── gemini.js             # Gemini HTTP client, model constants, retry/timeout wrapper
│       ├── prompt.js             # System/user prompt builder & answer/citation validator
│       ├── citations.js          # Consolidates inline [n] citations & viewer targets
│       ├── stream.js             # SSE stream parser & JSON answer prefix extractor
│       ├── documents.json        # Reviewed PDF document metadata/excerpts
│       └── kb.json               # Pre-embedded knowledge base (904 chunks, 91 parent sections)
│
├── supabase/
│   └── schema.sql                # PostgreSQL tables, indexes, RLS policies, save_note() RPC
│
├── src/                          # React frontend
│   ├── main.jsx                  # React root mount + global CSS imports
│   ├── App.jsx                   # AuthProvider + BrowserRouter routes + global AuthModal
│   ├── index.css                 # Tailwind v4 theme tokens, dark palette, scrollbars
│   ├── orientation.css           # Portrait/landscape phone orientation guard styles
│   ├── lib/
│   │   └── supabase.js           # Singleton Supabase browser client (persistSession + autoRefresh)
│   ├── context/
│   │   ├── AuthContext.jsx       # Session state, AuthModal state, signIn/signUp/signOut
│   │   └── useAuth.js            # React context + useAuth() hook
│   ├── config/
│   │   └── models.js             # Public paths to skeletal.glb and muscular.glb
│   ├── data/                     # Static anatomy datasets bundled into client & server
│   │   ├── parts.index.json      # Master index of all 216 bones + 563 muscular structures
│   │   ├── regions.json          # 5 anatomical region descriptions & metadata
│   │   ├── skeletalDescriptions.json
│   │   ├── muscularDescriptions.json
│   │   └── modelOverviews.json
│   ├── pages/
│   │   ├── Home.jsx              # Landing page (Hero, Systems, Regions, Features, CTA)
│   │   ├── ModelChoice.jsx       # System picker (/choose-model → Skeletal vs Muscular)
│   │   ├── Explore.jsx           # Main workspace (3D Viewer, Regions, Study, Info/Chat, Notes, Learn)
│   │   ├── About.jsx             # Project & attribution page
│   │   └── NotFound.jsx          # 404 fallback
│   ├── components/
│   │   ├── layout/               # SiteLayout.jsx, Header.jsx, Footer.jsx
│   │   ├── auth/                 # AuthModal.jsx (Sign in / Create account dialog) + auth.css
│   │   ├── viewer/               # Viewer.jsx, Scene.jsx, ModelView.jsx, CameraRig.jsx,
│   │   │                         # ViewerToolbar.jsx, LoadingScreen.jsx, Rings.jsx, useModelLabels.js
│   │   ├── explore/              # RegionList.jsx, InfoPanel.jsx, LearnPanel.jsx, LearnExitDialog.jsx
│   │   ├── notes/                # NotebookWindow.jsx, NoteBodyEditor.jsx, notes.css
│   │   ├── chat/                 # ChatPanel.jsx, chat.css
│   │   ├── home/                 # Hero, SystemsSection, RegionsSection, FeaturesBand, CtaSection
│   │   └── ui/                   # Button, Wordmark, Icons, PenIcon, SystemToggle, Reveal
│   ├── hooks/
│   │   ├── useExploreState.js    # Active system, framed region/part/group, isolation, fascia, URL sync
│   │   ├── useModelDownload.js   # Streaming GLB download with progress bar & blob URL caching
│   │   ├── useNotes.js           # Supabase notes CRUD, 800ms autosave, flush, account-switch guard
│   │   ├── useLearn.js           # Learn quiz state machine & Supabase learn_progress sync
│   │   └── useChat.js            # NDJSON streaming client, @references, source/focus sanitization
│   ├── utils/
│   │   ├── parts.js              # Fast lookup helpers over parts.index.json
│   │   ├── searchParts.js        # Prefix/substring search for @ mentions
│   │   ├── anatomyTargets.js     # Validates focus/focusGroup targets against catalog
│   │   ├── chatReferences.js     # Builds/dedupes @reference objects for chat
│   │   ├── chatStream.js         # Client NDJSON reader for /api/chat responses
│   │   ├── learn.js              # Curated Learn question pools & fuzzy answer matching
│   │   ├── learnProgress.js      # Best-score merging & region progress calculation
│   │   ├── noteContent.js        # Parses/formats inline @[system:partId] tokens in notes
│   │   ├── noteValidation.js     # Client-side length/count validation & reference enrichment
│   │   └── viewerLayout.js       # Camera framing viewport calculations
│   └── audio/                    # soundEngine.js, useExploreSounds.js, base64 UI audio clips
│
├── public/
│   ├── favicon.svg               # App icon
│   └── models/
│       ├── skeletal.glb          # ~1.5 MB GLTF binary (216 bones)
│       └── muscular.glb          # ~4.9 MB GLTF binary (462 muscles, 14 tendons, 87 fascia)
│
├── scripts/                      # Offline KB build, PDF extraction (Python), RAG eval benchmarks
├── tests/
│   ├── *.test.mjs                # Node unit & integration tests (chat, RAG, notes, auth, catalog)
│   ├── structured_chunks_test.py # Python PDF chunker unit tests
│   └── browser/                  # Playwright E2E specs + helpers/mockAuth.js
│
├── vercel.json                   # Serverless function bundling (kb.json), security headers, SPA rewrites
├── vite.config.js                # Vite 8 + React + Tailwind v4 build config
├── playwright.config.js          # Playwright Chrome runner (dev server on 127.0.0.1:5181)
└── package.json                  # Dependencies & npm scripts
```

---

## 3. Frontend Architecture

### Routing & Page Shell
- [`App.jsx`](../src/App.jsx) wraps the entire app in `<AuthProvider>` and `<BrowserRouter>`, rendering `<AuthModal />` globally at the root so any page or gated action can open it.
- [`SiteLayout.jsx`](../src/components/layout/SiteLayout.jsx) renders `<Header />` and `<Footer />` on `/`, `/choose-model`, `/about`, and `*`. On `/explore`, it omits them so the 3D workspace fills 100% of the viewport (`h-dvh`).
- [`Header.jsx`](../src/components/layout/Header.jsx) shows the Wordmark, navigation links, and a single **Sign in** / **Sign out** pill button.
- [`Footer.jsx`](../src/components/layout/Footer.jsx) displays `© 2026 Vesalius3D. All rights reserved.` across all pages.

### Explore Workspace (`src/pages/Explore.jsx`)
`Explore.jsx` is the central coordinator connecting all interactive systems:
- **State**: `useExploreState()` tracks `system` (`skeletal` | `muscular`), `framedRegion`, `isolatedRegion`, `part`, `selectedGroup`, `showFascia`, and `navigationRevision` (incremented on every manual navigation so stale async chat responses don't hijack the camera).
- **Auth gating**: The 3D viewer and region/part info panels work without logging in. Clicking **Learn**, **My notes**, or **Ask Vesalius** when signed out calls `openAuthModal({ reason, onSuccess })`—once the user signs in, `AuthContext` automatically runs `onSuccess` to open the feature they clicked.
- **Sign-out safety**: `handleSignOut()` awaits `notes.flush()` first. If saving fails, sign-out aborts and the Notebook window opens to display the error and retry button. Only after `signOut()` succeeds does it clear chat state.

### 3D Viewer Pipeline (`src/components/viewer/`)
1. **[`useModelDownload.js`](../src/hooks/useModelDownload.js)**: Fetches `public/models/skeletal.glb` immediately (and `muscular.glb` lazily on first switch) via `fetch()` + `ReadableStream` to report exact download percentage to `LoadingScreen`, converting the bytes to an in-memory `blob:` URL.
2. **[`Viewer.jsx`](../src/components/viewer/Viewer.jsx)**: Mounts the React Three Fiber `<Canvas>`, tracks pointer drag vs. click (`gesture.current.moved`), handles WebGL context loss/recovery, and renders `<ViewerToolbar />` (zoom, zoom-lock, reset, spread/explode slider, isolate region, labels toggle, fascia toggle).
3. **[`Scene.jsx`](../src/components/viewer/Scene.jsx)**: Sets up lights, `<OrbitControls />`, `<CameraRig />`, `<ModelView />`, and `<OutlineRenderer />`.
   - **Inward-glowing highlights**: `OutlineRenderer` runs Three.js `EffectComposer` (`RenderPass` + `OutlinePass`) with a custom `INWARD_OUTLINE_FRAGMENT_SHADER` using `NormalBlending`. It masks the crisp border (`edgeTexture1`, `edgeThickness: 2.3`, `edgeStrength: 4.4`) to the interior of the part (`1.0 - maskColor.r`) and blends `edgeTexture2` (`edgeGlow: 0.65`) for a subtle border glow. Skeletal highlight is `#dc2626` (red); muscular highlight is `#ffca67` (gold).
4. **[`ModelView.jsx`](../src/components/viewer/ModelView.jsx)**: Loads the GLTF scene, maps GLTF node indices to `parts.index.json` via `parser.associations`, computes per-region explode offsets (`worldOffset`), runs throttled hover raycasting (~30fps), smoothly damps opacity and explode spread in `useFrame`, and feeds selected/hovered meshes to `OutlineRenderer`.
5. **[`CameraRig.jsx`](../src/components/viewer/CameraRig.jsx)**: Smoothly animates the camera and `OrbitControls` target to frame the whole body, a region, a single part, or a `focusGroup` using bounding boxes registered by `ModelView`.

---

## 4. Deep Dive: Database & Authentication (Supabase)

### Database Schema (`supabase/schema.sql`)

```mermaid
erDiagram
  AUTH_USERS["auth.users (Supabase Auth)"] ||--o{ NOTES : "owns (owner_id)"
  NOTES ||--o{ NOTE_REFERENCES : "has (note_id)"
  AUTH_USERS ||--o{ LEARN_PROGRESS : "tracks (owner_id)"

  AUTH_USERS {
    uuid id PK
    text email
    jsonb raw_user_meta_data "contains { username }"
  }
  NOTES {
    uuid id PK
    uuid owner_id FK "default auth.uid()"
    varchar_120 title "default 'Untitled note'"
    text body "max 40,000 chars"
    timestamptz created_at
    timestamptz updated_at
  }
  NOTE_REFERENCES {
    uuid note_id PK_FK "ON DELETE CASCADE"
    varchar_10 system PK "'skeletal' | 'muscular'"
    integer part_id PK ">= 0"
  }
  LEARN_PROGRESS {
    uuid owner_id PK_FK "default auth.uid()"
    varchar_10 system PK "'skeletal' | 'muscular'"
    varchar_40 region PK "5 allowed region IDs"
    varchar_10 mode PK "'nameIt' | 'findIt'"
    integer correct "0 <= correct <= total"
    integer total "> 0"
    timestamptz updated_at
  }
```

### Row Level Security (RLS)
Every user table has `ENABLE ROW LEVEL SECURITY` with policies scoped to the `authenticated` role:
- **`public.notes`** & **`public.learn_progress`**: `USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id)` — users can only read, insert, update, or delete their own rows.
- **`public.note_references`**: Ownership is verified via an `EXISTS` subquery against `public.notes` (`n.id = note_id AND n.owner_id = auth.uid()`).

### Atomic `public.save_note` RPC
Updating a note's title, body, and `@` references requires modifying two tables (`notes` and `note_references`). Instead of issuing separate client calls that could partially fail, `supabase/schema.sql` defines a PostgreSQL function:
- `public.save_note(p_note_id UUID, p_title TEXT, p_body TEXT, p_refs JSONB)`
- Runs as **`SECURITY INVOKER`** (respects caller RLS).
- Validates `p_refs` is a JSON array with `<= 20` items.
- Updates `public.notes` (`WHERE id = p_note_id AND owner_id = auth.uid()`), deletes old `note_references`, inserts the deduplicated new references, and returns the complete updated note JSON in a single transaction.

### Authentication Flow (`AuthContext.jsx` + `AuthModal.jsx`)
- **Client setup** ([`src/lib/supabase.js`](../src/lib/supabase.js)): Initializes `createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)` with `persistSession: true` (stores tokens in `localStorage`) and `autoRefreshToken: true`.
- **Create account**: Collects `Username`, `Email`, and `Password` (min 6 chars) and calls `supabase.auth.signUp({ email, password, options: { data: { username } } })`.
  - If Supabase email confirmation is off, `data.session` is returned immediately and the user is signed in.
  - If email confirmation is on, `needsConfirmation: true` is returned and the modal displays a notice to check email.
- **Sign in**: Collects `Email` and `Password` only (`supabase.auth.signInWithPassword`). Supabase returns the session including `user.user_metadata.username`.
- **Display label**: Both the Study panel (`Explore.jsx`) and header tooltip (`Header.jsx`) display `user.user_metadata.username` (falling back to `user.email.split('@')[0]` for legacy accounts) so full emails are never exposed in the UI.
- **Sign out**: Calls `supabase.auth.signOut({ scope: 'local' })` to clear the current device's `localStorage` session reliably; only clears React state when `!error`.

---

## 5. Deep Dive: Study Notebook (`useNotes.js` + `NotebookWindow.jsx`)

The Study Notebook lets signed-in users write study notes with clickable `@` links to 3D anatomical structures.

### How It Works
1. **Lazy Load**: Notes are loaded when the notebook opens (`notes.load()`), fetching summaries (`id`, `title`, `updated_at`, `note_references(count)`) ordered by `updated_at DESC`, then fetching the full body of the last-opened note (remembered per user in `localStorage` key `vesalius-notes:last-note:<userId>`).
2. **Inline `@` References**:
   - Typing `@` in `NoteBodyEditor.jsx` searches `parts.index.json` via `searchParts.js`.
   - Selecting a part inserts an inline token (`@[skeletal:169]`) parsed by `noteContent.js` into interactive chips that focus the 3D viewer when clicked.
   - Before saving, `validateNotePayload()` (`noteValidation.js`) enforces title `<= 120` chars, body `<= 40,000` chars, and `<= 20` unique valid references.
3. **Debounced Autosave & Flush**:
   - Editing updates React state immediately (`saveStatus = 'unsaved'`) and starts an `800ms` debounce timer (`DEBOUNCE_MS`).
   - When the timer fires—or when the user switches notes, closes the notebook, opens Chat/Learn, or clicks **Sign out**—`flush()` cancels the timer, compares against `savedRef.current` to skip no-op saves, coalesces concurrent saves via `savingRef.current`, and calls `supabase.rpc('save_note', ...)`.
   - While `saveStatus` is `'unsaved'`, `'saving'`, or `'error'`, a `beforeunload` listener warns before closing the browser tab.
4. **Account-Switch Privacy Guard**:
   - `useNotes.js` maintains a `sessionGenRef` counter incremented synchronously in `useLayoutEffect([userId])` whenever the user signs out or switches accounts.
   - Every async method (`load`, `flush`, `createNote`, `selectNote`, `deleteNote`, `refresh`) captures `const gen = sessionGenRef.current` before awaiting and aborts immediately if `sessionGenRef.current !== gen`, preventing delayed responses from a previous account from leaking into the next account's state.

---

## 6. Deep Dive: Learn Mode (`useLearn.js` + `LearnPanel.jsx`)

Learn Mode turns any selected body region into an interactive anatomy quiz tied directly to the 3D model.

### Question Generation (`src/utils/learn.js`)
- Each `(system, region)` pair has a curated list of structures.
- Bilateral structures (left + right) are grouped into a single quiz item (`partIds: [leftId, rightId]`, `practiceIds`) so learners aren't quizzed twice on the same paired bone/muscle.

### State Machine (`useLearn.js`)
```mermaid
stateDiagram-v2
  [*] --> chooser: learn.open(system, region)
  chooser --> question: learn.start('nameIt' | 'findIt')
  question --> feedback: submitName() / submitFind(partId)
  feedback --> question: advance() (more questions)
  feedback --> results: advance() (last question)
  results --> question: retry()
  results --> chooser: changeMode()
  results --> [*]: close()
```

- **Name It**: Highlights `currentQuestion.practiceIds` on the 3D model (labels are forced off via `forceLabelsOff={learn.active}`). The user types the structure name; `answerMatchesLearnPart()` accepts normalized names and configured aliases.
- **Find It**: Displays a target structure name and waits for the user to click a mesh in the 3D viewer (`Viewer.jsx` routes clicks to `onLearnPick` → `learn.submitFind(piece.id)`). Wrong picks allow revealing the answer on the 3D model (`revealFindAnswer()`).
- **Exit Guard**: Trying to switch regions, systems, or leave `/explore` mid-quiz triggers `LearnExitDialog` so progress isn't accidentally lost.
- **Score Syncing**: On reaching `results`, `mergeLearnBest()` compares the new score against the user's saved best for `(system, region, mode)`. If improved, `useLearn.js` upserts directly into Supabase `public.learn_progress` with `onConflict: 'owner_id,system,region,mode'`.

---

## 7. Deep Dive: All HTTP Requests & APIs

Every network call in Vesalius3D falls into one of **6 HTTP channels**.

### 7.1 Ask Vesalius API (`POST /api/chat` — Vercel Serverless)

```mermaid
sequenceDiagram
  participant Client as useChat.js (Browser)
  participant API as api/chat.js (Vercel)
  participant Supa as Supabase Auth
  participant Redis as Upstash Redis
  participant Gem as Google Gemini

  Client->>API: POST /api/chat<br/>Authorization: Bearer <jwt><br/>{ messages, context, references }
  API->>Supa: GET /auth/v1/user (verify JWT)
  Supa-->>API: 200 { id, email }
  API->>Redis: EVAL reserveRequest (20/hr user, 200/day, 10/min, 2 active)
  Redis-->>API: 1 (allowed + lease UUID)

  alt Medical advice / Attachment lookup / Explicit Show / Curated Fact
    API->>Redis: ZREM active lease
    API-->>Client: 200 NDJSON { type: "result", value }
  else Hybrid RAG + Gemini
    API->>Redis: EVAL reserveProvider (embedding budget)
    API->>Gem: POST :embedContent (gemini-embedding-001, 768 dims)
    Gem-->>API: query vector
    Note over API: Cosine + BM25 RRF over kb.json<br/>+ Parent section expansion (<= 12 KB)
    API->>Redis: EVAL reserveProvider (generation budget)
    API->>Gem: POST :streamGenerateContent (gemini-3.1-flash-lite)
    Note over API,Gem: Retries once with gemini-3.5-flash-lite on 503/timeout
    Gem-->>API: SSE JSON { medical, answer, focus }
    Note over API: validateAnswer + namedTargets part chips + single-part auto-focus
    API->>Redis: ZREM active lease
    API-->>Client: 200 NDJSON { type: "result", value }
  end
```

- **Endpoint**: `POST /api/chat` (`maxDuration: 60s` in `vercel.json`, 55s internal `AbortSignal.timeout`).
- **Headers**:
  - Request: `Content-Type: application/json`, `Authorization: Bearer <supabase_access_token>` (same-origin checked when `Origin` header is present).
  - Response: `Content-Type: application/x-ndjson; charset=utf-8`, `Cache-Control: no-store`.
- **Request Body** (validated by `api/_lib/validate.js`, `<= 16,000` bytes):
  ```json
  {
    "messages": [{ "role": "user", "content": "show me the smallest bone in the body" }],
    "context": { "system": "skeletal", "region": null, "partId": null },
    "references": [{ "kind": "part", "system": "skeletal", "partId": 169 }]
  }
  ```
  - Up to 6 sanitized `user`/`assistant` messages (user `1–500` chars, assistant capped at `600` chars), up to 5 unique `@` references (`model`, `region`, or `part`).
- **Response Stream (NDJSON lines)**:
  - `{"type":"status","value":"The AI service is busy. Trying once more…"}` (sent on fallback retry)
  - `{"type":"result","value":{"answer":"...","sources":[...],"focus":{...},"focusGroup":{...},"related":[...]}}`
  - `{"type":"error","value":"..."}` (mid-stream failure)
  - Pre-stream failures return standard JSON `{"error":"..."}` with HTTP `400`, `401`, `403`, `405`, `413`, `429`, or `503`.
- **Client-side safety** ([`src/hooks/useChat.js`](../src/hooks/useChat.js)):
  - Re-validates all `sources` (HTTPS-only external URLs), validates `focus` / `focusGroup` / `related` against the local catalog, and only moves the 3D camera if `navigationRevision` hasn't changed while the request was in flight.
  - On HTTP `401`, invokes `requestChatAuth` to reopen `AuthModal`.

### 7.2 Supabase Auth REST API (`https://<project>.supabase.co/auth/v1/*`)
Called automatically by `@supabase/supabase-js` in the browser and directly by `api/_lib/auth.js` on the server:

| Method & Path | Caller | Purpose |
|---|---|---|
| `POST /auth/v1/signup` | `AuthContext.signUp` | Creates user with `{ email, password, data: { username } }`. |
| `POST /auth/v1/token?grant_type=password` | `AuthContext.signIn` | Exchanges email + password for JWT session. |
| `POST /auth/v1/token?grant_type=refresh_token` | `supabase-js` auto-refresh | Refreshes expiring access token in background. |
| `GET /auth/v1/user` | `api/_lib/auth.js` | Server-side JWT verification on every `POST /api/chat`. |

*(Sign out uses `{ scope: 'local' }`, which clears local storage directly without requiring a network call to `/auth/v1/logout`.)*

### 7.3 Supabase PostgREST & RPC API (`https://<project>.supabase.co/rest/v1/*`)
All calls include `apikey: VITE_SUPABASE_ANON_KEY` and `Authorization: Bearer <user_jwt>` automatically via the Supabase client:

| Method & Path | Caller | Purpose |
|---|---|---|
| `GET /rest/v1/notes?select=id,title,updated_at,note_references(count)&order=updated_at.desc` | `useNotes.load` / `refresh` | Fetches the signed-in user's note list. |
| `GET /rest/v1/notes?select=id,title,body,created_at,updated_at,note_references(system,part_id)&id=eq.<uuid>` | `useNotes.fetchNoteById` | Loads a single full note with its references. |
| `POST /rest/v1/notes` | `useNotes.createNote` | Inserts a new `'Untitled note'` row. |
| `DELETE /rest/v1/notes?id=eq.<uuid>` | `useNotes.deleteNote` | Deletes a note (cascades `note_references`). |
| `POST /rest/v1/rpc/save_note` | `useNotes.flush` | Atomically updates title, body, and replaces `note_references`. |
| `GET /rest/v1/learn_progress?select=system,region,mode,correct,total` | `useLearn` effect | Loads saved Learn best scores on login. |
| `POST /rest/v1/learn_progress?on_conflict=owner_id,system,region,mode` | `useLearn.advance` | Upserts improved best score after finishing a quiz. |

### 7.4 Upstash Redis REST API (`UPSTASH_REDIS_REST_URL`)
Called server-side via `POST` with `Authorization: Bearer <UPSTASH_REDIS_REST_TOKEN>` and JSON command arrays (`["EVAL", script, ...]` or `["ZREM", key, member]`):
- **[`api/_lib/limits.js`](../api/_lib/limits.js)**: Atomically enforces `20 req/hr` per HMAC-hashed user ID, `200 req/day` (Pacific Time), `10 req/min` global, and `2` concurrent active leases (released via `ZREM` in `finally`).
- **[`api/_lib/providerBudget.js`](../api/_lib/providerBudget.js)**: Enforces shared Gemini free-tier budgets across environments using `GEMINI_QUOTA_NAMESPACE`:
  - `gemini-3.1-flash-lite`: `10 RPM / 200k TPM / 400 RPD`
  - `gemini-3.5-flash-lite`: `15 RPM / 250k TPM / 500 RPD`
  - `gemini-embedding-001`: `60 RPM / 24k TPM / 800 RPD`

### 7.5 Google Gemini REST API (`generativelanguage.googleapis.com/v1beta`)
Called server-side in [`api/_lib/gemini.js`](../api/_lib/gemini.js) with `x-goog-api-key: GEMINI_API_KEY`:
- **Embeddings**: `POST /models/gemini-embedding-001:embedContent` (`taskType: 'RETRIEVAL_QUERY'`, `outputDimensionality: 768`, L2-normalized).
- **Streaming Generation**: `POST /models/gemini-3.1-flash-lite:streamGenerateContent?alt=sse` (15s timeout, `temperature: 0.1`, `maxOutputTokens: 1000`, `thinkingConfig: { thinkingBudget: 0 }`, structured JSON schema `{ medical, answer, focus }`). Retries once on upstream `503` or timeout with `gemini-3.5-flash-lite` (`25s`, `thinkingLevel: 'MINIMAL'`).

### 7.6 Static 3D Model Assets
- `GET /models/skeletal.glb` & `GET /models/muscular.glb`: Streamed by `useModelDownload.js` with `Content-Length` progress tracking and cached in memory as `URL.createObjectURL(blob)`.

---

## 8. Offline Knowledge Base & Testing

### Offline KB Pipeline (`scripts/`)
1. `python scripts/extract-pdf-sources.py` + `scripts/structured_chunks.py` extracts page-scoped, marker-bounded passages from source PDFs into `tmp/rag-staging/`.
2. `npm run build:kb` (`scripts/build-kb.mjs`) or `npm run build:kb:reviewed` embeds changed chunks via `gemini-embedding-001` with incremental hash caching and writes `api/_lib/kb.json`.
3. At runtime, `api/_lib/knowledge.js` validates model, dimensions, SHA-256 hashes, and parent-slice provenance—Vercel deployments never run Python or regenerate embeddings.

### Test Suites (`tests/`)
- **Node Unit & Integration Tests**:
  - `npm run test:chat` runs 9 test scripts (`anatomyTargets`, `attachmentLookup`, `providerReliability`, `chat`, `chatSubject`, `questionIntent`, `knowledge`, `ragQuality`, `ragRedesign`) by stubbing `globalThis.fetch` for deterministic Supabase/Redis/Gemini responses.
  - `npm run test:notes` validates note payloads, Learn progress merging, and `api/_lib/auth.js`.
  - `npm run check:retrieval` evaluates recall@5 and abstention against `tests/fixtures/rag-benchmark.json`.
- **Playwright Browser E2E Tests** (`npm run test:orientation`):
  - Runs against Vite on `http://127.0.0.1:5181` using `tests/browser/helpers/mockAuth.js` to intercept `**/auth/v1/**` and `**/rest/v1/**` routes in Chrome without needing a live Supabase project.
  - Covers auth gating, username display, sign-out flush & stale-load guards, desktop/mobile notebook flows, `@` chat references, document sources, responsive explore layout, and audio controls.
