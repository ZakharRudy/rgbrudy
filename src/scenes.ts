import { neutral, timings, type Profile } from "./engine";
export const modes = [
  "Gradient",
  "Single Color",
  "Transitions",
  "Spatial Effects",
];
export const presets = [
  [
    "Botanical",
    "426B45 94B96B F4D383 E9A34B",
    "Свежая зелень и мягкий свет солнца",
    75,
  ],
  [
    "Moss Forest",
    "315C36 628C38 A8BD52 DBC775",
    "Прохлада мха в глубине леса",
    62,
  ],
  [
    "Dopamine Garden",
    "A9D93B FFBC42 FF773D EC70A6",
    "Сочный лайм и яркие лепестки",
    85,
  ],
  [
    "Peach Sunset",
    "F39BA4 FFB899 FFDA9C D98BB7",
    "Нежный персиковый закат",
    68,
  ],
  [
    "Warm Forest",
    "245D4B 619C68 C1D18B F3C078",
    "Тёплые лучи между деревьями",
    70,
  ],
  ["Dreamy Evening", "D69BBF B39BDD 91BFDB F1B39B", "Сиреневые сумерки", 55],
  [
    "Tropical Dream",
    "36BFA1 8BD450 FFC85C FF896E",
    "Бирюзовая вода и спелое манго",
    80,
  ],
  [
    "Golden Hour",
    "FFD27A FFA94D EF7939 D95D4C",
    "Золотой свет уходящего дня",
    64,
  ],
  ["Spring Bloom", "B9DA75 F3D96B F3A7C0 B6A1E2", "Цветущий весенний сад", 77],
  [
    "Retro Paradise",
    "FF7948 FFB347 F080AD 69CFC3",
    "Яркий коралл у кромки воды",
    83,
  ],
  [
    "Matcha Morning",
    "718F45 A9C675 D6DF9D F7D99C",
    "Спокойное чайное утро",
    72,
  ],
  [
    "Lavender Sunset",
    "9E8ADB D09BCB F3B39B FFC578",
    "Лавандовое поле на закате",
    59,
  ],
  [
    "Coral Reef",
    "41C6BA 79D8CE FFA28A FF716E",
    "Кораллы в прозрачной лагуне",
    82,
  ],
  [
    "Autumn Moss",
    "536A36 9BA64D D6A74C E57D3B",
    "Лесная тропа под осенней листвой",
    61,
  ],
  [
    "Firefly Garden",
    "38694D 76A64B D6C95C FFC66D",
    "Огоньки светлячков в траве",
    50,
  ],
].map(([name, pal, desc, level], i) => ({
  id: "s" + i,
  name: String(name),
  desc: String(desc),
  level: Number(level),
  colors: String(pal)
    .split(" ")
    .map((c) => "#" + c),
  positions: [0, 33, 67, 100],
  segments: false,
  fav: false,
  speed: 0,
  modes: modes.slice(0, 3),
  fade: timings[0][0],
  hold: timings[0][1],
}));
export type Scene = (typeof presets)[number];
export function gradient(s: Scene) {
  const stops = s.colors
    .map((c, i) => ({ c, x: s.positions[i] }))
    .sort((a, b) => a.x - b.x);
  return (
    "linear-gradient(90deg," +
    stops
      .map(
        ({ c, x }, i) =>
          c +
          " " +
          x +
          "%" +
          (s.segments ? " " + (stops[i + 1]?.x ?? 100) + "%" : ""),
      )
      .join(",") +
    ")"
  );
}
export const defaults = {
  version: 1,
  scenes: presets,
  id: "s0",
  mode: 2,
  color: "#426B45",
  level: 75,
  speed: 0,
  limit: 100,
  auto: true,
  address: "",
  restore: true,
  base: 75,
  baseSpeed: 0,
  login: false,
  hidden: false,
  minimize: false,
  closeTray: true,
  offExit: false,
  hz: 10,
  profiles: { Default: neutral } as Record<string, Profile>,
  profile: "Default",
  notes: {} as Record<string, Record<string, string>>,
  effect: 10,
  rate: 10,
};
export type Settings = typeof defaults;
function valid(raw: Settings) {
  const within = (n: number, min: number, max: number) =>
    Number.isFinite(n) && n >= min && n <= max;
  const hex = (c: string) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
  return (
    raw.version === 1 &&
    Object.entries(defaults).every(
      ([k, v]) => typeof raw[k as keyof Settings] === typeof v,
    ) &&
    [raw.level, raw.base, raw.limit, raw.rate].every(
      (n) => Number.isInteger(n) && within(n, 0, 100),
    ) &&
    within(raw.hz, 2, 20) &&
    Number.isInteger(raw.effect) &&
    within(raw.effect, 1, 117) &&
    !!modes[raw.mode] &&
    !!timings[raw.speed] &&
    !!timings[raw.baseSpeed] &&
    hex(raw.color) &&
    (!raw.address || /^([a-f0-9]{2}:){5}[a-f0-9]{2}$/i.test(raw.address)) &&
    raw.scenes.some((s) => s.id === raw.id) &&
    raw.scenes.every(
      (s) =>
        typeof s.name === "string" &&
        typeof s.id === "string" &&
        typeof s.desc === "string" &&
        within(s.colors.length, 2, 10) &&
        s.colors.every(hex) &&
        s.positions.length === s.colors.length &&
        s.positions.every((n) => within(n, 0, 100)) &&
        Number.isInteger(s.level) &&
        within(s.level, 0, 100) &&
        !!timings[s.speed],
    ) &&
    Object.hasOwn(raw.profiles, raw.profile) &&
    Object.values(raw.profiles).every(
      (p) =>
        typeof p.enabled === "boolean" &&
        [p.hue, p.sat, p.value, p.r, p.g, p.b, p.gamma, p.warm].every(
          Number.isFinite,
        ) &&
        p.gamma > 0 &&
        p.points.every((x) => [x.h, x.dh, x.ds, x.dv].every(Number.isFinite)),
    ) &&
    Object.values(raw.notes).every((n) =>
      Object.values(n).every((v) => typeof v === "string"),
    )
  );
}
export function restore(raw: Settings): Settings {
  try {
    if (!valid(raw)) return defaults;
    const state = { ...defaults, ...raw };
    return {
      ...state,
      ...(!state.restore
        ? {
            id: state.scenes[0].id,
            level: state.base,
            speed: state.baseSpeed,
            mode: 2,
            color: state.scenes[0].colors[0],
          }
        : {}),
    };
  } catch {
    return defaults;
  }
}
