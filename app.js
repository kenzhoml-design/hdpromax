/**
 * HD Image Upscaler & Resolution Studio Engine
 * Pemrosesan Multi-Step Lanczos/Bicubic Canvas + Unsharp Mask + Micro-Contrast
 */

const state = {
  sourceImage: null,
  fileName: "image",
  origWidth: 0,
  origHeight: 0,
  targetWidth: 0,
  targetHeight: 0,
  mode: "scale", // 'scale' | 'custom' | 'preset'
  scaleFactor: 2,
  lockRatio: true,
  sharpness: 45,
  clarity: 20,
  denoise: 15,
  splitPercent: 50,
  isDraggingSplit: false
};

// Elemen DOM
const el = {
  fileInput: document.getElementById("fileInput"),
  dropzone: document.getElementById("dropzone"),
  fileMeta: document.getElementById("fileMeta"),
  metaName: document.getElementById("metaName"),
  metaOrigRes: document.getElementById("metaOrigRes"),
  metaOrigSize: document.getElementById("metaOrigSize"),
  modeBtns: document.querySelectorAll(".mode-btn"),
  panes: {
    scale: document.getElementById("pane-scale"),
    custom: document.getElementById("pane-custom"),
    preset: document.getElementById("pane-preset")
  },
  scaleBtns: document.querySelectorAll(".chip-btn"),
  presetBtns: document.querySelectorAll(".preset-item"),
  customWidth: document.getElementById("customWidth"),
  customHeight: document.getElementById("customHeight"),
  lockRatioBtn: document.getElementById("lockRatioBtn"),
  targetResDisplay: document.getElementById("targetResDisplay"),
  sharpnessSlider: document.getElementById("sharpnessSlider"),
  sharpnessVal: document.getElementById("sharpnessVal"),
  claritySlider: document.getElementById("claritySlider"),
  clarityVal: document.getElementById("clarityVal"),
  denoiseSlider: document.getElementById("denoiseSlider"),
  denoiseVal: document.getElementById("denoiseVal"),
  processBtn: document.getElementById("processBtn"),
  exportFormat: document.getElementById("exportFormat"),
  qualityBox: document.getElementById("qualityBox"),
  exportQuality: document.getElementById("exportQuality"),
  qualityText: document.getElementById("qualityText"),
  downloadBtn: document.getElementById("downloadBtn"),
  resetViewBtn: document.getElementById("resetViewBtn"),
  emptyState: document.getElementById("emptyState"),
  compareWrapper: document.getElementById("compareWrapper"),
  beforeCanvas: document.getElementById("beforeCanvas"),
  afterCanvas: document.getElementById("afterCanvas"),
  beforeClip: document.getElementById("beforeClip"),
  splitDivider: document.getElementById("splitDivider"),
  processingOverlay: document.getElementById("processingOverlay"),
  engineStatus: document.getElementById("engineStatus")
};

// Format ukuran file
function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

// Hitung ulang resolusi target
function updateTargetResolution() {
  if (!state.sourceImage) {
    el.targetResDisplay.textContent = "0 x 0 px";
    return;
  }

  if (state.mode === "scale") {
    state.targetWidth = Math.round(state.origWidth * state.scaleFactor);
    state.targetHeight = Math.round(state.origHeight * state.scaleFactor);
  } else if (state.mode === "custom") {
    state.targetWidth = Math.max(16, Math.min(8192, parseInt(el.customWidth.value, 10) || state.origWidth));
    state.targetHeight = Math.max(16, Math.min(8192, parseInt(el.customHeight.value, 10) || state.origHeight));
  }

  el.targetResDisplay.textContent = `${state.targetWidth} x ${state.targetHeight} px`;
}

// Muat file gambar
function handleFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    alert("Mohon unggah file gambar yang valid (PNG, JPG, atau WEBP).");
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      state.sourceImage = img;
      state.fileName = file.name.replace(/\.[^/.]+$/, "");
      state.origWidth = img.naturalWidth;
      state.origHeight = img.naturalHeight;

      el.fileMeta.hidden = false;
      el.metaName.textContent = file.name;
      el.metaOrigRes.textContent = `${state.origWidth} x ${state.origHeight} px`;
      el.metaOrigSize.textContent = formatBytes(file.size);

      el.customWidth.value = state.origWidth * 2;
      el.customHeight.value = state.origHeight * 2;

      el.processBtn.disabled = false;
      el.downloadBtn.disabled = false;
      el.resetViewBtn.disabled = false;

      updateTargetResolution();
      runUpscalePipeline();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Multi-step progressive upscaling untuk menjaga ketajaman tepi
