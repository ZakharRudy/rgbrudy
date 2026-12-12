import {
  Queue,
  calibrate,
  hsv,
  rgb,
  mr,
  transition,
  decode,
  timings,
} from "./engine";
import { restore, type Settings, type Scene } from "./scenes";
type Device = { name: string; id: string; services: string[] };
type Service = { uuid: string; chars: { uuid: string; props: string[] }[] };
type Event = {
  lost?: boolean;
  rx?: string;
  error?: string;
  action?: string;
  scene?: string;
};
interface Bridge {
  load(): Settings;
  save(data: Settings): Promise<void>;
  ble(req: {
    op: string;
    id?: string;
    hex?: string;
    mode?: string;
    manual?: boolean;
  }): Promise<unknown>;
  listen(fn: (event: Event) => void): void;
  done(): void;
}
declare global {
  interface Window {
    studio?: Bridge;
  }
}
const api = window.studio;
const read = () => {
  try {
    return restore(api ? api.load() : JSON.parse(localStorage.studio));
  } catch {
    return restore({} as Settings);
  }
};
export class Controller {
  s = read();
  demo = !api;
  connected = false;
  busy = false;
  paused = false;
  power = true;
  status = api ? "Отключено" : "Демо";
  devices: Device[] = [];
  services: Service[] = [];
  logs: string[] = [];
  seconds = 0;
  last = performance.now();
  manual = false;
  effectActive = false;
  private tick?: ReturnType<typeof setInterval>;
  private retry?: ReturnType<typeof setTimeout>;
  private delay = 3000;
  private stopped = false;
  private real?: Settings;
  private version = 0;
  private lastPreview = "";
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.version;
  update = () => {
    this.version++;
    this.listeners.forEach((fn) => fn());
  };
  get scene() {
    return this.s.scenes.find((x) => x.id === this.s.id)!;
  }
  get profile() {
    return this.s.profiles[this.s.profile];
  }
  get target() {
    return this.s.mode === 2
      ? transition(this.scene.colors, this.seconds, this.s.speed)
      : hsv(this.s.color);
  }
  match?: ReturnType<typeof calibrate>;
  get output() {
    if (this.match) return this.match;
    return calibrate(
      this.target,
      this.profile,
      this.power ? this.s.level : 0,
      this.s.limit,
    );
  }
  log(msg: unknown) {
    this.logs.unshift(
      new Date().toLocaleTimeString() +
        " " +
        (this.demo ? "DEMO " : "") +
        String(msg),
    );
    this.logs.length = Math.min(180, this.logs.length);
    this.update();
  }
  queue = new Queue(
    async (hex) => {
      if (!this.demo && !(await api!.ble({ op: "write", hex, mode: "auto" })))
        throw Error("Запись отменена");
      this.log("TX " + hex);
    },
    (err) => {
      this.log(err);
      this.loss();
    },
  );
  constructor() {
    this.queue.hz = this.s.hz;
    api?.listen((e) => {
      if (e.error) this.log(e.error);
      if (e.rx) this.log("RX " + e.rx);
      if (e.lost && !this.demo && this.connected) this.loss();
      if (e.scene) {
        const s = this.s.scenes.find((x) => x.id === e.scene);
        if (s) this.select(s);
      }
      switch (e.action) {
        case "power":
          this.toggle();
          break;
        case "pause":
          this.pause();
          break;
        case "resume":
          if (!this.demo && !this.stopped && this.s.auto && this.s.address)
            this.connect();
          break;
        case "exit":
          this.finish();
      }
    });
    if (this.demo) this.connected = true;
    else if (this.s.auto && this.s.address) this.connect();
    this.run();
  }
  async finish() {
    clearInterval(this.tick);
    clearTimeout(this.retry);
    this.stopped = true;
    this.queue.clear();
    if (this.connected && this.s.offExit) this.queue.put("power", mr.level(0));
    await this.queue.idle();
    api?.done();
  }
  save(p: Partial<Settings>) {
    this.s = { ...this.s, ...p };
    if (api && this.demo) return this.update();
    if (api) api.save(this.s).catch((err) => this.log(err));
    else
      try {
        localStorage.studio = JSON.stringify(this.s);
      } catch (err) {
        this.log(err);
      }
    this.update();
  }
  change(p: Partial<Settings>) {
    if (p.speed !== undefined && !p.id) {
      const [a, b] = timings[this.s.speed],
        [c, d] = timings[p.speed],
        phase = this.seconds % (a + b);
      this.seconds =
        Math.floor(this.seconds / (a + b)) * (c + d) +
        (phase <= b ? (phase * d) / b : d + ((phase - b) * c) / a);
    }
    if (p.mode !== undefined || p.id || p.color) {
      this.seconds = 0;
      this.paused = false;
      const stop =
        p.mode === 0 || p.mode === 3 || this.s.mode === 3 || this.manual;
      this.manual = false;
      this.effectActive = false;
      if (stop) this.queue.clear();
    }
    if (p.hz) this.queue.hz = p.hz;
    this.save(p);
    this.run();
  }
  select(scene: Scene) {
    this.change({
      id: scene.id,
      mode: this.s.mode === 3 ? 2 : this.s.mode,
      color: scene.colors[0],
      level: scene.level,
      speed: scene.speed,
    });
  }
  replace(scene: Scene) {
    this.save({
      scenes: this.s.scenes.map((x) => (x.id === scene.id ? scene : x)),
    });
  }
  toggle() {
    this.power = !this.power;
    this.manual = false;
    this.queue.clear();
    this.run(true);
  }
  pause() {
    if (this.s.mode === 2) {
      this.paused = !this.paused;
      this.run();
    }
  }
  run(force = false) {
    this.lastPreview = "";
    clearInterval(this.tick);
    this.last = performance.now();
    const frame = () => {
      const now = performance.now();
      if (
        !this.match &&
        this.s.mode === 2 &&
        !this.paused &&
        this.power &&
        !this.manual &&
        this.connected
      )
        this.seconds += (now - this.last) / 1000;
      this.last = now;
      if (
        this.match ||
        this.s.mode !== 2 ||
        this.manual ||
        this.paused ||
        !this.connected ||
        !this.power
      )
        this.update();
      else {
        const target = this.target;
        const key = rgb(target);
        if (key !== this.lastPreview) {
          this.lastPreview = key;
          this.update();
        }
      }
      if (!this.connected || this.manual) return;
      const { level, limit, rate, effect } = this.s;
      const mode = this.match ? 1 : this.s.mode;
      if (!this.power) {
        this.queue.put("power", mr.level(0));
        return;
      }
      if (mode === 0 || (mode === 3 && !this.effectActive)) {
        if (force)
          this.queue.put("power", mr.level(Math.min(level, limit) * 10));
        return;
      }
      if (mode === 3) {
        this.queue.put("scene", mr.effect(effect));
        this.queue.put("rate", mr.speed(rate));
        this.queue.put("level", mr.level(Math.min(level, limit) * 10));
      } else {
        const { h, s, v } = this.output;
        this.queue.put(
          "color",
          mr.color(Math.round(h) % 360, Math.round(s * 1000)),
        );
        this.queue.put("level", mr.level(Math.round(v * 1000)));
      }
    };
    frame();
    if (
      this.connected &&
      this.power &&
      !this.paused &&
      !this.match &&
      this.s.mode === 2 &&
      !this.manual
    )
      this.tick = setInterval(frame, 1000 / this.s.hz);
  }
  play(id: number) {
    this.change({ mode: 3, effect: id });
    this.effectActive = true;
    this.run();
  }
  async raw(text: string, mode: string) {
    if (this.busy) return;
    try {
      const { hex } = decode(text);
      if (!this.connected || this.busy) throw Error("Нет подключения");
      this.busy = true;
      this.manual = true;
      this.queue.clear();
      this.run();
      await this.queue.idle();
      if (
        !this.demo &&
        !(await api!.ble({ op: "write", hex, mode, manual: true }))
      ) {
        this.log("Отменено");
        return;
      }
      this.log("TX " + hex);
    } catch (err) {
      this.log(err);
      if (String(err).includes("invoking")) this.loss();
    } finally {
      this.busy = false;
      this.update();
    }
  }
  private reset() {
    clearTimeout(this.retry);
    this.queue.clear();
    this.connected = false;
    this.services = [];
    this.run();
  }
  private loss() {
    this.reset();
    this.status = "Отключено";
    if (this.s.auto && !this.stopped && (this.demo || this.s.address)) {
      this.status = "Переподключение";
      this.retry = setTimeout(() => {
        if (this.s.auto && !this.stopped) this.connect();
        else {
          this.status = "Отключено";
          this.update();
        }
      }, this.delay);
      this.delay = Math.min(60000, this.delay * 2);
    }
    this.update();
  }
  async disconnect() {
    if (this.busy) return;
    this.stopped = true;
    this.reset();
    this.busy = true;
    this.update();
    await this.queue.idle();
    try {
      if (!this.demo) await api!.ble({ op: "close" });
    } catch (err) {
      this.log(err);
    }
    this.status = "Отключено";
    this.busy = false;
    this.update();
  }
  async switchDemo() {
    if (!api || this.busy) return;
    await this.disconnect();
    this.demo = !this.demo;
    this.devices = [];
    this.logs = [];
    this.effectActive = false;
    this.manual = false;
    this.power = true;
    this.seconds = 0;
    this.paused = false;
    if (this.demo) {
      this.real = this.s;
      this.connect();
    } else {
      if (this.real) this.s = this.real;
      this.queue.hz = this.s.hz;
      this.update();
    }
  }
  simulate() {
    if (this.demo) this.loss();
  }
  async scan() {
    if (this.busy || this.connected) return;
    clearTimeout(this.retry);
    this.busy = true;
    this.status = "Поиск устройств";
    this.update();
    try {
      this.devices = this.demo
        ? [{ id: "virtual", name: "GATT–DEMO", services: ["2022"] }]
        : ((await api!.ble({ op: "scan" })) as Device[]);
      this.devices.sort(
        (a, b) => Number(compatible(b)) - Number(compatible(a)),
      );
      this.status = this.devices.length ? "Отключено" : "Ничего не найдено";
    } catch (err) {
      this.status = "Bluetooth недоступен";
      this.log(err);
    } finally {
      this.busy = false;
      this.update();
    }
  }
  async connect(id = this.s.address) {
    if (this.busy) return;
    this.busy = true;
    this.stopped = false;
    this.reset();
    this.status = "Подключение";
    this.update();
    await this.queue.idle();
    try {
      if (!this.demo) {
        this.services = (await api!.ble({ op: "connect", id })) as Service[];
        this.save({ address: id });
      }
      this.connected = true;
      this.status = "Подключено";
      this.delay = 3000;
      this.run();
    } catch (err) {
      this.log(err);
      if (id === this.s.address) this.loss();
      if (this.status !== "Переподключение")
        this.status = /bluetooth|adapter/i.test(String(err))
          ? "Bluetooth недоступен"
          : "Ошибка";
    } finally {
      this.busy = false;
      this.update();
    }
  }
}
export const compatible = (d: Device) =>
  /gatt.?.?demo/i.test(d.name) ||
  d.services.some((x) => /^(0000)?(2022|fff0)/i.test(x));
export const studio = new Controller();
