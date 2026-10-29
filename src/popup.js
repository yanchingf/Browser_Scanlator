
const enabledCheckbox = document.getElementById("enabled");
const targetLangSelect = document.getElementById("targetLang");

function loadSettings() {
  chrome.storage.local.get(["enabled", "targetLang"], (result) => {
    if (result.enabled !== undefined) {
      enabledCheckbox.checked = result.enabled;
    }
    if (result.targetLang) {
      targetLangSelect.value = result.targetLang;
    }
  });
}

function saveSettings() {
  chrome.storage.local.set({
    enabled: enabledCheckbox.checked,
    targetLang: targetLangSelect.value,
  });
}

enabledCheckbox.addEventListener("change", saveSettings);
targetLangSelect.addEventListener("change", saveSettings);

loadSettings();
