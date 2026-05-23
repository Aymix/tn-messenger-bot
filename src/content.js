// Content script — runs inside the Messenger tab.
// Phase 0: just prove it loads. Phase 1 adds the MutationObserver.

console.log("[tn-bot] content script loaded on", location.href);

// Read the on/off state so we can confirm storage wiring works end to end.
chrome.storage.local.get({ enabled: false }, ({ enabled }) => {
  console.log("[tn-bot] enabled =", enabled);
});

// React live when the popup toggles the switch.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enabled) {
    console.log("[tn-bot] enabled changed →", changes.enabled.newValue);
  }
});
