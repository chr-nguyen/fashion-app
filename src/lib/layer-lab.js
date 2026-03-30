export const CATEGORIES = [
  { value: "top", label: "Top" },
  { value: "outerwear", label: "Outerwear" },
  { value: "dress", label: "Dress" },
  { value: "bottom", label: "Bottom" },
  { value: "accessory", label: "Accessory" },
  { value: "headwear", label: "Headwear" },
  { value: "shoes", label: "Shoes" },
  { value: "fullLook", label: "Full look" },
];

export const SOURCE_MODES = [
  { value: "garment", label: "Flat lay / clean shot" },
  { value: "worn", label: "On-person outfit shot" },
];

export const CATEGORY_ZONES = {
  top: { x: 0.5, y: 0.32, width: 0.44, height: 0.24 },
  outerwear: { x: 0.5, y: 0.34, width: 0.5, height: 0.3 },
  dress: { x: 0.5, y: 0.45, width: 0.5, height: 0.54 },
  bottom: { x: 0.5, y: 0.67, width: 0.4, height: 0.32 },
  accessory: { x: 0.62, y: 0.29, width: 0.22, height: 0.18 },
  headwear: { x: 0.5, y: 0.14, width: 0.24, height: 0.14 },
  shoes: { x: 0.5, y: 0.89, width: 0.32, height: 0.12 },
  fullLook: { x: 0.5, y: 0.48, width: 0.5, height: 0.72 },
};

export const CATEGORY_ORDER = {
  shoes: 0,
  bottom: 1,
  dress: 1,
  top: 2,
  fullLook: 2,
  outerwear: 3,
  accessory: 4,
  headwear: 5,
};

export function getCategoryLabel(value) {
  return CATEGORIES.find((option) => option.value === value)?.label ?? "Layer";
}

export function getSourceLabel(value) {
  return SOURCE_MODES.find((option) => option.value === value)?.label ?? "Reference";
}

export function inferCategory(fileName) {
  const lower = fileName.toLowerCase();

  if (/coat|jacket|hoodie|blazer|cardigan|outerwear/.test(lower)) {
    return "outerwear";
  }
  if (/dress|gown|slip/.test(lower)) {
    return "dress";
  }
  if (/pant|trouser|jean|skirt|short|bottom/.test(lower)) {
    return "bottom";
  }
  if (/shoe|boot|sneaker|heel|loafer/.test(lower)) {
    return "shoes";
  }
  if (/hat|cap|beanie/.test(lower)) {
    return "headwear";
  }
  if (/bag|belt|glove|scarf|necklace|jewelry|accessory/.test(lower)) {
    return "accessory";
  }
  if (/look|outfit|full/.test(lower)) {
    return "fullLook";
  }

  return "top";
}

export function inferSourceMode(fileName) {
  return /model|look|outfit|wear|worn|person/.test(fileName.toLowerCase())
    ? "worn"
    : "garment";
}

export function getDefaultScale(category, sourceMode) {
  const map = {
    top: sourceMode === "worn" ? 1.15 : 1.02,
    outerwear: sourceMode === "worn" ? 1.18 : 1.06,
    dress: sourceMode === "worn" ? 1.08 : 0.98,
    bottom: sourceMode === "worn" ? 1.12 : 1,
    accessory: 0.72,
    headwear: 0.74,
    shoes: 0.86,
    fullLook: sourceMode === "worn" ? 1.04 : 0.98,
  };

  return map[category] ?? 1;
}

export function getDefaultOffsetY(category) {
  const map = {
    top: -6,
    outerwear: 2,
    dress: 10,
    bottom: 20,
    accessory: -22,
    headwear: -12,
    shoes: 6,
    fullLook: 0,
  };

  return map[category] ?? 0;
}

