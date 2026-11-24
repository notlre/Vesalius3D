# Ask Vesalius navigation and @ references: session handoff

**Checkpoint date:** November 24, 2026 (Asia/Manila).  
**Repository:** `C:/Users/LENOVO/ZaiFiles/Projects/WebSysFinalProject/Vesalius3D/vesalius3d`  
**Branch:** `feat/rag`  
**HEAD observed:** `6c5e889` — `Add RAG policy, enhance tests, and implement structured extraction checks`.

## 1. Read this first

The feature is **partially implemented and NOT accepted**. The frontend is substantially written, but the attachment backend is only an initial, unintegrated evidence module with known review blockers. Do not describe the scapula issue as fixed yet.

The user requested this handoff because they plan to move to a new session. Implementation was stopped for documentation. No commit, deployment, new source ingestion, embedding rebuild, or live Gemini call was performed for this feature.

The user explicitly requested **Luna xMax implementation subagents**. Implementers must never review or accept their own work. The parent orchestrator independently reviews changes, verifies evidence, runs acceptance checks, and returns detailed correction requests until accepted or a concrete blocker needs user discussion.

Two agents hit the account usage limit before completing their work. The tool reported a retry time of **1:13 PM**, but did not specify its timezone; do not treat that as a verified Manila time. Their files remain in the workspace. Do not repeatedly restart blocked agents. Agent IDs from the old session may not carry into a new session.

### Immediate next-session priorities

1. Read this file and inspect the actual working tree. Preserve all existing changes.
2. Fix and independently review the evidence module before integrating it into the endpoint.
3. Implement the missing backend lookup, subject resolution changes, response assembly, and backend tests.
4. Review the completed chat code and the latest, incompletely reviewed viewer changes.
5. Run local checks, then at most the **one remaining browser attempt**, following section 8.
6. Accept only with evidence of the required behavior. Report any remaining validation gap honestly.

## 2. User intent and agreed behavior

### General bug

The user asked, while viewing the skeleton:

> show me the muscles that is connected to scapula

The chatbot replied with the scapula's definition and attachment-site description. It did not switch to the muscular model or show related muscles.

The underlying problem is broader than scapula: the pipeline treats a named structure as the answer/navigation target instead of distinguishing the **query subject**, **relationship**, **requested result structures**, and **viewer action**. Retrieval pins the subject's definition, and the current backend can return only one focus target.

### Decisions already confirmed with the user

- For a supported show request, automatically switch models and highlight the supported group.
- Return clickable result pills under the answer. Clicking a result focuses the individual part.
- Each result also has a separate `@` action to attach it to the next question.
- Show a **verified subset** when sources establish only some attachments. Explicitly call it examples supported by current sources; never claim completeness.
- This version supports muscle–bone attachments **in both directions**, plus ordinary requests to show multiple named parts. Movement and stabilization relations are not included.
- Use explicit typed or attached sides. Otherwise default paired anatomy to the right and state that choice.
- Chat reference entry must use **`@`**, matching the notebook's interaction conventions.
- Remove **Add reference** and **Add current selection** buttons.
- Selected references appear as removable pills above the input.
- References **clear immediately after a valid send**. Each submitted question keeps an immutable snapshot. Errors and cancellation do not restore attachments; locally blocked sends preserve them.
- Support up to five input references/subjects across skeletal and muscular models, regions, and parts.
- Viewer selection alone is not an implicit reference. Unattached “this/it/its/here” without a named subject requests clarification.
- Keep privacy above the input, pending dots, reduced-motion behavior, educational policy, and API budgets.
- If implementation encounters a real evidence/feasibility blocker, discuss it rather than inventing support.

### Standing constraints

