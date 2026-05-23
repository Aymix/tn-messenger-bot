# Implementation plan — Tunisian Arabizi Messenger auto-reply extension

**Date**: 2026-05-23
Based on `brainstorm-tn-messenger-extension-2026-05-23.md`.

## Architecture in one picture

```
Messenger tab (you, logged in)
        |
        |  content.js  — runs IN the page
        |    • MutationObserver watches the message list
        |    • detects a NEW incoming message
        |    • scrapes last ~10 messages + the listing title
        |    • types + sends the reply into the composer
        |
        |  chrome.runtime.sendMessage  ▼   ▲  reply text
        |
   background.js (service worker) — no DOM, does network
        • rate-limit + dedupe gate
        • fetch property facts (Google Sheet, cached)
        • build prompt, call provider (Claude OR Gemini)
        • return reply text to content.js
        |
   popup — on/off, provider toggle, API keys, status, log
```

**Why this split:** the content script is the only thing that can touch the DOM; the service worker is the only place `fetch` to Anthropic/Google works without CORS pain (host permissions). Keys never live in the page.

## File layout

```
tn-messenger-bot/
  manifest.json
  src/
    content.js            # MutationObserver, scrape, type+send
    background.js         # message router, rate limit, orchestration
    sheet.js              # fetch + parse Google Sheet (published CSV)
    prompt.js             # Tunisian Arabizi system prompt + assembly
    providers/
      claude.js           # Anthropic API call
      gemini.js           # Google AI Studio call
      index.js            # getReply() picks provider from settings
    selectors.js          # ALL DOM selectors in one place (brittle layer)
  popup/
    popup.html
    popup.js
    popup.css
  icons/ (16/48/128 png)
```

Keeping every Messenger selector in `selectors.js` means the inevitable DOM breakage is a one-file fix.

## Build order (phased — each phase is testable on its own)

### Phase 0 — Skeleton that loads (30 min)
- `manifest.json` (MV3): `content_scripts` matched on `https://www.facebook.com/messages/*` and `https://www.messenger.com/*`; `background.service_worker`; `action` popup; `permissions: ["storage","alarms"]`; `host_permissions` for Facebook + `api.anthropic.com` + `generativelanguage.googleapis.com` + the Sheet host.
- Empty `content.js` that just `console.log`s "loaded".
- Popup with an on/off toggle saved to `chrome.storage.local`.
- **Test:** load unpacked at `chrome://extensions`, open Messenger, see the log.

### Phase 1 — Detect new incoming messages (the core, half a day)
- In `selectors.js`, pin down: the message-list container, an individual message bubble, how to tell *incoming* (renter) from *outgoing* (me), and the message text node.
- `content.js`: attach a `MutationObserver` to the message-list container. On mutation, find the newest message. If it's incoming and we haven't seen it, fire.
- Dedupe by a content hash (text + rough timestamp) held in a `Set`, so re-renders don't double-trigger.
- For now just `console.log` the detected text + scraped last ~10 messages.
- **Test:** message yourself from another account, watch it detect exactly once.

> This phase carries the most risk (DOM selectors). Nail it before anything else.

### Phase 2 — Listing disambiguation + property data (half a day)
- `sheet.js`: read the Google Sheet as a **published CSV** (`File → Share → Publish to web → CSV`). One row per listing. Columns e.g. `id, title_keywords, location, price, deposit, included, availability, rules, notes`. Parse to objects. Cache in the service worker, refresh on an `alarms` timer (e.g. every 10 min).
- Disambiguation: scrape the thread header / listing title from the DOM; match against `title_keywords`. Fallback if no match: pass *all 3* listings to the LLM and let the prompt pick based on what the renter references.
- **Test:** log the matched listing for a few real threads.

### Phase 3 — LLM reply generation (half a day)
- `prompt.js`: a strong Tunisian Arabizi system prompt. Hard rules baked in:
  - answer in Tunisian Arabizi (Latin script + numbers), match the renter's tone
  - **answer the question actually asked** (location → location, not price)
  - use ONLY facts from the provided listing; never invent price/availability
  - if you don't know, say you'll check — don't make it up
  - keep it short and human, like a real owner texting
- `providers/claude.js` and `providers/gemini.js`: same input contract `(systemPrompt, messages) → text`. `index.js` picks based on `settings.provider`.
- `background.js` wires it: on a detected message → get facts → build prompt → call provider → return text. Still no sending; log the reply.
- **Test:** real messages produce correct, natural replies in the console. Iterate the prompt here. A/B Claude vs Gemini.

### Phase 4 — Auto-send with the safety brake (half a day)
- `background.js` gate before allowing a send:
  - dedupe: never reply twice to the same incoming message
  - rate limit: max N replies/minute (e.g. 5), tracked in storage
  - randomized **5–30s delay** before the reply is released
  - global kill switch (popup toggle) checked at send time
- `content.js` send routine: focus the composer (`contenteditable`), insert the text the way Messenger expects (`execCommand`/InputEvent so React registers it), then dispatch Enter. Verify the message actually posted; if not, log and back off.
- **Test:** end to end on a throwaway thread. Confirm: one reply, after a delay, correct content, no doubles.

### Phase 5 — Popup polish + observability (2–3 hrs)
- Popup: on/off, provider dropdown (Claude/Gemini), API key fields, "messages handled today" counter, last 10 actions log, manual "refresh sheet" button.
- Store a rolling action log in `chrome.storage.local` so you can see what it sent while you were away.
- **Test:** flip provider mid-session, confirm next reply uses it; kill switch stops sends immediately.

## Key technical decisions / gotchas

- **Manifest V3 service worker sleeps.** Don't hold critical state only in memory — persist the dedupe set, rate-limit window, and sheet cache to `chrome.storage`. Use `chrome.alarms` for the periodic sheet refresh, not `setInterval`.
- **Typing into Messenger's composer is the fiddly part.** It's a React `contenteditable`. Setting `.textContent` won't register — you must dispatch proper `InputEvent`/`beforeinput` so React's state updates, then send Enter. Budget trial-and-error here.
- **API keys in the extension** are visible to anyone with the unpacked folder. Fine for personal/local use. Never publish this with keys in it.
- **Provider abstraction** keeps `getReply()` identical for both; only the request/response shaping differs per file.
- **Selectors will break** when Facebook ships UI changes. `selectors.js` + clear console errors make recovery a 10-minute job, not a rewrite.

## Risks to keep in mind (from brainstorm)
- Fully autonomous auto-send means a wrong reply about price/commitment goes out with no review. The prompt's "never invent facts, never commit" rules are the main guardrail — test them adversarially.
- This violates Meta's automation terms regardless of how human it looks. Account-action risk is real.
- "Cover everything" is best-effort; v1 should nail the recurring questions and degrade gracefully on the rest.

## Rough effort
~1.5–2 days for a working v1, matching the brief. Phase 1 (DOM detection) and Phase 4 (composer send) are where the time actually goes.

## Suggested first commit boundary
Phases 0–1 as commit one (it loads + detects), then a commit per phase. Keep `selectors.js` changes in their own small commits so DOM-fix history is easy to read.
```
