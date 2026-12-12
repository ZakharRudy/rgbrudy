export const clamp = (n: number, max = 1) => Math.max(0, Math.min(n, max));
const wrap = (n: number) => ((n % 360) + 360) % 360;
const delta = (a: number, b: number) => wrap(b - a + 180) - 180;
export type HSV = { h: number; s: number; v: number };
export function hsv(hex: string): HSV {
  if (!/^#[a-f0-9]{6}$/i.test(hex)) throw Error("HEX");
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16) / 255);
  const v = Math.max(r, g, b),
    d = v - Math.min(r, g, b);
  return {
    h: d
      ? wrap(
          60 *
            (v === r
              ? (g - b) / d
              : v === g
                ? (b - r) / d + 2
                : (r - g) / d + 4),
        )
      : 0,
    s: v ? d / v : 0,
    v,
  };
}
export function rgb({ h, s, v }: HSV) {
  return (
    "#" +
    [5, 3, 1]
      .map((n) => {
        const k = (n + wrap(h) / 60) % 6;
        return Math.round(
          255 * clamp(v) * (1 - clamp(s) * clamp(Math.min(k, 4 - k))),
        )
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}
export function mix(a: HSV, b: HSV, t: number) {
  const h = a.s < 0.02 ? b.h : a.h,
    end = b.s < 0.02 ? h : b.h;
  return {
    h: wrap(h + delta(h, end) * t),
    s: a.s + (b.s - a.s) * t,
    v: a.v + (b.v - a.v) * t,
  };
}
export const timings = [
  [30, 20],
  [12, 8],
  [4, 2],
  [1, 0],
];
export function retime(seconds: number, before: number[], after: number[]) {
  const [a, b] = before,
    [c, d] = after;
  const phase = seconds % (a + b);
  return (
    Math.floor(seconds / (a + b)) * (c + d) +
    (phase < b ? (phase * d) / b : d + ((phase - b) * c) / a)
  );
}
export function transition(
  colors: string[],
  seconds: number,
  speed: number,
  durations = timings[speed],
  direct = false,
) {
  const [fade, hold] = durations,
    period = fade + hold,
    i = Math.floor(seconds / period) % colors.length;
  const t = clamp(((seconds % period) - hold) / fade);
  if (direct) {
    const from = colors[i],
      to = colors[(i + 1) % colors.length];
    const fraction = t * t * (3 - 2 * t);
    return hsv(
      "#" +
        [1, 3, 5]
          .map((k) => {
            const x = parseInt(from.slice(k, k + 2), 16),
              y = parseInt(to.slice(k, k + 2), 16);
            return Math.round(x + (y - x) * fraction)
              .toString(16)
              .padStart(2, "0");
          })
          .join(""),
    );
  }
  return mix(
    hsv(colors[i]),
    hsv(colors[(i + 1) % colors.length]),
    t * t * (3 - 2 * t),
  );
}
export type Point = { h: number; dh: number; ds: number; dv: number };
export const neutral = {
  enabled: true,
  hue: 0,
  sat: 100,
  value: 100,
  r: 100,
  g: 100,
  b: 100,
  gamma: 1,
  warm: 0,
  points: [] as Point[],
};
export type Profile = typeof neutral;
export function calibrate(
  input: HSV,
  p: Profile,
  brightness: number,
  limit: number,
) {
  let { h, s, v } = input;
  if (p.enabled) {
    const pts = [...p.points].sort((a, b) => a.h - b.h);
    if (pts.length) {
      const right = pts.findIndex((x) => x.h > h),
        i = right < 0 ? 0 : right,
        a = pts[(i + pts.length - 1) % pts.length],
        b = pts[i];
      const t = wrap(h - a.h) / (wrap(b.h - a.h) || 360);
      h = wrap(h + a.dh + delta(a.dh, b.dh) * t);
      s = clamp(s + a.ds + (b.ds - a.ds) * t);
      v = clamp(v + a.dv + (b.dv - a.dv) * t);
    }
    const channels = rgb({ h: h + p.hue, s: (s * p.sat) / 100, v })
      .slice(1)
      .match(/../g)!;
    const gains = [p.r + p.warm, p.g, p.b - p.warm];
    const corrected = hsv(
      "#" +
        channels
          .map((x, i) =>
            Math.round(
              255 *
                clamp(((parseInt(x, 16) / 255) ** p.gamma * gains[i]) / 100),
            )
              .toString(16)
              .padStart(2, "0"),
          )
          .join(""),
    );
    h = corrected.h;
    s = corrected.s;
    v = (corrected.v * p.value) / 100;
  }
  return { h, s, v: clamp((v * brightness) / 100, limit / 100) };
}
function uint(n: number, max: number, size = 4) {
  if (!Number.isInteger(n) || n < 0 || n > max) throw RangeError("Range");
  return n.toString(16).padStart(size, "0").toUpperCase();
}
export interface Adapter {
  color: (h: number, s: number) => string;
  level: (v: number) => string;
}
export const mr: Adapter = {
  color: (h, s) => "BC0406" + uint(h, 359) + uint(s, 1000) + "000055",
  level: (v) => "BC0502" + uint(v, 1000) + "55",
};
export class Queue {
  private items = new Map<string, string>();
  private last = new Map<string, string>();
  private busy = false;
  private generation = 0;
  private timer?: ReturnType<typeof setTimeout>;
  hz = 10;
  constructor(
    private write: (hex: string) => Promise<void>,
    private fail: (err: unknown) => void,
  ) {}
  clear() {
    this.generation++;
    this.items.clear();
    this.last.clear();
    clearTimeout(this.timer);
  }
  put(key: string, hex: string) {
    this.items.set(key, hex);
    this.schedule();
  }
  private schedule() {
    if (!this.busy && this.items.size) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), 0);
    }
  }
  private async flush() {
    if (this.busy) return;
    this.busy = true;
    while (this.items.size) {
      const key = this.items.has("power")
        ? "power"
        : this.items.keys().next().value!;
      const hex = this.items.get(key)!,
        gen = this.generation;
      this.items.delete(key);
      if (this.last.get(key) === hex) continue;
      const start = Date.now();
      try {
        await this.write(hex);
        if (gen === this.generation) this.last.set(key, hex);
        if (Date.now() - start > 200)
          this.hz = Math.max(2, Math.floor(this.hz * 0.7));
      } catch (err) {
        this.clear();
        this.fail(err);
        break;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, 1000 / this.hz - (Date.now() - start))),
      );
    }
    this.busy = false;
  }
  async idle() {
    while (this.busy || this.items.size)
      await new Promise((r) => setTimeout(r, 15));
  }
}
