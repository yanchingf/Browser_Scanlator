
const BACKEND_URL = "http://localhost:8000/translate";

let settings = {
  enabled: true,
  targetLang: "en"
};

function loadSettings() {
  chrome.storage.local.get(["enabled", "targetLang"], (result) => {
    if (result.enabled !== undefined) {
      settings.enabled = result.enabled;
    }
    if (result.targetLang) {
      settings.targetLang = result.targetLang;
    }
  });
}

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === "local") {
    if (changes.enabled) {
      settings.enabled = changes.enabled.newValue;
    }
    if (changes.targetLang) {
      settings.targetLang = changes.targetLang.newValue;
    }
  }
});

loadSettings();

function imageToBase64(img) {
  // blob:/data: URLs are same-origin and can be read directly in the page
  const url = img.currentSrc || img.src;
  if (url.startsWith("data:")) {
    return Promise.resolve(url.split(",")[1]);
  }
  if (url.startsWith("blob:")) {
    return fetch(url)
      .then((res) => res.arrayBuffer())
      .then((buf) => {
        const bytes = new Uint8Array(buf);
        let binary = "";
        for (let i = 0; i < bytes.length; i += 0x8000) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        return btoa(binary);
      });
  }
  // http(s) images: fetch in the background worker to bypass CORS tainting
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: "fetchImage", url }, (res) => {
      if (chrome.runtime.lastError || !res || res.error) {
        reject(new Error(chrome.runtime.lastError?.message || res?.error || "fetch failed"));
      } else {
        resolve(res.data);
      }
    });
  });
}

function drawOverlay(img, box) {
  const scaleX = img.clientWidth / img.naturalWidth;
  const scaleY = img.clientHeight / img.naturalHeight;

  const div = document.createElement("div");
  div.className = "text-overlay-box";
  div.textContent = box.text_t;

  div.style.left = `${img.offsetLeft + box.x_min * scaleX}px`;
  div.style.top = `${img.offsetTop + box.y_min * scaleY}px`;
  div.style.width = `${(box.x_max - box.x_min) * scaleX}px`;
  div.style.height = `${(box.y_max - box.y_min) * scaleY}px`;

  img.parentElement.style.position = "relative"; 
  img.parentElement.appendChild(div);
}

async function translateImage(img) {
  if (!settings.enabled) {
    return;
  }

  try {
    const base64 = await imageToBase64(img);
    // Route through the background worker: page-context fetches to
    // http://localhost are blocked as mixed content / private network access
    const data = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        {
          type: "translateImage",
          url: BACKEND_URL,
          payload: { image_base64: base64, lang_og: "ko", lang_t: settings.targetLang },
        },
        (res) => {
          if (chrome.runtime.lastError || !res || res.error) {
            reject(new Error(chrome.runtime.lastError?.message || res?.error || "translate failed"));
          } else {
            resolve(res.data);
          }
        }
      );
    });
    data.boxes.forEach((box) => drawOverlay(img, box));
  } catch (err) {
    console.error("SheepScans: translation failed", err?.name || "Error", err?.message || err);
  }
}

document.querySelectorAll("img").forEach((img) => {
  if (img.complete) {
    translateImage(img);
  } else {
    img.addEventListener("load", () => translateImage(img));
  }
});