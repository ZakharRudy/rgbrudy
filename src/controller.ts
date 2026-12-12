import { breathe, LampQueue, wallColor, wallFrame } from "./pair";
import {
  Queue,
  calibrate,
  hsv,
  rgb,
  mr,
  transition,
  retime,
  timings,
} from "./engine";
import { isDuo, restore, type Settings, type Scene } from "./scenes";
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
  lamp(
    args: import("./Lamp").LampRequest,
  ): Promise<import("./Lamp").LampResult>;
  load(): Settings;
  save(data: Settings): Promise<void>;
  ble(req: {
    op: string;
    id?: string;
    hex?: string;
    mode?: string;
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
  get moving() {
    return this.s.mode === 2 || (this.s.mode === 4 && this.s.pulse !== 0);
  }
  get target() {
    if (this.s.mode === 4)
      return breathe(this.scene.colors[0], this.seconds, this.s.pulse);
    return this.s.mode === 2
      ? transition(
          this.scene.colors,
          this.seconds,
          this.s.speed,
          this.s.durations,
          this.s.direct,
        )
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
        (this.demo ? "Демо " : "") +
        String(msg),
    );
    this.logs.length = Math.min(180, this.logs.length);
    this.update();
  }
  wall = new LampQueue(
    (q) => api!.lamp(q),
    () => this.update(),
  );
  get wallTarget() {
    return wallColor(this.s, this.scene.colors, this.seconds, this.target);
  }
  syncWall() {
    if (!this.s.pair || this.demo || this.match || !this.connected) return;
    this.wall.put({
      op: "sync",
      id: this.s.pair.id,
      value: wallFrame(this.s, this.wallTarget, this.power),
    });
  }
  queue = new Queue(
    async (hex) => {
      if (!this.demo && !(await api!.ble({ op: "write", hex, mode: "auto" })))
        throw Error("Запись отменена");
      this.log("Отправлено " + hex);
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
      if (e.rx) this.log("Получено " + e.rx);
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
    await Promise.all([
      this.queue.idle(),
      this.wall.finish(
        this.s.offExit && this.s.pair && !this.demo && this.connected
          ? { op: "send", kind: "on", value: false, id: this.s.pair.id }
          : undefined,
      ),
    ]);
    api?.done();
  }
  save(p: Partial<Settings>) {
    this.s = { ...this.s, ...p, absoluteLamp: true };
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
    if ("pair" in p && p.pair?.id !== this.s.pair?.id) this.wall.clear();
    if (p.speed !== undefined || p.durations) {
      const after = p.durations ?? timings[p.speed ?? this.s.speed];
      this.seconds = retime(
        this.seconds,
        this.s.durations ?? timings[this.s.speed],
        after,
      );
      p = { ...p, durations: p.durations };
    }
    if (p.mode !== undefined || p.id || p.color) {
      this.seconds = 0;
      this.paused = false;
    }
    if (p.hz) this.queue.hz = p.hz;
    this.save(p);
    this.run();
  }
  select(scene: Scene) {
    this.change({
      id: scene.id,
      color: scene.colors[0],
      level: scene.level,
      ...(isDuo(scene.id)
        ? {
            mode: 4,
            pair: this.s.pair && { ...this.s.pair, mode: "next" as const },
          }
        : this.s.mode === 4
          ? { mode: 2 }
          : {}),
    });
  }
  replace(scene: Scene) {
    this.save({
      scenes: this.s.scenes.map((x) => (x.id === scene.id ? scene : x)),
    });
  }
  toggle() {
    this.power = !this.power;
    this.queue.clear();
    this.run();
  }
  pause() {
    if (this.moving) {
      this.paused = !this.paused;
      this.run();
    }
  }
  run() {
    this.lastPreview = "";
    clearInterval(this.tick);
    this.last = performance.now();
    const frame = () => {
      const now = performance.now();
      if (
        !this.match &&
        this.moving &&
        !this.paused &&
        this.power &&
        this.connected
      )
        this.seconds += (now - this.last) / 1000;
      this.last = now;
      if (
        this.match ||
        !this.moving ||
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
      if (!this.connected) return;
      this.syncWall();
      if (!this.power) {
        this.queue.put("power", mr.level(0));
        return;
      }
      {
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
      this.moving
    )
      this.tick = setInterval(frame, 1000 / this.s.hz);
  }
  private reset() {
    this.wall.clear();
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
