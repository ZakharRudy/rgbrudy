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
  [
    "Bubble Loft",
    "FF8822 FFBE19 C4EA39 17CAE8 9240FC FF63AC",
    "Мандариновый диван, розовый пуф и яркий лайм",
    82,
  ],
  [
    "Candy Cinema",
    "FF5740 FF9481 FFA2C4 B580F1 23CFFF 19EFCA",
    "Коралловый свет и бирюзовое сияние экрана",
    76,
  ],
  [
    "Rolling Fields",
    "115849 27994D 98C542 38B7DC 234EC9 A58AEF",
    "Мох, кобальтовые тени и сиреневые поля",
    80,
  ],
  [
    "Sunlit Loft",
    "FF8536 FFD78A D4DF67 88AD29 087955 235ED9",
    "Солнечный лофт с ковром из мха и синим акцентом",
    81,
  ],
  [
    "Neon Leaves",
    "00DE82 15EBDD 1AB4FF 8561FF ED68EB FF7644",
    "Светящиеся листья в сумерках",
    66,
  ],
  [
    "Tomato Club",
    "B8152E F33C25 FF7536 FFBE63 FF8886 EE4477",
    "Томатный красный, тёплый апельсин и клубника",
    64,
  ],
  [
    "Moon Meadow",
    "253487 3965DE 5AABFC B991FA DC68CD 7B40C9",
    "Бархатные холмы в лунном свете",
    65,
  ],
  [
    "Honeycomb",
    "FE5236 FF8D18 FFC631 24E479 00D1DD 317FFF",
    "Янтарные соты, мята и ледяной синий",
    70,
  ],
  [
    "Peach Lantern",
    "FF8D70 FFB38B FFD994 FFA2AE FA77B6 BF72DD",
    "Розовый фонарь и мягкий свет потолка",
    58,
  ],
  [
    "Moss & Mint",
    "126845 63A634 AFCF3D FFD45C 56E1B7 09BDC6",
    "Лаймовая трава, золотые блики и мятное стекло",
    75,
  ],
].map(([name, pal, desc, level], i) => ({
  id: "s" + i,
  name: String(name),
  desc: String(desc),
  level: Number(level),
  colors: String(pal)
    .split(" ")
    .map((c) => "#" + c),
  positions: i >= 15 ? [0, 20, 40, 60, 80, 100] : [0, 33, 67, 100],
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
    const missing = presets.filter(
      (p) => !raw.scenes.some((s) => s.id === p.id),
    );
    const state = { ...defaults, ...raw, scenes: [...raw.scenes, ...missing] };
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
