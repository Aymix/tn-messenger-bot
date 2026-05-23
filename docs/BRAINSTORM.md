# Tunisian Arabizi Messenger auto-reply — Chrome extension

**Date**: 2026-05-23

## The idea
A Chrome extension that runs inside my own logged-in Facebook tab and auto-replies, in Tunisian Arabizi, to renters messaging me about my 3 colocation listings on Marketplace/Messenger. A MutationObserver watches the Messenger DOM for new incoming messages, pulls the conversation context, sends it to an LLM with a Tunisian system prompt plus a property lookup, then types and sends the reply. Same brain as a webhook bot, packaged as `manifest.json` instead of a server — so to Facebook it always looks like a logged-in human, not a bot.

## Problem and user
**User:** me, solo, running 3 colocation listings. Renters DM me on Marketplace asking the same questions (price, location, what's included, availability...) at all hours. Answering each one by hand is slow and I miss messages. Existing off-the-shelf extensions (FB Auto Reply AI, Nerdy Panda) don't speak Tunisian Arabizi well — that's the gap. I want my own brain and my own dialect.

## Main use case
1. A renter sends a message in a Messenger thread tied to one of my 3 listings.
2. The extension detects the new incoming message via MutationObserver.
3. It reads the recent conversation history from the DOM and figures out which listing the thread is about.
4. It pulls that listing's facts from my Google Sheet.
5. It calls the LLM (Claude or Gemini) with my Tunisian Arabizi system prompt + conversation + property facts.
6. After a randomized 5–30s delay, it types the reply into the input box and sends it.
7. Replies to every kind of message, as genuinely as a human would.

## v1 scope
- **In:**
  - MutationObserver on the Messenger DOM, detect new incoming messages
  - Read conversation context from the DOM
  - Identify which of the 3 listings a thread belongs to
  - Live property facts from a Google Sheet (one row per listing)
  - Switchable LLM provider: Claude or Gemini, same prompt
  - Tunisian Arabizi system prompt
  - Auto-send with randomized 5–30s human-like delay
  - Safety brake: reply once per incoming message, rate limit per minute, never double-reply
  - Popup with on/off kill switch, provider toggle, API keys, status
- **Out:**
  - No handoff / human-in-the-loop (fully autonomous by choice)
  - No multi-account handling (just my own session)
  - No image/photo sending, no voice notes
  - No CRM, no analytics dashboard
  - No headless / server deployment (that's the Playwright stage later)
  - Not published to Chrome Web Store — loaded unpacked, personal use

## Technical shape
- **Platform:** Chrome extension, Manifest V3, content script + service worker + popup
- **Stack:** vanilla JS (no framework needed at ~300–500 lines), `fetch` to LLM APIs and to the Google Sheet
- **Data:** Google Sheet, read live (published CSV URL or Sheets API). Cached in memory, refreshed periodically
- **LLM:** provider abstraction layer; Claude (Anthropic API) and Gemini (Google AI Studio) both behind one `getReply()` call
- **Storage:** API keys + settings in `chrome.storage.local`

## Constraints
- **Timeline:** small build, 1–2 days per the brief
- **Budget:** near-zero — self-run, only LLM token cost (a few $/month at 3-listing volume); Gemini free tier as fallback
- **Team:** solo

## Success signal
A real renter messages about a listing and gets a correct, natural Tunisian Arabizi reply — relevant to what they asked (asked about location → got location, not price) — sent automatically within a minute, without me touching the keyboard.

## Open questions / risks
- **Listing disambiguation:** how reliably can the extension tell which of the 3 houses a thread is about? Marketplace threads usually carry the listing title/context in the DOM — needs verification, may need a fallback (ask the renter, or map thread ID → listing).
- **DOM brittleness:** Messenger's DOM is obfuscated and changes often. Selectors will break and need maintenance. Biggest ongoing cost.
- **Fully autonomous + auto-send is the riskiest combo:** a wrong reply about price or a commitment goes out instantly with no review. Mitigations: tight system prompt that refuses to invent facts or commit to anything not in the sheet, and the rate/delay brakes. Worth revisiting whether high-stakes messages (price negotiation, visit scheduling, phone number) should still escalate.
- **Policy risk:** automation still violates Meta's terms regardless of how human it looks. Account-action risk is real even if bot-detection risk is low.
- **"Cover everything" is unbounded:** v1 should cover the top recurring questions well; truly open-ended chit-chat is best-effort via the LLM.
- **Dialect quality:** the whole value depends on the system prompt sounding genuinely Tunisian. Needs iteration on real messages — the reason for the switchable Claude/Gemini layer.
