import test from "node:test";
import assert from "node:assert/strict";
import { defaults, restore } from "../src/scenes";
import { retime, transition, hsv, rgb } from "../src/engine";
import { breathe, wallColor, wallFrame, LampQueue } from "../src/pair";
import { command, combined, lamps, request } from "../desktop/yandex.cjs";
const palette = ["#ff0000", "#00ff00", "#0000ff"];
const settings = {
  ...defaults,
  level: 80,
  speed: 3,
  pair: { mode: "next" as const, id: "lamp", balance: 50 },
};
test("retime keeps phase through zero hold", () => {
  assert.equal(retime(0, [1, 0], [0.5, 0]), 0);
  assert.equal(retime(1.5, [1, 0], [4, 2]), 10);
  assert.equal(retime(4, [12, 8], [1, 0]), 0);
  assert.equal(rgb(transition(palette, 0.5, 3, [0.5, 0])), palette[1]);
  assert.equal(rgb(transition(palette, 1, 3, [0.5, 1])), palette[0]);
});
test("direct mixing avoids saturated intermediate yellow", () => {
  assert.equal(rgb(transition(palette, 0.5, 3, [1, 0], true)), "#808000");
  assert.equal(rgb(transition(palette, 0.5, 3)), "#ffff00");
});
test("legacy modes and names migrate without losing custom labels", () => {
  for (const mode of [0, 3]) {
    const old = {
      ...defaults,
      mode,
      scenes: [
        { ...defaults.scenes[0], name: "Botanical" },
        { ...defaults.scenes[1], name: "Моя комната" },
      ],
    };
    const s = restore(old);
    assert.equal(s.mode, 2);
    assert.equal(s.scenes[0].name, "Ботаника");
    assert.equal(s.scenes[1].name, "Моя комната");
  }
  assert.equal(
    restore({ ...settings, durations: [0, 0] }).durations,
    undefined,
  );
  assert.deepEqual(
    restore({ ...settings, durations: [0.5, 0] }).durations,
    [0.5, 0],
  );
});
test("paired phase, static swatch and brightness", () => {
  const target = hsv(palette[0]);
  assert.deepEqual(wallColor(defaults, palette, 0, target), target);
  assert.equal(rgb(wallColor(settings, palette, 0, target)), palette[1]);
  assert.equal(rgb(wallColor(settings, palette, 2, target)), palette[0]);
  assert.equal(
    rgb(
      wallColor({ ...settings, mode: 1, color: "#fe0000" }, palette, 0, target),
    ),
    palette[1],
  );
  assert.deepEqual(wallFrame(settings, target, true), {
    on: true,
    color: palette[0],
    brightness: 50,
  });
  assert.equal(wallFrame(settings, target, false).on, false);
  assert.equal(wallFrame({ ...settings, level: 0 }, target, true).on, true);
});
const devices = [
  { type: "devices.types.socket", id: "other" },
  {
    id: "lamp",
    name: "Стол",
    type: "devices.types.light",
    capabilities: [
      { type: "devices.capabilities.on_off" },
      {
        type: "devices.capabilities.color_setting",
        parameters: {
          color_model: "rgb",
          temperature_k: { min: 2700, max: 6500 },
        },
      },
      {
        type: "devices.capabilities.range",
        parameters: { instance: "brightness" },
      },
    ],
  },
];
const [lamp] = lamps({ devices });
test("Yandex capabilities and RGB/HSV", () => {
  assert.equal(lamps({ devices }).length, 1);
  assert.equal(
    command(lamp, "color", "#ff0000").devices[0].actions[0].state.value,
    0xff0000,
  );
  assert.deepEqual(
    command({ ...lamp, model: "hsv" }, "color", "#00ff00").devices[0].actions[0]
      .state.value,
    { h: 120, s: 100, v: 100 },
  );
  assert.throws(() => command(lamp, "temperature_k", 6700));
  assert.throws(() => command(lamp, "brightness", 101));
  assert.equal(combined(lamp, { on: false }).devices[0].actions.length, 1);
});
test("Yandex POST uses actions and reads capabilities independently", async () => {
  const type = "devices.capabilities.color_setting";
  let payload;
  await request("test", command(lamp, "color", "#ff0080"), async (_, init) => {
    payload = JSON.parse(String(init?.body));
    return Response.json({
      status: "ok",
      devices: [
        {
          id: "lamp",
          capabilities: [
            {
              type,
              state: { instance: "rgb", action_result: { status: "DONE" } },
            },
          ],
        },
      ],
    });
  });
  assert.deepEqual(payload, {
    devices: [
      {
        id: "lamp",
        actions: [{ type, state: { instance: "rgb", value: 0xff0080 } }],
      },
    ],
  });
});
test("Yandex reports device errors without exposing response text", async () => {
  await assert.rejects(
    request("test", command(lamp, "on", true), async () =>
      Response.json({
        status: "ok",
        devices: [
          {
            id: "lamp",
            error_code: "DEVICE_UNREACHABLE",
            error_message: "secret",
          },
        ],
      }),
    ),
    (e: Error) =>
      e.message.includes("DEVICE_UNREACHABLE") && !e.message.includes("secret"),
  );
});
test("every action needs acknowledgement, errors stay visible", async () => {
  const body = combined(lamp, { on: true, brightness: 50, color: "#fedcba" });
  assert.deepEqual(
    body.devices[0].actions.map(
      (a: { state: { instance: string } }) => a.state.instance,
    ),
    ["on", "rgb", "brightness"],
  );
  const reply = (status: string) => async (url: string) => {
    assert.equal(url, "https://api.iot.yandex.net/v1.0/devices/actions");
    return Response.json({
      status: "ok",
      devices: [
        {
          id: "lamp",
          capabilities: body.devices[0].actions.map(
            (c: { type: string }, i: number) => ({
              type: c.type,
              state: { action_result: { status: i === 2 ? status : "DONE" } },
            }),
          ),
        },
      ],
    });
  };
  assert.equal(
    await request("test", body, reply("DONE") as typeof fetch),
    true,
  );
  await assert.rejects(request("test", body, reply("ERROR") as typeof fetch));
  await assert.rejects(
    request("test", body, async () => new Response(null, { status: 401 })),
    /токен/,
  );
});
test("slow cloud writes coalesce and deduplicate", async () => {
  const seen: unknown[] = [];
  const q = new LampQueue(
    async (r) => {
      seen.push(r.value);
      await new Promise((r) => setTimeout(r, 25));
      return { sent: true };
    },
    () => {},
    5,
  );
  q.put({ op: "sync", value: 1 });
  await new Promise((r) => setTimeout(r, 10));
  for (let i = 2; i <= 20; i++) q.put({ op: "sync", value: i });
  await new Promise((r) => setTimeout(r, 100));
  q.put({ op: "sync", value: 20 });
  await new Promise((r) => setTimeout(r, 15));
  assert.deepEqual(seen, [1, 20]);
  await q.finish();
});
test("duos keep both hues in range and restart smoothly", () => {
  const colors = ["#923aff", "#c2ff35"];
  const duo = { ...settings, mode: 4, pulse: 10 };
  for (let t = 0; t <= 24; t += 0.25) {
    const strip = breathe(colors[0], t);
    const left = wallColor(duo, colors, t, strip);
    for (const [i, target] of [strip, left].entries()) {
      assert.ok(Math.abs(target.h - hsv(colors[i]).h) <= 3.501);
      assert.ok(target.v >= 0.9 && target.v <= 1);
    }
  }
  assert.equal(rgb(breathe(colors[0], 6, 0)), colors[0]);
  assert.equal(rgb(breathe(colors[0], 24)), colors[0]);
  assert.equal(restore(duo).pair?.balance, 40);
  assert.equal(restore({ ...duo, absoluteLamp: true }).pair?.balance, 50);
  assert.equal(
    wallFrame(
      { ...duo, pair: { ...duo.pair, balance: 0 } },
      hsv(colors[1]),
      true,
    ).on,
    false,
  );
});