- Anatomy study helper: anatomy, condition mechanisms, and age-related changes only. No personal assessment, treatment, doses, rehabilitation, prevention plans, or other medical recommendations.
- Keep Gemini models, bundled JSON index, Vercel endpoint, and Upstash. Normal RAG ceiling stays one embedding call plus one generation call. Pure attachment lookups should use neither.
- No new providers, graph database, dependencies, external source expansion, or embedding rebuild for this feature.
- Stop browser/website checks after two failures; do not force further attempts. Stop live provider checks on HTTP 503 without retries.
- No deployment or commit is authorized as part of this task.
- Ponytail and caveman preferences were active: use existing helpers, minimal complete changes, concise user communication. This handoff is detailed because the user explicitly requested complete context.

## 3. Approved technical contract

### Reviewed attachment table

- Review all **43** muscular descriptions with an `Attachments` field, plus explicit attachment statements elsewhere in approved descriptions and PDFs.
- Store canonical structures, direction/endpoint role where established, exact **fixed reviewed quote**, source chunk identity, and any landmark-to-parent-bone proof.
- Store a muscle–bone edge once; query it in either direction.
- Include only explicit attachment evidence. Proximity, action, stabilization, and generic “attachment sites” statements do not establish a specific pair.
- Landmarks require existing approved evidence mapping them to parent bones. Do not fill gaps from model knowledge or external anatomy facts.
- Do not infer every modeled muscle subdivision's attachment from a general parent-muscle statement.
- Validate quotes, source identity, and catalog targets. Missing, changed, or ambiguous evidence must fail validation.
- Pure bounded lookup answers are assembled deterministically with citations. Explanations/additional questions remain RAG and retain policy classification.
- Treat “connected” as ambiguous for unsupported structure/relation types. Unsupported attachment requests get a specific not-covered answer with no navigation; a generic definition is not success.
- Resolve references and typed names before count/ranking shortcuts. Shortcuts must not silently ignore attachments.
- An attached sided part resolves an otherwise unsided mention of the same structure; do not add the opposite default side as an extra subject.
- Attachment lookup must not be restricted to current viewer system or region; some muscles span regions.
- If a query specifically asks for origins/insertions, filter only evidence establishing that role or clarify/abstain. Do not label every attachment as an origin or insertion.

### Response extension

Preserve existing `answer`, `sources`, and `focus`. Add optional:

```text
related: [
  {
    target: { system, region, partId },
    label,
    relation: "attachment",
    sourceNumbers: [positive displayed citation numbers]
  }
]
focusGroup: { system, region, partIds: [catalog integer IDs] }
```

- `focus` and `focusGroup` are mutually exclusive.
- Server derives targets and labels from the catalog; Gemini must not introduce arbitrary IDs or edges.
- Every related result cites verified evidence. Source numbers must match the final displayed citations after consolidation.
- Maximum **12 distinct result targets** per response, sorted by region and label. State truncation in the answer if necessary; no separate `relatedTruncated` field was agreed or is needed.
- Five-subject limit applies to user inputs, not related results.
- Group by system and region. Automatic focus chooses the largest group, ties by region ID, then system for deterministic ordering.
- Provide Show group controls for remaining groups, including single-member groups in another region.
- Ordinary named multi-part show requests also support groups; every target must have valid catalog evidence. Explanation-only questions must not automatically move the camera.

### Viewer

- Reuse `framedParts` in the renderer and camera union bounds, already used by Learn.
- Persist validated group selection across model/region URL navigation. A group has one system, one region, 1–12 distinct valid IDs.
- Clear individual selection when focusing a group. Show a group heading/count, not an arbitrary member's definition.
- Clicking a member focuses it individually while preserving transcript results.
- Manual part/system/region selection, reset, and entering Learn clear the temporary group. Keep Learn's selection behavior independent.
- Handle fascia visibility consistently, including history/refresh rehydration.
- Suppress stale automatic navigation using a monotonic navigation revision, including away-and-back transitions; context equality alone is insufficient.
- Cancellation, malformed output, refusal, and unsupported answers must not navigate.

### Chat @ interaction

