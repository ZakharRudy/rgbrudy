import { hsv, rgb, transition, type HSV } from "./engine";
import type { Settings } from "./scenes";
import type { LampRequest, LampResult } from "./Lamp";
export type Pairing = { id: string; mode: "same" | "next"; balance: number };
// Source-local oscillation. Neither endpoint ever travels to the other hue.
export function breathe(
  hex: string,
  seconds: number,
  depth = 10,
  left = false,
): HSV {
  const base = hsv(hex);
  const phase = (seconds * Math.PI) / 12 + (left ? Math.PI : 0);
  return {
    ...base,
    h: (base.h + 360 + depth * 0.35 * Math.sin(phase)) % 360,
    v: base.v * (1 - (depth * (1 - Math.cos(phase))) / 200),
  };
}
export function wallColor(
  s: Settings,
  colors: string[],
  seconds: number,
  target: HSV,
) {
  if (s.mode === 4 && s.pair?.mode !== "same")
    return breathe(colors[1], seconds, s.pulse, true);
  if (s.pair?.mode !== "next") return target;
  if (s.mode === 2)
    return transition(
      [...colors.slice(1), colors[0]],
      seconds,
      s.speed,
      s.durations,
      s.direct,
    );
  // Use the next swatch even when a custom color falls between palette entries.
  const channels = (x: string) =>
    x
      .slice(1)
      .match(/../g)!
      .map((v) => parseInt(v, 16));
  const base = channels(s.color);
  const distances = colors.map((c) =>
    Math.hypot(...channels(c).map((v, i) => v - base[i])),
  );
  return hsv(
    colors[(distances.indexOf(Math.min(...distances)) + 1) % colors.length],
  );
}
export function wallFrame(s: Settings, target: HSV, power: boolean) {
  const brightness = Math.round(
    Math.min(s.limit, (s.pair?.balance ?? s.level) * target.v),
  );
  return {
    on: power && brightness > 0,
    color: rgb({ ...target, v: 1 }),
    brightness,
  };
}
// One in flight, one replaceable pending frame. Never replay a backlog.
export class LampQueue {
  private pending?: LampRequest;
  private last = "";
  private next = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private active?: Promise<void>;
  private backoff = 2000;
  error = "";
  constructor(
    private request: (q: LampRequest) => Promise<LampResult>,
    private update: () => void,
    private spacing = 1500,
  ) {}
  clear() {
    this.generation++;
    this.pending = undefined;
    this.last = "";
    this.error = "";
    clearTimeout(this.timer);
    this.timer = undefined;
    this.next = 0;
    this.backoff = 2000;
  }
  put(q: LampRequest) {
    this.pending = q;
    this.schedule();
  }
  private schedule() {
    if (this.active || this.timer || !this.pending) return;
    if (JSON.stringify(this.pending) === this.last) {
      this.pending = undefined;
      return;
    }
    this.timer = setTimeout(
      () => {
        this.timer = undefined;
        this.flush();
      },
      Math.max(0, this.next - Date.now()),
    );
  }
  private flush() {
    if (JSON.stringify(this.pending) === this.last) {
      this.pending = undefined;
      return;
    }
    const q = this.pending,
      gen = this.generation;
    if (!q || this.active) return;
    this.pending = undefined;
    this.next = Date.now() + this.spacing;
    this.active = this.request(q)
      .catch(() => ({ error: "Нет ответа от Яндекса" }))
      .then((result) => {
        if (gen !== this.generation) return;
        if (result.error) {
          this.error = result.error;
          this.last = "";
          this.backoff = Math.min(60000, this.backoff * 2);
          this.next = Date.now() + this.backoff;
          if (!this.pending) this.pending = q;
        } else {
          this.error = "";
          this.backoff = 2000;
          this.last = JSON.stringify(q);
        }
        this.update();
      })
      .finally(() => {
        this.active = undefined;
        this.schedule();
      });
  }
  async finish(off?: LampRequest) {
    this.clear();
    await this.active;
    if (off) await this.request(off);
  }
}
