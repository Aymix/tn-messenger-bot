# Dev tasks

Build order. Each phase is a commit boundary and is testable on its own. Do them top to bottom — later phases depend on earlier ones. Check boxes as you go.

Risk legend: 🟢 easy · 🟡 medium · 🔴 the hard parts (budget extra time)

---

## Phase 0 — Skeleton that loads 🟢
Goal: the extension loads in Chrome and the on/off toggle persists.

- [x] Write `manifest.json` (MV3): content script on `https://www.facebook.com/messages/*`, `https://www.messenger.com/*`; `background.service_worker`; `action` popup; `permissions: ["storage","alarms"]`; `host_permissions` for Facebook, `api.anthropic.com`, `generativelanguage.googleapis.com`, and the Google Sheet host.
- [x] `src/content.js`: `console.log("[tn-bot] loaded")` + reads `enabled` from storage and logs toggle changes.
- [x] `src/background.js`: service worker stub that defaults `enabled` on install.
- [x] `popup/popup.html` + `popup.js` + `popup.css`: an on/off switch saved to `chrome.storage.local`.
- [x] Add placeholder icons (16/48/128 px) in `icons/`.
- [ ] **Test (you):** Load unpacked at `chrome://extensions`, open Messenger, see `[tn-bot] content script loaded` in the console. Toggle in the popup persists across reloads.

## Phase 1 — Detect new incoming messages 🔴
Goal: detect exactly one event per new renter message. This is the riskiest phase — nail it first.

- [ ] `src/selectors.js`: pin down and centralize every selector — message-list container, a message bubble, incoming-vs-outgoing marker, the text node, the thread/listing title.
- [ ] `src/content.js`: attach a `MutationObserver` to the message-list container.
- [ ] On mutation: find newest message; ignore if it's mine (outgoing); fire only on incoming.
- [ ] Dedupe with a content hash (text + rough timestamp) in a `Set` so re-renders don't double-fire.
- [ ] Scrape the last ~10 messages as `{role, text}` for context.
- [ ] **Test:** message yourself from a second account; confirm it detects exactly once and logs the right text + history.

## Phase 2 — Listing data + disambiguation 🟡
Goal: know which of the 3 listings a thread is about, and have its facts in hand.

- [ ] Build the Google Sheet: one row per listing. Columns: `id, title_keywords, location, price, deposit, included, availability, rules, notes`. Publish to web as CSV (`File → Share → Publish to web → CSV`).
- [ ] `src/sheet.js`: fetch the CSV, parse to objects. Cache in the service worker.
- [ ] Refresh the cache on a `chrome.alarms` timer (~10 min), not `setInterval`.
- [ ] Disambiguation: scrape the thread/listing title (from `selectors.js`), match against `title_keywords`.
- [ ] Fallback when no match: pass all 3 listings to the LLM and let the prompt pick from what the renter references.
- [ ] **Test:** log the matched listing for several real threads.

## Phase 3 — LLM reply generation 🟡
Goal: produce a correct, natural Tunisian Arabizi reply. No sending yet.

- [ ] `src/prompt.js`: Tunisian Arabizi system prompt with hard rules:
  - reply in Tunisian Arabizi (Latin script + numbers), match the renter's tone
  - **answer the exact question asked** (location → location, not price)
  - use ONLY facts from the provided listing; never invent price/availability
  - if unknown, say you'll check — don't make it up
  - short, human, like a real owner texting
- [ ] `src/providers/claude.js` and `src/providers/gemini.js`: same contract `(systemPrompt, messages) → text`.
- [ ] `src/providers/index.js`: `getReply()` picks provider from settings.
- [ ] `src/background.js`: route a detected message → get facts → build prompt → call provider → return text. Log it.
- [ ] **Test:** real messages produce correct, natural replies. Iterate the prompt here. A/B Claude vs Gemini and keep the better dialect.
- [ ] **Adversarial test:** try messages designed to bait a wrong price or a commitment; confirm the prompt refuses to invent.

## Phase 4 — Auto-send with the safety brake 🔴
Goal: the reply actually posts, safely. Second-hardest phase (the composer is a React `contenteditable`).

- [ ] `src/background.js` send gate, checked in order:
  - [ ] dedupe — never reply twice to the same incoming message
  - [ ] rate limit — max N replies/minute (start at 5), tracked in `chrome.storage`
  - [ ] randomized **5–30s delay** before releasing the reply
  - [ ] kill switch — re-check the on/off toggle at send time
- [ ] `src/content.js` send routine: focus the composer, insert text via `InputEvent`/`beforeinput` so React registers it (setting `.textContent` won't work), dispatch Enter.
- [ ] Verify the message actually posted; if not, log and back off.
- [ ] Persist dedupe set + rate-limit window to `chrome.storage` (the MV3 service worker sleeps — don't keep critical state only in memory).
- [ ] **Test:** end to end on a throwaway thread. Confirm: one reply, after a delay, correct content, no doubles.

## Phase 5 — Popup polish + observability 🟢
Goal: control and see what it did while you were away.

- [ ] Popup: on/off, provider dropdown, API key fields, "handled today" counter, last-10-actions log, "refresh sheet" button.
- [ ] Store a rolling action log in `chrome.storage.local`.
- [ ] **Test:** switch provider mid-session → next reply uses it. Kill switch stops sends immediately.

---

## Cross-cutting (keep in mind every phase)
- [ ] MV3 service worker sleeps → persist state to `chrome.storage`, use `chrome.alarms` not timers.
- [ ] Keep ALL Messenger selectors in `selectors.js` — when Facebook changes the DOM, it's a one-file fix.
- [ ] Never commit API keys. Use `chrome.storage.local`; `secrets.json` is gitignored.
- [ ] Fully autonomous auto-send: the system prompt's "never invent, never commit" rules are the only guardrail — keep testing them.

## Known risks (from the brainstorm)
- DOM brittleness — selectors will break on Facebook UI updates; ongoing maintenance.
- Policy — automating a session violates Meta's terms regardless of how human it looks.
- A wrong reply about price/visit goes out with no review; mitigate via the prompt + brakes.

## Rough effort
~1.5–2 days for a working v1. Phases 1 and 4 are where the time goes.