- Typing `@` in the plain textarea opens the picker above the input, focuses search, and supports Models/Regions/Parts across both systems.
- Use textarea input events for mobile/paste/composition as well as keyboard support.
- Arrow Up/Down selects results; Enter chooses; Escape cancels; pointer selection works.
- Choosing removes the triggering `@` segment, adds the reference pill, closes the picker, and restores caret position. Cancellation preserves draft text/caret.
- No notebook storage tokens or contenteditable editor in chat.
- Duplicate prevention and five-reference status remain. Show a persistent small `Type @ to reference anatomy` hint.
- Bound picker/chip scrolling so privacy and input remain accessible on short/mobile screens.

## 4. Agent assignments and observed status

All agents were spawned with `model: "gpt-6-luna"`, `reasoning_effort: "max"`, `fork_turns: "none"`. Each was told to read `tmp/attachment-feature-plan.md`, respect ownership, run only focused checks, and never approve its work. That temporary file contains the initial shared plan but this document is the durable handoff.

| Old task name | Ownership | State at checkpoint |
|---|---|---|
| `/root/attachment_backend` | `api/**`, evidence data, focused backend tests | **Errored: usage limit.** Wrote only the initial evidence module. Lookup, API integration, resolution changes, and tests remain absent. Review fixes were acknowledged but are not present in the inspected file. |
| `/root/attachment_viewer` | `useExploreState.js`, `InfoPanel.jsx`, viewer components/tests | **Errored: usage limit.** Wrote group state, navigation revision, history/fascia handling, group display, and browser fixtures. Later changes require final independent review/testing. |
| `/root/attachment_chat` | ChatPanel, chat CSS, useChat, chatReferences, chat browser fixtures | **Completed implementation handoff**, not acceptance. Agent reported targeted lint passing. Browser not run by agent. |
| Parent orchestrator | Shared target helper, Explore wiring, README, integration, review/acceptance | Wrote integration/helper/test; performed partial independent review and sent corrections. Final acceptance has **not** occurred. |

If continuing with agents, recreate or follow up only when available. Give every agent this document and its ownership. Root owns `Explore.jsx`, `anatomyTargets.js`, `package.json`, README, and final integration. Avoid simultaneous edits to shared files. Corrections belong back with the relevant Luna implementer; root reviews and accepts afterward.

## 5. Current working tree and file-level state

The tree was clean at the beginning of this feature. These changes are uncommitted. Do not reset/rebuild from scratch.

### New files

- `api/_lib/attachmentEvidence.js`: **incomplete/unaccepted** initial evidence ledger and edge builder; see section 6.
- `src/utils/anatomyTargets.js`: root-owned shared validators. `validateFocusTarget` and `validateFocusGroup` return sanitized objects or `null`. `groupTargets(flatTargets)` returns groups sorted by size descending, region ID, then system. Handles valid part ID zero.
- `tests/anatomyTargets.test.mjs`: root's independent target validation/group bounds checks; passed once.
- `tests/browser/explore-groups.spec.js`: viewer agent's mocked browser fixtures. Includes group switching/display, rehydration, invalid groups, max12, fascia, stale away/back, and manual clearing. Not executed successfully.

### Modified frontend files

