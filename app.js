const toast = document.getElementById("toast");
let toastTimer;
function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

const workspace = document.getElementById("imageWorkspace");
document.querySelectorAll(".module").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.module === "Görüntü iyileştirme") {
      workspace.hidden = false;
      workspace.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      notify(`${button.dataset.module}: bu modül henüz geliştirilmedi.`);
    }
  });
});
document.getElementById("closeWorkspace").addEventListener("click", () => {
  workspace.hidden = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

const input = document.getElementById("imageInput");
const canvas = document.getElementById("imageCanvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const emptyPreview = document.getElementById("emptyPreview");
const saveButton = document.getElementById("saveImage");
const controls = {
  brightness: document.getElementById("brightness"),
  contrast: document.getElementById("contrast"),
  sharpness: document.getElementById("sharpness"),
  zoom: document.getElementById("zoom")
};
let originalImage = null;
let originalName = "gorsel";
let renderToken = 0;

function updateLabels() {
  document.getElementById("brightnessValue").textContent = controls.brightness.value + "%";
  document.getElementById("contrastValue").textContent = controls.contrast.value + "%";
  document.getElementById("sharpnessValue").textContent = controls.sharpness.value;
  document.getElementById("zoomValue").textContent = controls.zoom.value + "×";
}

input.addEventListener("change", () => {
  const file = input.files && input.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    notify("Lütfen geçerli bir görüntü dosyası seç.");
    return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (originalImage && originalImage.src.startsWith("blob:")) URL.revokeObjectURL(originalImage.src);
    originalImage = img;
    originalName = (file.name || "gorsel").replace(/\.[^.]+$/, "");
    document.getElementById("fileName").textContent = file.name;
    emptyPreview.hidden = true;
    saveButton.disabled = false;
    render();
  };
  img.onerror = () => { URL.revokeObjectURL(url); notify("Görüntü açılamadı."); };
  img.src = url;
});

function sharpenPixels(imageData, amount) {
  if (amount <= 0) return imageData;
  const { data, width, height } = imageData;
  const src = new Uint8ClampedArray(data);
  const k = amount / 100;
  const center = 1 + 4 * k;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        data[i+c] = center * src[i+c] -
          k * (src[i-4+c] + src[i+4+c] + src[i-width*4+c] + src[i+width*4+c]);
      }
    }
  }
  return imageData;
}

function render() {
  if (!originalImage) return;
  const token = ++renderToken;
  const scale = Number(controls.zoom.value);
  const w = originalImage.naturalWidth, h = originalImage.naturalHeight;
  const outW = Math.round(w * scale), outH = Math.round(h * scale);
  const maxPixels = 24000000;
  if (outW * outH > maxPixels) {
    notify("Bu büyütme cihaz belleği için fazla büyük. Daha düşük büyütme seç.");
    controls.zoom.value = "1";
    updateLabels();
    return;
  }
  canvas.width = outW; canvas.height = outH;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.filter = `brightness(${controls.brightness.value}%) contrast(${controls.contrast.value}%)`;
  ctx.drawImage(originalImage, 0, 0, outW, outH);
  ctx.filter = "none";
  const sharp = Number(controls.sharpness.value);
  if (sharp > 0 && outW * outH <= 5000000) {
    const pixels = ctx.getImageData(0, 0, outW, outH);
    ctx.putImageData(sharpenPixels(pixels, sharp), 0, 0);
  } else if (sharp > 0) {
    notify("Bu boyutta keskinlik ayarı atlandı; cihaz performansı korundu.");
  }
  updateLabels();
}
Object.values(controls).forEach(el => el.addEventListener("input", render));

document.getElementById("resetImage").addEventListener("click", () => {
  controls.brightness.value = "100";
  controls.contrast.value = "100";
  controls.sharpness.value = "0";
  controls.zoom.value = "1";
  render();
});

saveButton.addEventListener("click", () => {
  if (!originalImage) return;
  canvas.toBlob(blob => {
    if (!blob) { notify("Görüntü kaydedilemedi."); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${originalName}_ALI_SPECTRA.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, "image/png");
});

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
