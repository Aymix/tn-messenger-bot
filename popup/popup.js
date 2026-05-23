const toggle = document.getElementById("toggle");
const status = document.getElementById("status");

function render(enabled) {
  toggle.checked = enabled;
  status.textContent = enabled ? "On — replying automatically" : "Off";
  status.classList.toggle("on", enabled);
}

// Load saved state when the popup opens.
chrome.storage.local.get({ enabled: false }, ({ enabled }) => render(enabled));

// Persist on change.
toggle.addEventListener("change", () => {
  const enabled = toggle.checked;
  chrome.storage.local.set({ enabled }, () => render(enabled));
});