- `src/components/chat/ChatPanel.jsx`: @ picker replaces buttons; input/composition triggers, caret restoration, keyboard navigation, result pills with separate @ attach action, groups derived from related targets or cited named targets, persistent hint, transcript snapshots.
- `src/components/chat/chat.css`: picker/result styles; bounded composer/chip/picker areas, form/privacy kept visible; preserves pending dots/reduced motion. Needs actual screen inspection.
- `src/hooks/useChat.js`: signature now `useChat(context, onFocus, onFocusGroup = () => {}, navigationRevision = 0)`. Snapshots references, clears on send, consumes only validated final results (removed unchecked text-event handling), validates related rows/target labels/citation numbers, validates focus/group eligibility, suppresses stale auto-navigation by revision. Uses `useLayoutEffect` for current committed callbacks/revision.
- `src/utils/chatReferences.js`: added hardened `partLabel` and `partReference`; invalid systems return null instead of throwing.
- `src/hooks/useExploreState.js`: exports `selectedGroup`, `focusGroup`, `clearGroup`, numeric `navigationRevision`. Persists group in `location.state.chatFocusGroup`; uses guarded state keyed by `location.key`, not refs mutated during render. Later changes replace history state to prevent cleared groups resurrecting on refresh; handle fascia groups on rehydration. **Those last history/fascia edits have not received final review.**
- `src/components/explore/InfoPanel.jsx`: group heading/count and member buttons; forwards `onFocusGroup` to chat.
- `src/pages/Explore.jsx`: root wired group callbacks and navigation revision to useChat; passes group IDs into Viewer.framedParts when Learn is inactive; passes selectedGroup/onFocusGroup to InfoPanel; calls clearGroup before entering Learn.
- `README.md`: describes @ and intended attachment navigation. This is feature documentation, **not evidence of completion**.
- `tests/browser/chat-references.spec.js`: updated @ interaction/send snapshot and Escape/caret cases.
- One fixture detail to fix **before spending the remaining browser attempt**: its Femur option locator uses `/Femur.*skeletal.*Leg & Foot/`, which can match both left and right results. Make the expected side explicit or otherwise uniquely identify the intended result before `toBeVisible()`; keyboard selection expectations should match that side.
- `tests/browser/document-sources.spec.js`: fixed missing medical flag and changed stale viewer-selection-history expectation to reference-based history.

### Backend integration not yet implemented

At checkpoint there are **no modifications** to `api/chat.js`, `api/_lib/subject.js`, or `api/_lib/questionIntent.js` for this feature. They still return/use the previous single-focus behavior and do not import the new attachment table. No attachment lookup module or focused attachment test exists. `package.json` has not been updated for new checks.

## 6. Backend review blockers: exact unfinished corrections

The initial `attachmentEvidence.js` was independently read by the orchestrator. It is not ready to import into production. The agent acknowledged these issues, then hit the usage limit.

1. **Reviewed quotes are not fixed snapshots.** For all 43 fields, the code currently uses `const quote = definition.details.Attachments` and compares it to fresh `buildChunks()` text. If both source and chunks change, an old edge can silently remain valid. Store fixed reviewed quote literals and compare current source and chunks to those literals. `xiphoidQuote` is also dynamically derived and needs a fixed verified quote. Mapping proof literals already exist for some entries, but primary evidence must be fixed too.
2. **Iliacus edge contradicts its omission rationale.** It currently includes Femur even though the passage only says “toward the lesser trochanter.” Remove the edge unless approved text explicitly establishes attachment; do not infer it from direction/proximity.
3. **Explicit descriptions outside Attachments are missing.** Review/include or explicitly omit these exact current descriptions:
   - `Hyoglossus muscle`: `Thin muscle from the hyoid to the tongue that helps depress the tongue.`
   - `Sternohyoid muscle`: `Strap muscle from sternum to hyoid that lowers the hyoid after swallowing.` Hyoid is an exact target; sternum is split in this catalog, so do not guess every sternum part.
   - `Levator scapulae`: `Muscle from the upper neck to the scapula that raises the shoulder blade.`
   - `Teres major muscle`: `Muscle from the lower scapula that extends, adducts, and internally rotates the upper arm.` Do not infer a humerus endpoint from the action.
   - `Rectus posterior major capitis muscle`: `Deep muscle from axis to skull that extends and rotates the head toward the same side.`
   - `Rectus posterior minor capitis muscle`: `Deep muscle from atlas to skull that extends and stabilizes the head.` Verify canonical Atlas/Axis identity; skull is not a single bone target.
   - `Pubococcygeus muscle`: `Levator ani portion extending from pubis toward coccyx that supports pelvic organs.` Treat “toward” and unverified pubis mapping conservatively; an omission may be correct.