function progressiveResize(img, targetW, targetH) {
  let currentCanvas = document.createElement("canvas");
  let currentCtx = currentCanvas.getContext("2d");
  currentCanvas.width = img.naturalWidth;
  currentCanvas.height = img.naturalHeight;
  currentCtx.drawImage(img, 0, 0);

  let curW = currentCanvas.width;
  let curH = currentCanvas.height;

  // Naikkan bertahap 1.5x per langkah jika target jauh lebih besar
  while (curW * 1.5 < targetW && curH * 1.5 < targetH) {
    const nextW = Math.round(curW * 1.5);
    const nextH = Math.round(curH * 1.5);
    const stepCanvas = document.createElement("canvas");
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext("2d");
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = "high";
    stepCtx.drawImage(currentCanvas, 0, 0, nextW, nextH);

    currentCanvas = stepCanvas;
    curW = nextW;
    curH = nextH;
  }

  // Langkah akhir ke resolusi target persis
  const finalCanvas = document.createElement("canvas");
  finalCanvas.width = targetW;
  finalCanvas.height = targetH;
  const finalCtx = finalCanvas.getContext("2d");
  finalCtx.imageSmoothingEnabled = true;
  finalCtx.imageSmoothingQuality = "high";
  finalCtx.drawImage(currentCanvas, 0, 0, targetW, targetH);

  return finalCanvas;
}

// Filter Convolution Sharpening & Micro-Contrast pada piksel
function enhanceImagePixels(canvas, sharpnessPct, clarityPct, denoisePct) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  const imgData = ctx.getImageData(0, 0, w, h);
  const src = imgData.data;
  const output = ctx.createImageData(w, h);
  const dst = output.data;

  // Bobot sharpening (Unsharp kernel 3x3)
  const sharpAmount = (sharpnessPct / 100) * 1.4;
  // Bobot denoise ringan (smoothing tetangga)
  const smoothAmount = (denoisePct / 100) * 0.35;
  // Faktor micro-contrast
  const contrastFactor = 1 + (clarityPct / 100) * 0.28;

  for (let y = 0; y < h; y++) {
    const yUp = Math.max(0, y - 1);
    const yDown = Math.min(h - 1, y + 1);

    for (let x = 0; x < w; x++) {
      const xLeft = Math.max(0, x - 1);
      const xRight = Math.min(w - 1, x + 1);

      const idx = (y * w + x) * 4;
      const idxUp = (yUp * w + x) * 4;
      const idxDown = (yDown * w + x) * 4;
      const idxLeft = (y * w + xLeft) * 4;
      const idxRight = (y * w + xRight) * 4;

      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const neighborsAvg = (src[idxUp + c] + src[idxDown + c] + src[idxLeft + c] + src[idxRight + c]) * 0.25;

        // Denoise halus sebelum penajaman
        let val = center * (1 - smoothAmount) + neighborsAvg * smoothAmount;

        // Unsharp Mask (menonjolkan selisih tepi)
        const detail = val - neighborsAvg;
        val = val + detail * sharpAmount;

        // Micro-contrast di sekitar titik tengah 128
        val = (val - 128) * contrastFactor + 128;

        dst[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
      dst[idx + 3] = src[idx + 3];
    }
  }

  ctx.putImageData(output, 0, 0);
}

// Jalankan pipeline penuh
function runUpscalePipeline() {
  if (!state.sourceImage) return;

  el.processingOverlay.hidden = false;
  el.engineStatus.textContent = "Sedang Memproses HD...";

  requestAnimationFrame(() => {
    setTimeout(() => {
      updateTargetResolution();
      const w = state.targetWidth;
      const h = state.targetHeight;

      // 1. Gambar "Before" (diperbesar standar tanpa enhancement untuk perbandingan 1:1)
      el.beforeCanvas.width = w;
      el.beforeCanvas.height = h;
      const bCtx = el.beforeCanvas.getContext("2d");
      bCtx.imageSmoothingEnabled = false; // Memperlihatkan piksel asli saat dibandingkan
      bCtx.drawImage(state.sourceImage, 0, 0, w, h);

      // 2. Gambar "After" (Progressive HD + Sharpen + Clarity + Denoise)
      const upscaledCanvas = progressiveResize(state.sourceImage, w, h);
      enhanceImagePixels(upscaledCanvas, state.sharpness, state.clarity, state.denoise);

      el.afterCanvas.width = w;
      el.afterCanvas.height = h;
      const aCtx = el.afterCanvas.getContext("2d");
      aCtx.drawImage(upscaledCanvas, 0, 0);

      el.emptyState.hidden = true;
      el.compareWrapper.hidden = false;
      syncCompareDimensions();

      el.processingOverlay.hidden = true;
      el.engineStatus.textContent = `Selesai (${w} x ${h} px)`;
    }, 40);
  });
}

// Sinkronisasi ukuran tampilan canvas Before & After
function syncCompareDimensions() {
  const rect = el.afterCanvas.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    el.beforeCanvas.style.width = `${rect.width}px`;
    el.beforeCanvas.style.height = `${rect.height}px`;
  }
  updateSplitPosition(state.splitPercent);
}

