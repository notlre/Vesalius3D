# Ask Vesalius implementation status

Updated November 24, 2026.

## Status

The attachment-navigation feature and independent-question/retry changes are implemented in the workspace. Offline chat checks, lint, and production build pass. The browser suite did not start because Playwright timed out during plugin setup; live Gemini checks were not run because the project quota was not verified.

No commit or deployment was made. The old navigation handoff document was removed; this file keeps the current implementation and verification state.

## Current behavior

- Every request uses only the latest user question and its explicit `@` references. Earlier turns stay in the local transcript but are removed from legacy API payloads before routing.
- Current viewer selection is a picker suggestion only. The API validates old context fields for compatibility but ignores them for subject resolution and retrieval scope. Unattached “this”, “it”, or similar wording asks the user to name or attach anatomy.
- Typing `@` opens one searchable list across models, regions, and parts. Current part, region, and model lead when present. Nothing attaches until selected.
- References clear on valid send and remain on the sent transcript item. Errors do not restore them. The privacy notice sits directly above the question form.
- Educational and medical policy is evaluated on the current question alone. The helper refuses personal assessment and medical recommendations.
- A normal RAG request uses one embedding and one generation. Only an upstream generation HTTP 503 before stream start gets one retry. The retry reuses the same evidence and payload, reserves quota again, waits for bounded jitter or a fitting `Retry-After`, and stops after a second 503.
- Retry status appears while waiting. Quota errors, network errors, timeouts, cancellation, invalid output, and stream interruptions do not retry.
- Logs include request IDs, stage, model, method, attempt, input bytes, upstream/public status, safe error category, response-header timing, and full generation timing. Questions, evidence passages, API keys, and raw error bodies are not logged.
- Approved attachment answers still come from the reviewed local evidence ledger. It contains 85 reviewed statements and 95 side-specific supported edges. These results are examples, not a complete anatomy list.

## Main implementation files

- `api/_lib/gemini.js`, `api/_lib/providerBudget.js`: provider error categories, safe diagnostics, quota reservations, and the one-retry helper.
- `api/chat.js`, `api/_lib/validate.js`, `api/_lib/policy.js`, `api/_lib/questionIntent.js`, `api/_lib/subject.js`, `api/_lib/prompt.js`: independent routing, explicit scope, request validation, policy, and generation behavior.
- `src/hooks/useChat.js`, `src/components/chat/ChatPanel.jsx`, `src/components/chat/chat.css`, `src/utils/chatReferences.js`, `src/pages/Explore.jsx`: unified `@` picker, request snapshots, pending status, and viewer-suggestion wiring.
- `tests/providerReliability.test.mjs`, `tests/chat.test.mjs`, `tests/attachmentLookup.test.mjs`, `tests/chatSubject.test.mjs`, `tests/questionIntent.test.mjs`, `tests/browser/chat-references.spec.js`: mocked provider, policy, routing, and UI coverage.
- `docs/ASK_VESALIUS_NAVIGATION_HANDOFF.md`: removed after its remaining useful state was consolidated here.

## Verification

- `npm run test:chat` passed. Provider tests mock Gemini and Redis, including 503-to-success, two 503s, separate retry reservations, quota exhaustion, cancellation, malformed output, and non-retryable errors.
- `npm run lint` passed.
- `npm run build` passed. Vite retains the existing warning that the Viewer bundle exceeds 500 kB.
- `node --check tests/browser/chat-references.spec.js` and `git diff --check` passed.
- One bounded Playwright invocation targeted `tests/browser/chat-references.spec.js`. Vite started, but Playwright reported setup and teardown timeouts at 90 seconds before any test ran. No second browser attempt was made because no concrete runner fix was available.
- No live Gemini request was sent. The actual AI Studio quotas remain unverified, so the implementation’s recovery behavior is verified only with mocked provider responses. No live 503 occurred.

## Remaining limits

- Browser interactions and mobile layout remain unverified until the Playwright plugin setup/teardown hang has a concrete fix.
- Retry can recover from a transient 503 but cannot guarantee Google service availability. A second 503 returns a temporary-service message.
- Confirm the project’s current free-tier quotas in AI Studio before any live provider verification. Keep live checks within the shared Upstash budget and the one-retry ceiling.
- Citation checks validate structure and policy flags; they do not prove semantic support. Continue manual evidence review for generated answers.
