
const BACKEND_URL = "http://localhost:8000/translate";


function imageToBase64(img) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL("image/png").split(",")[1];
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
  try {
    const base64 = imageToBase64(img);
    const res = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_base64: base64, lang_og: "ko", lang_t: "en" }),
    });
    const data = await res.json();
    data.boxes.forEach((box) => drawOverlay(img, box));
  } catch (err) {
    console.error("SleepyScanlator: translation failed", err);
  }
}

document.querySelectorAll("img").forEach((img) => {
  if (img.complete) {
    translateImage(img);
  } else {
    img.addEventListener("load", () => translateImage(img));
  }
});