export function sortLayers(layers) {
  return [...layers].sort((left, right) => {
    const leftOrder = CATEGORY_ORDER[left.category] ?? 0;
    const rightOrder = CATEGORY_ORDER[right.category] ?? 0;
    return leftOrder - rightOrder || left.createdAt - right.createdAt;
  });
}

export function resetLayerPosition(layer) {
  return {
    ...layer,
    scale: getDefaultScale(layer.category, layer.sourceMode),
    offsetX: 0,
    offsetY: getDefaultOffsetY(layer.category),
    rotation: 0,
    opacity: 1,
    visible: true,
  };
}

export function placeNewLayer(existingLayers, layer) {
  const siblingCount = existingLayers.filter(
    (item) => item.category === layer.category
  ).length;

  if (siblingCount === 0) {
    return resetLayerPosition(layer);
  }

  const direction = siblingCount % 2 === 0 ? 1 : -1;
  const step = Math.ceil(siblingCount / 2);

  return {
    ...layer,
    scale: getDefaultScale(layer.category, layer.sourceMode),
    offsetX: direction * step * 28,
    offsetY: getDefaultOffsetY(layer.category) + step * 6,
    rotation: direction * step * 4,
    opacity: 1,
    visible: true,
  };
}

export function autoArrangeLayers(layers) {
  const grouped = new Map();

  for (const layer of layers) {
    const list = grouped.get(layer.category) ?? [];
    list.push(layer);
    grouped.set(layer.category, list);
  }

  return sortLayers(
    layers.map((layer) => {
      const categoryLayers = grouped.get(layer.category) ?? [layer];
      const index = categoryLayers.findIndex((item) => item.id === layer.id);
      const middle = (categoryLayers.length - 1) / 2;
      const spreadIndex = index - middle;

      return {
        ...layer,
        scale: getDefaultScale(layer.category, layer.sourceMode),
        offsetX: spreadIndex * 28,
        offsetY: getDefaultOffsetY(layer.category) + Math.abs(spreadIndex) * 5,
        rotation: spreadIndex * 4,
        opacity: 1,
        visible: true,
      };
    })
  );
}

export async function createLayerFromFile(file) {
  const image = await loadImageFromFile(file);
  const sourceMode = inferSourceMode(file.name);
  const category = inferCategory(file.name);
  const cutoutCanvas = buildCutoutCanvas(image, sourceMode);

  return resetLayerPosition({
    id: createId(),
    createdAt: Date.now() + Math.random(),
    name: formatName(file.name),
    image,
    sourceMode,
    category,
    cutoutCanvas,
    previewUrl: cutoutCanvas.toDataURL("image/png"),
    visible: true,
    opacity: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
  });
}

export async function refreshLayerCutout(layer) {
  const cutoutCanvas = buildCutoutCanvas(layer.image, layer.sourceMode);

  return {
    ...layer,
    cutoutCanvas,
    previewUrl: cutoutCanvas.toDataURL("image/png"),
  };
}

export async function createModelFromFile(file) {
  const image = await loadImageFromFile(file);
  const cutoutCanvas = buildCutoutCanvas(image, "model");

  return {
    id: createId(),
    name: formatName(file.name),
    image,
    cutoutCanvas,
    previewUrl: cutoutCanvas.toDataURL("image/png"),
  };
}

export async function resizeDataUrl(
  dataUrl,
  {
    maxDimension = 1400,
    mimeType = "image/jpeg",
    quality = 0.92,
  } = {}
) {
  const image = await loadImageFromSrc(dataUrl);
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const ratio = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * ratio));
  const targetHeight = Math.max(1, Math.round(height * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, targetWidth, targetHeight);

  return canvas.toDataURL(mimeType, quality);
}

export function drawPreviewScene(canvas, { baseMode, baseModel, layers }) {
  const context = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;

  drawBackdrop(context, width, height);

  if (baseMode === "model" && baseModel) {
    drawReferenceModel(context, baseModel.cutoutCanvas, width, height);
  } else {
    drawMannequin(context, width, height);
  }

  drawZones(context, width, height);

  const visibleLayers = sortLayers(layers).filter((layer) => layer.visible);
  for (const layer of visibleLayers) {
    drawLayer(context, layer, width, height);
  }
}