4. **Temporalis omission is overbroad.** Its fixed Attachments quote is `Runs from the temporal fossa to the coronoid process of the mandible.` This explicitly names mandible; the absent temporal-fossa mapping does not justify omitting the mandible endpoint.
5. **Unused import:** `documents` is imported but unused; full lint will reject it.
6. Validate every included edge's meaning, roles, model type, exact source identity, side, numbered entry handling, and source-number consolidation. Merely finding a quote substring does not prove the relationship.
7. The agent has not provided successful module-import/validation output. There may be additional assertion errors. Run a safe local import after correcting the evidence; do not assume counts or exports work.

### Useful independently inspected evidence constraints

- Scapula key-feature proof: `The glenoid cavity receives the humeral head; the spine, acromion, and coracoid provide attachments.` This maps spine/acromion/coracoid in context. It **does not map fossae**.
- Humerus proof: `The greater and lesser tubercles provide muscle attachments.` This does not map the deltoid tuberosity or scapular fossae.
- Ulna proof: `The olecranon forms the elbow tip and provides attachment for the triceps tendon.` Useful only with an explicit triceps-head endpoint passage.
- Femur proof: `The neck joins the head to the shaft; the trochanters anchor hip muscles.` Do not extend that to every other femoral landmark.
- Existing `Serratus anterior`, `Teres minor`, long-head triceps, and scapular/acromial deltoid passages offer supported scapula subsets. Rhomboid/trapezius movement statements alone do not establish attachments.
- Do not infer a direct rectus-femoris–tibia attachment from a quadriceps tendon → patella → patellar ligament chain.
- Most PDF passages inspected discuss attachment categories/sites generally. A source merely mentioning flat bones or “muscles attach to bones” does not establish any specific pair.
- Sternum and several other anatomical concepts do not have one exact catalog entry. Never expand an unspecific statement across all modeled subdivisions.

## 7. Review history and tests: what actually happened

### Passed in this feature session

- Root ran `node tests/anatomyTargets.test.mjs`: passed catalog validation, 1–12 group bounds, duplicate/cross-region invalidation, and deterministic grouping.
- Root ran targeted ESLint on shared/Explore/viewer files before the viewer's later history/fascia revisions: passed. That is not a current full-lint verdict.
- Chat agent reported targeted ESLint passing after corrections (CSS skipped by ESLint with a no-config warning). This report is not independent acceptance.

### Review issues returned to agents

- Viewer render-time ref mutation replaced with guarded location/revision state.
- Fascia group rehydration/visibility and clearing behavior requested; last agent edits need review.
- Valid part ID `0` initially rejected by truthiness check; chat code now uses null checks.
- Chat ref update moved out of render into useLayoutEffect.
- Invalid Unicode regular expression and unused destructured label fixed after root's failing lint output.
- Group navigation now requires cited/verified targets; source-less or invalid-related groups cannot navigate.
- Group controls expanded beyond first region and include single-member secondary groups.
- Persistent @ hint and bounded composer layout requested and written.
- Backend evidence blockers from section 6 remain outstanding in the inspected file.

### Not completed in this session

- No current full `npm run test:chat`, full lint, or production build was run after these changes.
- No attachment backend tests exist yet.
- No successful browser run or screenshot/visual review occurred.
- No final orchestrator acceptance. Old chat/RAG tests and build passed in earlier tasks, but those results must not be presented as validation of this feature.

## 8. Browser attempt budget and exact runner failure

**One failed attempt has been used in this feature session. One remains.** Agents did not run browser checks.

Root created an ignored temporary runner config at `tmp/chat-acceptance.config.mjs` and ran:

```powershell
node node_modules/@playwright/test/cli.js test --config tmp/chat-acceptance.config.mjs tests/browser/chat-references.spec.js tests/browser/document-sources.spec.js tests/browser/explore-groups.spec.js --max-failures=2
```