function updateSplitPosition(percent) {
  const clamped = Math.max(0, Math.min(100, percent));
  state.splitPercent = clamped;
  el.beforeClip.style.width = `${clamped}%`;
  el.splitDivider.style.left = `${clamped}%`;
}

// Event Listeners: Upload & Drag-Drop
el.fileInput.addEventListener("change", (e) => {
  if (e.target.files && e.target.files[0]) {
    handleFile(e.target.files[0]);
  }
});

el.dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  el.dropzone.classList.add("dragover");
});

el.dropzone.addEventListener("dragleave", () => {
  el.dropzone.classList.remove("dragover");
});

el.dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  el.dropzone.classList.remove("dragover");
  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleFile(e.dataTransfer.files[0]);
  }
});

// Event Listeners: Mode & Preset
el.modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    el.modeBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.mode = btn.dataset.mode;

    Object.keys(el.panes).forEach((key) => {
      el.panes[key].hidden = key !== state.mode;
    });
    updateTargetResolution();
  });
});

el.scaleBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    el.scaleBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.scaleFactor = parseFloat(btn.dataset.scale);
    updateTargetResolution();
  });
});

el.presetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    el.presetBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.targetWidth = parseInt(btn.dataset.w, 10);
    state.targetHeight = parseInt(btn.dataset.h, 10);
    el.targetResDisplay.textContent = `${state.targetWidth} x ${state.targetHeight} px`;
  });
});

// Input Resolusi Kustom dengan Kunci Rasio
el.customWidth.addEventListener("input", () => {
  const w = parseInt(el.customWidth.value, 10);
  if (state.lockRatio && state.origWidth > 0 && w > 0) {
    const ratio = state.origHeight / state.origWidth;
    el.customHeight.value = Math.round(w * ratio);
  }
  updateTargetResolution();
});

el.customHeight.addEventListener("input", () => {
  const h = parseInt(el.customHeight.value, 10);
  if (state.lockRatio && state.origHeight > 0 && h > 0) {
    const ratio = state.origWidth / state.origHeight;
    el.customWidth.value = Math.round(h * ratio);
  }
  updateTargetResolution();
});

el.lockRatioBtn.addEventListener("click", () => {
  state.lockRatio = !state.lockRatio;
  el.lockRatioBtn.classList.toggle("active", state.lockRatio);
  el.lockRatioBtn.textContent = state.lockRatio ? "Kunci Rasio: ON" : "Kunci Rasio: OFF";
});

// Sliders Peningkatan Kualitas
el.sharpnessSlider.addEventListener("input", () => {
  state.sharpness = parseInt(el.sharpnessSlider.value, 10);
  el.sharpnessVal.textContent = `${state.sharpness}%`;
});

el.claritySlider.addEventListener("input", () => {
  state.clarity = parseInt(el.claritySlider.value, 10);
  el.clarityVal.textContent = `${state.clarity}%`;
});

el.denoiseSlider.addEventListener("input", () => {
  state.denoise = parseInt(el.denoiseSlider.value, 10);
  el.denoiseVal.textContent = `${state.denoise}%`;
});

el.processBtn.addEventListener("click", runUpscalePipeline);

// Ekspor & Unduh
el.exportFormat.addEventListener("change", () => {
  const isLossy = el.exportFormat.value !== "image/png";
  el.qualityBox.hidden = !isLossy;
});

el.exportQuality.addEventListener("input", () => {
  el.qualityText.textContent = `${el.exportQuality.value}%`;
});

el.downloadBtn.addEventListener("click", () => {
  if (!state.sourceImage) return;
  const mime = el.exportFormat.value;
  const quality = parseInt(el.exportQuality.value, 10) / 100;
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";

  el.afterCanvas.toBlob(
    (blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${state.fileName}-HD-${state.targetWidth}x${state.targetHeight}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    mime,
    quality
  );
});

// Interaksi Slider Split Before/After
function handlePointerMove(clientX) {
  const rect = el.compareWrapper.getBoundingClientRect();
  if (rect.width <= 0) return;
  const x = clientX - rect.left;
  const percent = (x / rect.width) * 100;
  updateSplitPosition(percent);
}

el.compareWrapper.addEventListener("mousedown", (e) => {
  state.isDraggingSplit = true;
  handlePointerMove(e.clientX);
});

window.addEventListener("mousemove", (e) => {
  if (!state.isDraggingSplit) return;
  handlePointerMove(e.clientX);
});

window.addEventListener("mouseup", () => {
  state.isDraggingSplit = false;
});

el.compareWrapper.addEventListener("touchstart", (e) => {
  state.isDraggingSplit = true;
  if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
});

window.addEventListener("touchmove", (e) => {
  if (!state.isDraggingSplit || !e.touches[0]) return;
  handlePointerMove(e.touches[0].clientX);
});

window.addEventListener("touchend", () => {
  state.isDraggingSplit = false;
});

el.resetViewBtn.addEventListener("click", () => updateSplitPosition(50));
window.addEventListener("resize", syncCompareDimensions);