function buildCutoutCanvas(image, sourceMode) {
  const maxDimension = 1400;
  const ratio = Math.min(
    1,
    maxDimension / Math.max(image.naturalWidth, image.naturalHeight)
  );
  const width = Math.max(1, Math.round(image.naturalWidth * ratio));
  const height = Math.max(1, Math.round(image.naturalHeight * ratio));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, width, height);
  const imageData = context.getImageData(0, 0, width, height);
  const background = estimateBackgroundColor(imageData, width, height);
  applyForegroundMask(imageData, background, width, height, sourceMode);
  context.putImageData(imageData, 0, 0);

  const bounds = findOpaqueBounds(imageData, width, height);
  return cropCanvas(canvas, bounds, 22);
}

function estimateBackgroundColor(imageData, width, height) {
  const block = Math.max(8, Math.round(Math.min(width, height) * 0.035));
  const samples = [];
  const positions = [
    [0, 0],
    [width - block, 0],
    [0, height - block],
    [width - block, height - block],
    [Math.round(width * 0.45), 0],
    [Math.round(width * 0.45), height - block],
  ];

  for (const [startX, startY] of positions) {
    samples.push(sampleRect(imageData, width, height, startX, startY, block, block));
  }

  const total = samples.reduce(
    (accumulator, sample) => ({
      r: accumulator.r + sample.r,
      g: accumulator.g + sample.g,
      b: accumulator.b + sample.b,
    }),
    { r: 0, g: 0, b: 0 }
  );

  return {
    r: total.r / samples.length,
    g: total.g / samples.length,
    b: total.b / samples.length,
  };
}

function sampleRect(imageData, width, height, startX, startY, sampleWidth, sampleHeight) {
  const data = imageData.data;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;

  for (let y = startY; y < Math.min(height, startY + sampleHeight); y += 1) {
    for (let x = startX; x < Math.min(width, startX + sampleWidth); x += 1) {
      const index = (y * width + x) * 4;
      r += data[index];
      g += data[index + 1];
      b += data[index + 2];
      count += 1;
    }
  }

  return {
    r: r / Math.max(count, 1),
    g: g / Math.max(count, 1),
    b: b / Math.max(count, 1),
  };
}

function applyForegroundMask(imageData, background, width, height, sourceMode) {
  const data = imageData.data;
  const threshold = sourceMode === "garment" ? 72 : 58;
  const softness = sourceMode === "garment" ? 110 : 92;
  const onPerson = sourceMode === "worn" || sourceMode === "model";

  for (let y = 0; y < height; y += 1) {
    const normalizedY = height === 1 ? 0.5 : y / (height - 1);

    for (let x = 0; x < width; x += 1) {
      const normalizedX = width === 1 ? 0.5 : x / (width - 1);
      const index = (y * width + x) * 4;
      const r = data[index];
      const g = data[index + 1];
      const b = data[index + 2];
      const baseAlpha = data[index + 3];
      const distance = colorDistance(r, g, b, background);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      let alphaMask = smoothstep(threshold, threshold + softness, distance);

      if (luma > 248 && distance < threshold + 18) {
        alphaMask *= 0.08;
      }

      if (luma < 18) {
        alphaMask = Math.max(alphaMask, 0.82);
      }

      if (onPerson) {
        const focus = ellipticalFocus(normalizedX, normalizedY);
        alphaMask *= 0.34 + focus * 0.92;

        if (isLikelySkin(r, g, b)) {
          alphaMask *= 0.42;
        }
      }

      data[index + 3] = Math.round(baseAlpha * clamp(alphaMask, 0, 1));
    }
  }
}

