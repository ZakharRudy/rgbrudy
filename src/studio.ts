import { hsv, rgb, neutral, type Point } from "./engine";

// Samples span the entire hue circle, with headroom for positive S/V corrections.
export const targets = Array.from({ length: 20 }, (_, i) =>
  rgb({ h: i * 18, s: 0.74, v: 0.8 }),
);
export function fit(points: Point[]) {
  if (
    points.length !== targets.length ||
    targets.some((c, i) => points[i]?.h !== hsv(c).h)
  )
    throw Error("Нужны все образцы");
  return { ...neutral, points: points.map((p) => ({ ...p })) };
}
export function extract(data: Uint8ClampedArray) {
  const bins = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (data[i + 3] < 128 || Math.max(r, g, b) < 30) continue;
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bucket = bins.get(key) || [0, 0, 0, 0];
    bucket[0] += r;
    bucket[1] += g;
    bucket[2] += b;
    bucket[3]++;
    bins.set(key, bucket);
  }
  const chosen: number[][] = [];
  for (const [r, g, b, n] of [...bins.values()].sort((a, b) => b[3] - a[3])) {
    const color = [r, g, b].map((x) => Math.round(x / n));
    if (chosen.every((c) => Math.hypot(...color.map((x, i) => x - c[i])) > 52))
      chosen.push(color);
    if (chosen.length === 6) break;
  }
  if (chosen.length < 2)
    throw Error("Попробуйте фото с более различимыми цветами");
  return chosen.map(
    (c) => "#" + c.map((x) => x.toString(16).padStart(2, "0")).join(""),
  );
}
