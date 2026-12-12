import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  mr,
  decode,
  rgb,
  hsv,
  mix,
  calibrate,
  neutral,
  Queue,
  transition,
} from "../src/engine";
import { presets, restore, defaults, gradient } from "../src/scenes";
import { save, load } from "../desktop/storage.cjs";
import effects from "../src/effects.json";
test("MR Star color fixtures", () => {
  for (const [h, code] of [
    "0000",
    "003C",
    "0078",
    "00B4",
    "00F0",
    "012C",
  ].entries())
    assert.equal(mr.color(h * 60, 1000), "BC0406" + code + "03E8000055");
  assert.equal(mr.color(80, 0), "BC040600500000000055");
  assert.equal(mr.color(80, 850), "BC040600500352000055");
});
test("brightness", () => {
  for (const [v, hex] of [
    [1000, "03E8"],
    [750, "02EE"],
    [500, "01F4"],
    [250, "00FA"],
    [100, "0064"],
    [0, "0000"],
  ] as const)
    assert.equal(mr.level(v), "BC0502" + hex + "55");
});
test("effects and speed", () => {
  assert.equal(effects.length, 117);
  assert.equal(mr.effect(57), "BC0602003955");
  assert.equal(mr.effect(10), "BC0602000A55");
  assert.equal(mr.speed(0), "BC08010055");
  assert.equal(mr.speed(100), "BC08016455");
});
test("terminal validates framing", () => {
  assert.equal(decode("bc 06 02 00 0f 55").payload, "000F");
  for (const x of ["BC06020055", "BC0Z0055", "00060055", "BC06000"])
    assert.throws(() => decode(x));
});
test("out of range values", () => {
  for (const fn of [
    () => mr.color(-1, 0),
    () => mr.color(360, 1000),
    () => mr.color(0, 1001),
    () => mr.level(NaN),
    () => mr.effect(65536),
    () => mr.speed(101),
    () => mr.level(0.1),
  ])
    assert.throws(fn);
});
test("RGB HSV round trip for every scene", () => {
  assert.deepEqual(hsv("#00ff00"), { h: 120, s: 1, v: 1 });
  assert.equal(presets.length, 25);
  for (const x of ["#000000", "#ffffff", ...presets.flatMap((s) => s.colors)])
    assert.equal(rgb(hsv(x)), x.toLowerCase());
});
test("hue wrap and grey", () => {
  assert.equal(
    mix({ ...neutralHSV, h: 355 }, { ...neutralHSV, h: 5 }, 0.5).h,
    0,
  );
  assert.equal(mix(hsv("#ffffff"), hsv("#0000ff"), 0.5).h, 240);
});
const neutralHSV = hsv("#ff0000");
test("fade holds and loops", () => {
  const colors = ["#ff0000", "#00ff00"];
  assert.equal(transition(colors, 20, 0).h, 0);
  assert.equal(transition(colors, 35, 0).h, 60);
  assert.equal(transition(colors, 100, 0).h, 0);
});
test("circular calibration and cap", () => {
  const p = {
    ...neutral,
    points: [
      { h: 350, dh: 5, ds: 0, dv: 0 },
      { h: 10, dh: 15, ds: 0, dv: 0 },
    ],
  };
  const out = calibrate(neutralHSV, p, 80, 40);
  assert.ok(Math.abs(out.h - 10) < 0.2);
  assert.equal(out.v, 0.4);
  assert.deepEqual(
    calibrate(neutralHSV, { ...p, enabled: false }, 100, 100),
    neutralHSV,
  );
  assert.equal(
    calibrate(neutralHSV, { ...neutral, r: 50 }, 100, 100).v,
    128 / 255,
  );
});
test("queue coalesces, prioritizes, cancels and deduplicates", async () => {
  const sent: string[] = [];
  const q = new Queue(
    async (x) => {
      sent.push(x);
    },
    (err) => assert.fail(String(err)),
  );
  q.put("stale", "a");
  q.clear();
  q.put("color", "b");
  q.put("color", "c");
  q.put("power", "d");
  await q.idle();
  q.put("color", "c");
  await q.idle();
  assert.deepEqual(sent, ["d", "c"]);
});
test("single outstanding write, slowdown and latest frame", async () => {
  const sent: string[] = [];
  const q = new Queue(
    async (x) => {
      sent.push(x);
      if (x === "a") await new Promise((r) => setTimeout(r, 220));
    },
    (err) => assert.fail(String(err)),
  );
  q.put("color", "a");
  await new Promise((r) => setTimeout(r, 10));
  for (let i = 0; i < 100; i++) q.put("color", String(i));
  await q.idle();
  assert.deepEqual(sent, ["a", "99"]);
  assert.ok(q.hz < 10);
});
test("JSON atomic replacement and corruption recovery", () => {
  const dir = mkdtempSync(join(tmpdir(), "rudy-")),
    file = join(dir, "settings.json");
  try {
    save(file, defaults);
    save(file, { ...defaults, level: 33 });
    assert.equal(restore(load(file)).level, 33);
    writeFileSync(file, "{");
    assert.equal(restore(load(file)), defaults);
    assert.equal(restore({ ...defaults, version: 2 }), defaults);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test("gradient sorts positions without changing the scene", () => {
  const g = gradient({
    ...presets[0],
    positions: [100, 80, 40, 0],
    segments: true,
  });
  assert.match(g, /#E9A34B 0% 40%/);
});
test("invalid saved ranges and profiles reset", () => {
  assert.equal(restore({ ...defaults, level: 200 }), defaults);
  assert.equal(restore({ ...defaults, profiles: {} }), defaults);
});
import { fit, targets, extract, describe, readSnoop } from "../src/studio";
test("wizard fits 20 anchors and interpolates a previously unseen hue", () => {
  const points = targets.map((c, i) => ({
    h: hsv(c).h,
    dh: i === 1 ? 10 : 0,
    ds: 0,
    dv: 0,
  }));
  const p = fit(points);
  assert.throws(() => fit(points.slice(1)));
  assert.ok(
    Math.abs(calibrate(hsv(targets[1]), p, 80, 100).h - points[1].h - 10) < 0.5,
  );
  assert.ok(
    Math.abs(calibrate({ h: 9, v: 0.8, s: 0.74 }, p, 80, 100).h - 14) < 0.5,
  );
});
test("upgrade adds new scenes once preserving existing edits", () => {
  const old = {
    ...defaults,
    scenes: presets.slice(0, 15).map((s) => ({ ...s, fav: true })),
  };
  const state = restore(restore(old));
  assert.equal(state.scenes.length, 25);
  assert.equal(state.scenes[0].fav, true);
});
test("extract distinct colors, ignore transparency", () => {
  assert.deepEqual(
    extract(
      new Uint8ClampedArray([
        255, 0, 0, 255, 255, 1, 1, 255, 0, 255, 0, 0, 0, 0, 255, 255,
      ]),
    ),
    ["#ff0101", "#0000ff"],
  );
});
test("ATT capture identifies BC frames and skips incoming traffic", () => {
  const bytes = Buffer.from(
    "6274736e6f6f700000000001000003EA" +
      "000000120000001200000000000000000000000000000000" +
      "0201200D0009000400522100BC0602000A55",
    "hex",
  );
  const read = () => readSnoop(Uint8Array.from(bytes).buffer);
  assert.match(read(), /BC0602000A55 · Номер эффекта 10/);
  bytes[27] = 1;
  assert.doesNotMatch(read(), /Номер эффекта/);
  bytes[23] = 255;
  assert.throws(read);
  assert.match(describe("BC040600500352000055"), /H 80°/);
});