function findOpaqueBounds(imageData, width, height) {
  const data = imageData.data;
  let left = width;
  let right = 0;
  let top = height;
  let bottom = 0;
  let found = false;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha < 24) {
        continue;
      }

      found = true;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }

  if (!found) {
    return {
      left: 0,
      top: 0,
      right: width - 1,
      bottom: height - 1,
    };
  }

  return { left, top, right, bottom };
}

function cropCanvas(sourceCanvas, bounds, padding) {
  const cropWidth = bounds.right - bounds.left + 1;
  const cropHeight = bounds.bottom - bounds.top + 1;
  const canvas = document.createElement("canvas");
  canvas.width = cropWidth + padding * 2;
  canvas.height = cropHeight + padding * 2;

  const context = canvas.getContext("2d");
  context.drawImage(
    sourceCanvas,
    bounds.left,
    bounds.top,
    cropWidth,
    cropHeight,
    padding,
    padding,
    cropWidth,
    cropHeight
  );

  return canvas;
}

function drawBackdrop(context, width, height) {
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#fffdf7");
  gradient.addColorStop(0.5, "#f1e6d8");
  gradient.addColorStop(1, "#eadcc9");

  context.clearRect(0, 0, width, height);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.save();
  context.fillStyle = "rgba(255, 255, 255, 0.5)";
  context.beginPath();
  context.ellipse(
    width * 0.26,
    height * 0.18,
    width * 0.22,
    height * 0.12,
    0.5,
    0,
    Math.PI * 2
  );
  context.fill();
  context.beginPath();
  context.ellipse(
    width * 0.74,
    height * 0.84,
    width * 0.18,
    height * 0.08,
    -0.3,
    0,
    Math.PI * 2
  );
  context.fill();

  context.strokeStyle = "rgba(94, 66, 41, 0.06)";
  context.lineWidth = 1;
  for (let y = 40; y < height; y += 36) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }
  context.restore();
}

