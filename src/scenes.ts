import { neutral, timings, type Profile } from "./engine";
const translated = [
  "Ботаника",
  "Мшистый лес",
  "Сад радости",
  "Персиковый закат",
  "Тёплый лес",
  "Вечерние мечты",
  "Тропический сон",
  "Золотой час",
  "Весеннее цветение",
  "Ретрорай",
  "Утро с матча",
  "Лавандовый закат",
  "Коралловый риф",
  "Осенний мох",
  "Сад светлячков",
  "Конфетный лофт",
  "Кино в пастельных тонах",
  "Цветущие холмы",
  "Солнечный лофт",
  "Светящиеся листья",
  "Томатный клуб",
  "Лунная поляна",
  "Медовые соты",
  "Персиковый фонарь",
  "Мох и мята",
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
  ["Ультрафиолет", "923AFF C2FF35", "Фиолетовый контур и лайм на листьях", 64],
  [
    "Лайм и манго",
    "B3FF36 FF7826",
    "Лайм над экраном и спелый мандарин слева",
    52,
  ],
  ["Ночная оранжерея", "524AFF 22FFA0", "Ирис и светящаяся мята", 58],
  ["Маракуйя", "FF4C87 FFC137", "Малиновый неон и медовая дымка", 54],
  ["Сакура и лёд", "FF9DC8 69FFE3", "Пастельная сакура и мятное стекло", 44],
  [
    "Сумерки в тропиках",
    "19DBFF FF6843",
    "Голубая волна и закатный коралл",
    50,
  ],
  ["Лава и мох", "FF6232 D5FA44", "Янтарное свечение и лимонная зелень", 47],
  ["Сиреневый пломбир", "BE9CFF FFBD88", "Лаванда и абрикосовый свет", 42],
  ["Папоротник", "31FF96 FA53CA", "Изумрудный контур и розовая орхидея", 48],
  ["Глубокий океан", "3965FF FFA234", "Кобальт и тёплый янтарь", 60],
  ["Гуава", "FF4770 57FFA9", "Арбузный сорбет и свежая мята", 50],
  ["Медовый вечер", "FFAD62 FF608F", "Тёплый янтарь и розовый отблеск", 38],
].map(([name, pal, desc, level], i) => ({
  id: "s" + i,
  name: translated[i] ?? String(name),
  originalName: String(name),
  desc: String(desc),
  level: Number(level),
  colors: String(pal)
    .split(" ")
    .map((c) => "#" + c),
  fav: false,
}));
export const isDuo = (id: string) => /^s(2[5-9]|3[0-6])$/.test(id);
export type Scene = (typeof presets)[number];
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
};
export type Settings = typeof defaults & {
  pulse?: number;
  absoluteLamp?: boolean;
  durations?: number[];
  direct?: boolean;
  pair?: import("./pair").Pairing;
};
function validTiming(t: number[] | undefined) {
  return (
    Array.isArray(t) &&
    t.length === 2 &&
    t[0] >= 0.5 &&
    t[0] <= 30 &&
    t[1] >= 0 &&
    t[1] <= 20 &&
    t.every(Number.isFinite)
  );
}
function valid(raw: Settings) {
  const within = (n: number, min: number, max: number) =>
    Number.isFinite(n) && n >= min && n <= max;
  const hex = (c: string) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
  return (
    raw.version === 1 &&
    Object.entries(defaults).every(
      ([k, v]) => typeof raw[k as keyof Settings] === typeof v,
    ) &&
    [raw.level, raw.base, raw.limit].every(
      (n) => Number.isInteger(n) && within(n, 0, 100),
    ) &&
    within(raw.hz, 2, 20) &&
    [0, 1, 2, 3, 4].includes(raw.mode) &&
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
        Number.isInteger(s.level) &&
        within(s.level, 0, 100),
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
    )
  );
}
export function restore(raw: Settings): Settings {
  try {
    if (!valid(raw)) return defaults;
    const missing = presets.filter(
      (p) => !raw.scenes.some((s) => s.id === p.id),
    );
    const scenes = [...raw.scenes, ...missing].map((scene) => {
      const stock = presets.find((p) => p.id === scene.id);
      return stock && stock.originalName === scene.name
        ? { ...scene, name: stock.name }
        : scene;
    });
    const state: Settings = {
      ...defaults,
      ...raw,
      mode: raw.mode === 4 ? 4 : raw.mode === 1 ? 1 : 2,
      pulse:
        typeof raw.pulse === "number" && raw.pulse >= 0 && raw.pulse <= 20
          ? raw.pulse
          : 10,
      absoluteLamp: true,
      scenes,
      durations:
        raw.restore && validTiming(raw.durations) ? raw.durations : undefined,
      direct: raw.direct === true,
      pair:
        raw.pair &&
        typeof raw.pair.id === "string" &&
        ["same", "next"].includes(raw.pair.mode) &&
        Number.isInteger(raw.pair.balance) &&
        raw.pair.balance >= 0 &&
        raw.pair.balance <= 100
          ? {
              ...raw.pair,
              balance:
                raw.absoluteLamp === true
                  ? raw.pair.balance
                  : Math.round((raw.level * raw.pair.balance) / 100),
            }
          : undefined,
    };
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