It exited immediately with:

```text
Cannot find module '.../vesalius3d/tmp/node_modules/vite/bin/vite.js'
Process from config.webServer was not able to start. Exit code: 1
```

Cause: Playwright resolves webServer's working directory relative to the temporary config directory. The config's command assumes repository-root cwd.

**The fix was announced but NOT applied and the second attempt was NOT run** before the user requested this handoff.

Before the one remaining attempt:

1. Complete code review and local checks first; do not waste the remaining attempt on known errors.
2. Set `webServer.cwd` explicitly to the repository root, e.g. `fileURLToPath(new URL('..', import.meta.url))` imported from `node:url`, or use an equivalent correct absolute root. Keep direct Node invocation, no installs.
3. Ensure all browser API calls are mocked and agent fixtures reflect the strict client target validation.
4. Use `retries: 0`, bounded server/test/global timeouts, and `--max-failures=2`.
5. If the second invocation fails/hangs, stop it and report the limitation. Do not reset the budget in the new session or switch tools to force repeated website checks.

The first invocation exited; no browser runner or dev server from that attempt is expected to remain. Do not kill unrelated user processes. Earlier sessions had a hung browser runner, which is why this runner uses direct Node and explicit bounds.

## 9. Ordered execution plan for the next session

### A. Re-establish a stable checkpoint

- Inspect git status/diff and the latest contents, especially the viewer's last edits and evidence module. This document describes the observed checkpoint, not a guarantee that another user has not edited files since.
- Read relevant repository instructions/skills. Existing skills used were Ponytail, frontend design, and UI animation. Use local instructions over invented conventions.
- Resume only the authorized feature. Keep secrets and `.env.local` contents out of outputs and documents.
- Respect the Luna usage limit; if agents remain unavailable, explain the blocker instead of silently switching models contrary to the user's requested implementation workflow.

### B. Complete backend evidence and lookup with Luna

- Give the backend implementer sections 2–3 and 6 verbatim, plus its ownership and no-self-acceptance rule.
- Fix fixed quote validation and all semantic issues before API wiring.
- Add regression checks that missing/changed source text and invalid catalog targets fail. Independently inspect every included edge; record explicit omissions.
- Implement bounded attachment intent parsing, endpoints/roles, reverse lookups, side resolution, exact user grammar, unsupported/ambiguous behavior, and deterministic cited answers.
- Integrate into `api/chat.js` after input/abuse reservation/policy checks and before Gemini calls. Avoid direct shortcuts ignoring references.
- Extend final responses with related/focusGroup; preserve existing wire fields and two-call ceiling elsewhere. State truncation in answer.
- Implement ordinary named multi-show groups with citations for every target. Respect negated show intent; no automatic motion for definitions.
- Preserve existing budgets and input caps. Do not change source texts just to make proof easier or trigger index rebuilds.

### C. Finish frontend/viewer review and corrections with Luna

- Inspect `useExploreState.js` history replacement and clearing carefully: selecting a member, resetting, or entering Learn must not resurrect a cleared group; away/back must advance navigation revision.
- Verify same-region and cross-model groups, valid fascia groups, single/model focus, camera framing, and Learn precedence.
- Inspect useChat final-result validation, related citation numbers/labels, malformed sources/targets, cancellation, and stale response behavior.
- Inspect @ placement/caret/IME/paste/touch, duplicates, five-input cap, locally blocked sends, result @ attachments, privacy positioning, pending animation, and reduced motion.
- Add focused missing tests. Current browser coverage is only basic @ send/caret plus viewer fixtures; it is not comprehensive acceptance coverage yet.
- Do not let agents run browser tests independently; root owns the remaining attempt.

### D. Independent orchestrator checks

Run meaningful local checks after implementation stabilizes:

```powershell
node tests/anatomyTargets.test.mjs
npm run test:chat
npm run lint
npm run build
git diff --check
```