function drawMannequin(context, width, height) {
  context.save();

  context.fillStyle = "rgba(66, 46, 22, 0.12)";
  context.beginPath();
  context.ellipse(
    width * 0.5,
    height * 0.93,
    width * 0.22,
    height * 0.04,
    0,
    0,
    Math.PI * 2
  );
  context.fill();

  context.fillStyle = "#f9efe2";
  context.strokeStyle = "rgba(122, 92, 58, 0.18)";
  context.lineWidth = 3;

  context.beginPath();
  context.arc(width * 0.5, height * 0.13, width * 0.06, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  const torso = new Path2D();
  torso.moveTo(width * 0.42, height * 0.22);
  torso.bezierCurveTo(
    width * 0.36,
    height * 0.3,
    width * 0.35,
    height * 0.41,
    width * 0.39,
    height * 0.56
  );
  torso.bezierCurveTo(
    width * 0.42,
    height * 0.69,
    width * 0.45,
    height * 0.8,
    width * 0.46,
    height * 0.89
  );
  torso.lineTo(width * 0.49, height * 0.89);
  torso.lineTo(width * 0.49, height * 0.59);
  torso.lineTo(width * 0.51, height * 0.59);
  torso.lineTo(width * 0.51, height * 0.89);
  torso.lineTo(width * 0.54, height * 0.89);
  torso.bezierCurveTo(
    width * 0.55,
    height * 0.8,
    width * 0.58,
    height * 0.69,
    width * 0.61,
    height * 0.56
  );
  torso.bezierCurveTo(
    width * 0.65,
    height * 0.41,
    width * 0.64,
    height * 0.3,
    width * 0.58,
    height * 0.22
  );
  torso.bezierCurveTo(
    width * 0.55,
    height * 0.2,
    width * 0.52,
    height * 0.19,
    width * 0.5,
    height * 0.19
  );
  torso.bezierCurveTo(
    width * 0.48,
    height * 0.19,
    width * 0.45,
    height * 0.2,
    width * 0.42,
    height * 0.22
  );
  torso.closePath();

  context.fill(torso);
  context.stroke(torso);

  context.strokeStyle = "rgba(122, 92, 58, 0.34)";
  context.lineWidth = 1.6;
  context.setLineDash([6, 8]);
  context.beginPath();
  context.moveTo(width * 0.5, height * 0.2);
  context.lineTo(width * 0.5, height * 0.88);
  context.stroke();
  context.setLineDash([]);

  context.restore();
}

function drawReferenceModel(context, modelCanvas, width, height) {
  context.save();
  context.globalAlpha = 0.95;
  context.shadowColor = "rgba(48, 31, 13, 0.18)";
  context.shadowBlur = 32;
  context.filter = "saturate(0.96) contrast(1.04)";
  drawImageContain(context, modelCanvas, {
    x: width * 0.5,
    y: height * 0.53,
    boxWidth: width * 0.64,
    boxHeight: height * 0.86,
  });
  context.filter = "none";
  context.restore();
}

function drawZones(context, width, height) {
  context.save();
  context.strokeStyle = "rgba(122, 92, 58, 0.18)";
  context.fillStyle = "rgba(255, 255, 255, 0.18)";
  context.lineWidth = 1;
  context.setLineDash([10, 10]);

  for (const zone of Object.values(CATEGORY_ZONES)) {
    const zoneWidth = zone.width * width;
    const zoneHeight = zone.height * height;
    const zoneX = zone.x * width - zoneWidth / 2;
    const zoneY = zone.y * height - zoneHeight / 2;

    context.beginPath();
    context.roundRect(zoneX, zoneY, zoneWidth, zoneHeight, 24);
    context.fill();
    context.stroke();
  }

  context.setLineDash([]);
  context.restore();
}

function drawLayer(context, layer, width, height) {
  const zone = CATEGORY_ZONES[layer.category] ?? CATEGORY_ZONES.fullLook;
  const source = layer.cutoutCanvas;
  const boxWidth = zone.width * width;
  const boxHeight = zone.height * height;
  const baseScale = Math.min(boxWidth / source.width, boxHeight / source.height);
  const drawWidth = source.width * baseScale * layer.scale;
  const drawHeight = source.height * baseScale * layer.scale;
  const centerX = zone.x * width + layer.offsetX;
  const centerY = zone.y * height + layer.offsetY;

  context.save();
  context.translate(centerX, centerY);
  context.rotate((layer.rotation * Math.PI) / 180);
  context.globalAlpha = layer.opacity;
  context.shadowColor = "rgba(55, 34, 18, 0.16)";
  context.shadowBlur = 24;
  context.drawImage(source, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  context.restore();
}

function drawImageContain(context, source, { x, y, boxWidth, boxHeight }) {
  const scale = Math.min(boxWidth / source.width, boxHeight / source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  context.drawImage(source, x - width / 2, y - height / 2, width, height);
}

function formatName(fileName) {
  const withoutExtension = fileName.replace(/\.[^.]+$/, "");

  return withoutExtension
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `layer-${Math.random().toString(36).slice(2, 10)}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0, edge1, value) {
  const x = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

function colorDistance(r, g, b, background) {
  const dr = r - background.r;
  const dg = g - background.g;
  const db = b - background.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function ellipticalFocus(normalizedX, normalizedY) {
  const dx = (normalizedX - 0.5) / 0.56;
  const dy = (normalizedY - 0.52) / 0.82;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return 1 - clamp(distance, 0, 1);
}

function isLikelySkin(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);

  return (
    r > 95 &&
    g > 40 &&
    b > 20 &&
    max - min > 15 &&
    Math.abs(r - g) > 15 &&
    r > g &&
    r > b
  );
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      loadImageFromSrc(reader.result)
        .then(resolve)
        .catch(() => reject(new Error(`Could not load ${file.name}`)));
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function loadImageFromSrc(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load image source."));
    image.src = source;
  });
}
