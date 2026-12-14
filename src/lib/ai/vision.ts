import type { Metadata, Sharp } from "sharp";
import { ALLOWED_IMAGE_MIME, MAX_IMAGE_BYTES } from "@/lib/validation";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Computer-vision image checks (server-side, real pixel processing via libvips/sharp)
 *
 * What this module genuinely does:
 *   1. Validates the file is a decodable JPG / JPEG / PNG / WEBP and is within limits.
 *   2. Re-encodes the image (strips EXIF/GPS metadata) and builds a thumbnail.
 *   3. Measures mean brightness, Laplacian-variance sharpness, Hasler–Süsstrunk
 *      colorfulness, saturation and the dominant colour palette.
 *   4. Runs a transparent nearest-centroid classifier over colour/texture features
 *      to suggest a *food category*, with calibrated confidence and an "unclear" class.
 *   5. Flags technically unusable or suspicious photos for manual inspection.
 *
 * What this module deliberately does NOT do (and never claims):
 *   ✗ judge freshness, spoilage, contamination, hygiene or food safety;
 *   ✗ detect ingredients precisely or estimate nutrition;
 *   ✗ replace a validated trained CNN / laboratory test. The category guess is a
 *     colour/texture heuristic, not a deep-learning food recogniser.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const VISION_MODEL_VERSION = "cv-color-texture-v1.0";

export const IMAGE_DISCLAIMER =
  "Automated image checks evaluate technical quality (lighting, focus, resolution) and a colour/texture-based category guess. They cannot verify freshness, contamination or food safety — flagged photos always need a human inspection.";

export const FOOD_CATEGORIES = {
  rice_or_curry: "Rice / curry plate",
  roti_or_bread: "Roti / bread",
  dal_or_soup: "Dal / soup / liquid dish",
  vegetable_curry: "Vegetable dish",
  fried_snack: "Fried snack",
  salad_or_fruit: "Salad / fruit",
  dessert: "Sweet / dessert",
  beverage: "Beverage",
  unclear: "Unclear — manual check",
} as const;

export type FoodCategory = keyof typeof FOOD_CATEGORIES;

export const FLAG_LABELS: Record<string, string> = {
  too_dark: "Too dark to inspect",
  too_bright: "Over-exposed",
  blurry: "Blurry / low focus",
  low_resolution: "Low resolution",
  low_colour_variation: "Low colour variation (may not be food)",
  low_category_confidence: "Uncertain food category",
  possibly_not_food: "Possibly not a food photograph",
};

export class ImageValidationError extends Error {}

export type VisionAnalysis = {
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
  brightness: number;
  sharpness: number;
  colorfulness: number;
  saturation: number;
  dominantColors: string[];
  detectedCategory: FoodCategory;
  categoryConfidence: number;
  categoryScores: Record<string, number>;
  qualityScore: number;
  flags: string[];
  flagged: boolean;
  storedImageBase64: string;
  thumbnailBase64: string;
  modelVersion: string;
  summary: string;
};

type CategoryFeature = {
  hueCos: number;
  hueSin: number;
  saturation: number;
  value: number;
  colorfulness: number;
  edgeDensity: number;
};

const PROTOTYPES: Record<Exclude<FoodCategory, "unclear">, CategoryFeature> = {
  rice_or_curry: { hueCos: 0.82, hueSin: 0.57, saturation: 0.38, value: 0.68, colorfulness: 0.22, edgeDensity: 0.1 },
  roti_or_bread: { hueCos: 0.88, hueSin: 0.47, saturation: 0.26, value: 0.66, colorfulness: 0.14, edgeDensity: 0.12 },
  dal_or_soup: { hueCos: 0.76, hueSin: 0.65, saturation: 0.55, value: 0.55, colorfulness: 0.3, edgeDensity: 0.05 },
  vegetable_curry: { hueCos: 0.15, hueSin: 0.99, saturation: 0.48, value: 0.42, colorfulness: 0.3, edgeDensity: 0.13 },
  fried_snack: { hueCos: 0.9, hueSin: 0.44, saturation: 0.6, value: 0.58, colorfulness: 0.32, edgeDensity: 0.22 },
  salad_or_fruit: { hueCos: 0.1, hueSin: 0.99, saturation: 0.52, value: 0.62, colorfulness: 0.42, edgeDensity: 0.24 },
  dessert: { hueCos: 0.6, hueSin: -0.8, saturation: 0.3, value: 0.78, colorfulness: 0.2, edgeDensity: 0.09 },
  beverage: { hueCos: 0.7, hueSin: 0.72, saturation: 0.45, value: 0.3, colorfulness: 0.18, edgeDensity: 0.04 },
};

function rgbToHsv(r: number, g: number, b: number): { hue: number; saturation: number; value: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === rn) hue = 60 * (((gn - bn) / delta) % 6);
    else if (max === gn) hue = 60 * ((bn - rn) / delta + 2);
    else hue = 60 * ((rn - gn) / delta + 4);
  }
  if (hue < 0) hue += 360;
  return { hue, saturation: max === 0 ? 0 : delta / max, value: max };
}

