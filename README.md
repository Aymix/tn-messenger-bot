# tn-messenger-bot

A Chrome extension that auto-replies, in Tunisian Arabizi, to renters messaging me on Facebook Marketplace / Messenger about my 3 colocation listings.

It runs inside my own logged-in tab. So every action comes from my real session, IP, and browser — to Facebook it looks like a human typing, not a bot. A `MutationObserver` watches the Messenger DOM for new incoming messages, pulls the conversation, asks an LLM (Claude or Gemini) for a reply using my Tunisian prompt + my listing facts, then types and sends it after a short human-like delay.

## How it's wired

```
Messenger tab (me, logged in)
   content.js   — watches DOM, scrapes messages, types + sends the reply
        ↕  chrome.runtime messages
   background.js — rate limit + dedupe, fetch Google Sheet, call the LLM
   popup        — on/off, provider toggle, API keys, status + log
```

- **content.js** is the only piece that touches the page.
- **background.js** (service worker) does all network calls, so API keys never live in the page.
- Property facts live in a **Google Sheet** (published as CSV), one row per listing, fetched live.
- LLM provider is **switchable** (Claude / Gemini) behind one `getReply()`.

## Status

Not built yet. Follow [`TASKS.md`](./TASKS.md) — phased, each phase testable on its own.

## Docs

- [`docs/BRAINSTORM.md`](./docs/BRAINSTORM.md) — scoped requirements and decisions
- [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md) — architecture and build order

## Run it (once Phase 0 exists)

1. `chrome://extensions` → enable Developer mode → **Load unpacked** → pick this folder.
2. Open Messenger, open the popup, paste your API key(s), flip it on.

## Heads-up

- This automates a Facebook session, which is against Meta's terms regardless of how human it looks. Personal use, my own listings, my own risk.
- API keys are stored in `chrome.storage.local` and are visible to anyone with this unpacked folder. Don't publish with keys in it. `secrets.json` is gitignored.