Add the new backend test(s) to `test:chat` once names exist. Run relevant existing Learn/part/selection checks as justified by changed behavior. Avoid repeated broad suites after passing unless changes/failures justify them.

If using the existing 60-case retrieval evaluator, **prevent all network calls**: the normal evaluator embeds cache misses. One safe local invocation is to override global fetch to throw before importing it. A cache miss should stop evaluation, not consume API quota:

```powershell
node --input-type=module -e "globalThis.fetch=async()=>{throw new Error('Offline evaluation: network disabled')}; await import('./scripts/evaluate-rag.mjs')"
```

A cache miss is a recorded evaluation limitation. Never rebuild document embeddings for deployment/testing. Do not confuse retrieval success with semantic answer verification.

Then correct the temporary browser config and use the one remaining bounded mocked browser attempt. Capture/inspect screenshots only if that attempt succeeds. Do not make live provider calls to substitute for missing browser validation.

### E. Acceptance gate

The orchestrator must independently verify:

- Exact user scapula request from skeletal view → supported muscular group + matching result pills/citations.
- At least two other bones and two reverse muscle→bone requests from reviewed evidence (choose actual supported catalog examples; do not assume one Sternum target exists).
- Unsupported/movement-only/ambiguous relationships, absent model parts, wrong sides, unsafe mixed requests, and malformed actions do not create unsupported targets or navigation.
- Ordinary named multi-part show requests group properly; definitions do not auto-navigate.
- All included relationship claims match exact passages and valid catalog identities, including mapping proof.
- Related pills focus; @ actions attach; draft refs clear on valid send; snapshots remain.
- Keyboard/mobile/caret/cancel/duplicate/max-reference behavior and short-screen composer usability.
- Group clearing, history/refresh, fascia, Learn, stale away/back, cancellation, and refusal behavior.
- Calls: direct bounded lookups zero Gemini calls; normal RAG at most one embedding plus one generation.

For any rejection, return precise corrections and regression expectations to the responsible Luna agent and review again. If evidence or tooling blocks a required check, document it and discuss the gap. Do not mark full acceptance based solely on an implementer's report or old passing tests.

## 10. Earlier RAG context to preserve

The repository already contains the prior approved RAG redesign: eight PDF sources, a version-2 bundled index, 904 total chunks including 95 PDF excerpts, parent/child evidence expansion, educational policy checks, validated final answer delivery, and shared Upstash budgets.

Models remain `gemini-embedding-001` at 768 dimensions and `gemini-3.1-flash-lite`. Existing limits include 55-second request deadline, 2,048-byte query embedding input, 12,000-byte evidence budget, 18,000-byte serialized generation input, and 1,000 output tokens. General retrieval threshold was calibrated to 0.56; inferred named matches use 0.60. Keep these constraints intact.

Previous cached evaluation reported 40/40 development and 20/20 held-out retrieval cases. A separate earlier generated-answer review remained incomplete due repeated provider 503/timeouts: only two answers were manually checked. That historical gap was never resolved and is not validation of this new attachment feature. Do not resume live retries automatically.

Useful ignored artifacts, if still present: `tmp/attachment-feature-plan.md`, `tmp/chat-acceptance.config.mjs`, `tmp/rag-evaluation/`, and earlier RAG baseline/rollback snapshots. The durable source of continuation instructions is this Markdown file.

## 11. Suggested opening prompt for the new session

> Read `docs/ASK_VESALIUS_NAVIGATION_HANDOFF.md` completely, inspect the working tree, and resume the approved feature from that checkpoint. Use gpt-6-luna with max reasoning and fork_turns none for implementation agents; agents must not review or accept their work. You own independent review and acceptance. Preserve existing edits. Fix the documented backend evidence blockers before API integration. One browser attempt remains; stop afterward on failure, and never retry provider 503s. No commit, deployment, new sources, or embedding rebuild.