function laplacianVariance(gray: Buffer, width: number, height: number): number {
  let sum = 0;
  let sumSquares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const center = gray[y * width + x];
      const value =
        gray[(y - 1) * width + x] +
        gray[(y + 1) * width + x] +
        gray[y * width + x - 1] +
        gray[y * width + x + 1] -
        4 * center;
      sum += value;
      sumSquares += value * value;
      count += 1;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return Math.max(0, sumSquares / count - mean * mean);
}

function standardDeviation(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((acc, value) => acc + value, 0) / values.length;
  return Math.sqrt(values.reduce((acc, value) => acc + (value - mean) ** 2, 0) / values.length);
}

function toHex(r: number, g: number, b: number): string {
  const part = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export async function analyzeFoodImage(
  buffer: Buffer,
  declaredMime: string,
  declaredSize: number,
): Promise<VisionAnalysis> {
  const mime = declaredMime.toLowerCase();
  if (!ALLOWED_IMAGE_MIME.includes(mime as (typeof ALLOWED_IMAGE_MIME)[number])) {
    throw new ImageValidationError("Only JPG, JPEG, PNG and WEBP images are accepted.");
  }
  if (declaredSize <= 0) throw new ImageValidationError("The uploaded image is empty.");
  if (declaredSize > MAX_IMAGE_BYTES) {
    throw new ImageValidationError(`Images must be smaller than ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`);
  }
  if (buffer.length === 0) throw new ImageValidationError("The uploaded image is empty.");

  let sharp: typeof import("sharp").default;
  try {
    sharp = (await import("sharp")).default;
  } catch {
    throw new ImageValidationError("Image analysis is unavailable on this server because the image-processing runtime could not be loaded.");
  }

  let pipeline: Sharp;
  let metadata: Metadata;
  try {
    pipeline = sharp(buffer, { limitInputPixels: 24_000_000, failOn: "error" });
    metadata = await pipeline.metadata();
  } catch {
    throw new ImageValidationError("That file could not be decoded as a valid image. Please upload a real photo.");
  }

  const format = metadata.format;
  if (!format || !["jpeg", "jpg", "png", "webp"].includes(format)) {
    throw new ImageValidationError("Only JPG, JPEG, PNG and WEBP images are accepted.");
  }
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  if (width < 200 || height < 200) {
    throw new ImageValidationError("Image is too small — please upload a photo of at least 200×200 pixels.");
  }

  // 1. Grayscale statistics (brightness + sharpness).
  const grayRaw = await sharp(buffer)
    .rotate()
    .resize(256, 256, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer();
  let graySum = 0;
  for (const value of grayRaw) graySum += value;
  const brightness = graySum / grayRaw.length;
  const sharpness = laplacianVariance(grayRaw, 256, 256);

  // 2. RGB statistics (colourfulness, saturation, palette, category features).
  const { data: rgb } = await sharp(buffer)
    .rotate()
    .resize(160, 160, { fit: "cover" })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rg: number[] = [];
  const yb: number[] = [];
  const saturations: number[] = [];
  const values: number[] = [];
  let hueCosSum = 0;
  let hueSinSum = 0;
  let hueWeight = 0;
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const r = rgb[i];
    const g = rgb[i + 1];
    const b = rgb[i + 2];
    rg.push(r - g);
    yb.push(0.5 * (r + g) - b);
    const hsv = rgbToHsv(r, g, b);
    saturations.push(hsv.saturation);
    values.push(hsv.value);
    const weight = hsv.saturation * hsv.value;
    const radians = (hsv.hue * Math.PI) / 180;
    hueCosSum += Math.cos(radians) * weight;
    hueSinSum += Math.sin(radians) * weight;
    hueWeight += weight;

    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const entry = buckets.get(key);
    if (entry) {
      entry.count += 1;
      entry.r += r;
      entry.g += g;
      entry.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  const meanRg = rg.reduce((acc, value) => acc + value, 0) / (rg.length || 1);
  const meanYb = yb.reduce((acc, value) => acc + value, 0) / (yb.length || 1);
  const colorfulness =
    Math.sqrt(standardDeviation(rg) ** 2 + standardDeviation(yb) ** 2) +
    0.3 * Math.sqrt(meanRg ** 2 + meanYb ** 2);
  const saturation = saturations.reduce((acc, value) => acc + value, 0) / (saturations.length || 1);

  const dominantColors = [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)
    .map((bucket) => ({
      count: bucket.count,
      hex: toHex(bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count),
    }))
    .filter((entry, index, list) => list.findIndex((item) => item.hex === entry.hex) === index)
    .slice(0, 4)
    .map((entry) => entry.hex);

  // 3. Nearest-centroid category suggestion over normalised colour/texture features.
  const hueCos = hueWeight > 0 ? hueCosSum / hueWeight : 0;
  const hueSin = hueWeight > 0 ? hueSinSum / hueWeight : 0;
  const edgeDensity = Math.min(1, Math.sqrt(sharpness) / 60);
  const features: CategoryFeature = {
    hueCos,
    hueSin,
    saturation,
    value: brightness / 255,
    colorfulness: Math.min(1, colorfulness / 80),
    edgeDensity,
  };

  const distances = (Object.keys(PROTOTYPES) as Exclude<FoodCategory, "unclear">[]).map((category) => {
    const prototype = PROTOTYPES[category];
    const distance = Math.sqrt(
      1.8 * (features.hueCos - prototype.hueCos) ** 2 +
        1.8 * (features.hueSin - prototype.hueSin) ** 2 +
        1.2 * (features.saturation - prototype.saturation) ** 2 +
        0.8 * (features.value - prototype.value) ** 2 +
        0.7 * (features.colorfulness - prototype.colorfulness) ** 2 +
        0.4 * (features.edgeDensity - prototype.edgeDensity) ** 2,
    );
    return { category, distance };
  });

  const minDistance = Math.min(...distances.map((item) => item.distance));
  const weights = distances.map((item) => Math.exp(-(item.distance - minDistance) * 3));
  const weightSum = weights.reduce((acc, value) => acc + value, 0) || 1;
  const categoryScores: Record<string, number> = {};
  distances.forEach((item, index) => {
    categoryScores[item.category] = Math.round((weights[index] / weightSum) * 1000) / 1000;
  });

  const best = distances.reduce((a, b) => (a.distance < b.distance ? a : b));
  const bestConfidence = Math.round((weights[distances.indexOf(best)] / weightSum) * 1000) / 1000;
  // This heuristic must never sound certain: confidence is capped below 0.75.
  const categoryConfidence = Math.min(0.74, bestConfidence);
  const detectedCategory: FoodCategory = categoryConfidence < 0.2 ? "unclear" : best.category;
  categoryScores.unclear = Math.round((1 - categoryConfidence) * 1000) / 1000;

  // 4. Technical quality scoring + manual-inspection flags.
  const flags: string[] = [];
  if (brightness < 45) flags.push("too_dark");
  if (brightness > 225) flags.push("too_bright");
  if (sharpness < 45) flags.push("blurry");
  if (width < 400 || height < 400) flags.push("low_resolution");
  if (colorfulness < 6 && saturation < 0.08) flags.push("low_colour_variation");
  if (detectedCategory === "unclear") flags.push("low_category_confidence");
  if (colorfulness < 3 && Math.abs(saturation) < 0.03) flags.push("possibly_not_food");

  let qualityScore = 100;
  if (brightness < 45) qualityScore -= 25;
  else if (brightness < 80) qualityScore -= 10;
  if (brightness > 225) qualityScore -= 20;
  if (sharpness < 20) qualityScore -= 30;
  else if (sharpness < 45) qualityScore -= 15;
  if (width < 400 || height < 400) qualityScore -= 10;
  if (colorfulness < 6 && saturation < 0.08) qualityScore -= 20;
  qualityScore = Math.max(0, Math.min(100, qualityScore));

  // Experimental category uncertainty alone does not make a photo "unusual"; only
  // technical problems route the image to manual inspection.
  const flagged = flags.some((flag) => flag !== "low_category_confidence");

  // 5. Sanitise + store: re-encode through libvips (strips EXIF/GPS), build thumbnail.
  const stored = await sharp(buffer)
    .rotate()
    .resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const thumbnail = await sharp(buffer)
    .rotate()
    .resize({ width: 520, height: 520, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 72 })
    .toBuffer();

  const summary = [
    `Quality check: ${qualityScore}/100.`,
    `Brightness ${Math.round(brightness)}/255, sharpness index ${Math.round(sharpness)}, colorfulness ${Math.round(colorfulness)}.`,
    detectedCategory === "unclear"
      ? "The colour/texture heuristic could not confidently identify the dish."
      : `Colour/texture heuristic suggests "${FOOD_CATEGORIES[detectedCategory]}" (${Math.round(categoryConfidence * 100)}% confidence — experimental).`,
    flagged ? "Flagged for manual inspection." : "No technical flags raised.",
  ].join(" ");

  return {
    width,
    height,
    sizeBytes: buffer.length,
    mimeType: "image/webp",
    brightness: Math.round(brightness * 10) / 10,
    sharpness: Math.round(sharpness * 10) / 10,
    colorfulness: Math.round(colorfulness * 10) / 10,
    saturation: Math.round(saturation * 1000) / 1000,
    dominantColors,
    detectedCategory,
    categoryConfidence,
    categoryScores,
    qualityScore,
    flags,
    flagged,
    storedImageBase64: stored.toString("base64"),
    thumbnailBase64: thumbnail.toString("base64"),
    modelVersion: VISION_MODEL_VERSION,
    summary,
  };
}
