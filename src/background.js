// Service worker — does network work later (Sheet fetch, LLM calls, rate limiting).
// Phase 0: just prove it starts. Phases 2-4 fill this in.

console.log("[tn-bot] service worker started");

// Default the on/off state to off on first install.
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get({ enabled: false }, ({ enabled }) => {
    chrome.storage.local.set({ enabled });
    console.log("[tn-bot] installed, enabled =", enabled);
  });
});
