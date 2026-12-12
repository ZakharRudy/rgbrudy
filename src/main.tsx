import React, { useState, useSyncExternalStore, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Leaf,
  Power,
  Settings,
  Bluetooth,
  Heart,
  Pause,
  Play,
  Plus,
  Sun,
  Timer,
  Blend,
  Palette,
  Waves,
  Sparkles,
  X,
  Pencil,
  Check,
  SlidersHorizontal,
  Radio,
  FlaskConical,
  Monitor,
} from "lucide-react";
import { studio as m, compatible } from "./controller";
import {
  targets,
  fit,
  extract,
  positionsFor,
  describe,
  readSnoop,
} from "./studio";
import {
  rgb,
  hsv,
  calibrate,
  decode,
  neutral,
  timings,
  type Profile,
} from "./engine";
import { gradient, presets, modes, type Scene } from "./scenes";
import effects from "./effects.json";
import { Art } from "./Art";
import "./style.css";

const speeds = ["Медленно", "Спокойно", "Динамично"];
function Slider({
  label,
  value,
  set,
  min = 0,
  max = 100,
  step = 1,
  unit = "%",
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  return (
    <label className="slider">
      <span>
        {label}
        <b>
          {value}
          {unit}
        </b>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{
          background:
            "linear-gradient(to right,var(--accent) " +
            ((value - min) * 100) / (max - min) +
            "%,#414642 0)",
        }}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
function Color({ value, set }: { value: string; set: (hex: string) => void }) {
  const [text, edit] = useState(value);
  useEffect(() => edit(value), [value]);
  return (
    <div className="row">
      <input
        aria-label="Цвет"
        type="color"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      <input
        aria-label="HEX"
        className="hex"
        value={text}
        onChange={(e) => {
          const x = e.target.value;
          edit(x);
          if (/^#?[0-9a-f]{6}$/i.test(x)) set("#" + x.slice(-6));
        }}
        onBlur={() => edit(value)}
      />
    </div>
  );
}
function HeartButton({ scene }: { scene: Scene }) {
  return (
    <button
      aria-label="Избранное"
      className="heart"
      onClick={() => m.replace({ ...scene, fav: !scene.fav })}
    >
      <Heart fill={scene.fav ? "currentColor" : "none"} />
    </button>
  );
}
function Choice({
  items,
  value,
  set,
}: {
  items: string[];
  value: number;
  set: (i: number) => void;
}) {
  return (
    <select value={value} onChange={(e) => set(+e.target.value)}>
      {items.map((n, i) => (
        <option value={i} key={i}>
          {n}
        </option>
      ))}
    </select>
  );
}
const tabs = [
  "Устройство",
  "Освещение",
  "Калибровка",
  "Приложение",
  "Protocol Lab",
  "Spatial Effects",
  "Палитра",
];
function App() {
  useSyncExternalStore(m.subscribe, m.snapshot);
  const [tab, open] = useState(-1),
    [fav, filter] = useState(false),
    [vibes, showVibes] = useState(false),
    [editing, edit] = useState(m.scene);
  const { s, scene } = m,
    index = s.scenes.indexOf(scene);
  const color = rgb(m.target);
  const editor = (fresh = false) => {
    edit(
      fresh
        ? {
            ...scene,
            id: crypto.randomUUID(),
            name: "Новая атмосфера",
            desc: "Моя палитра",
            fav: false,
          }
        : scene,
    );
    open(6);
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") open(-1);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <main
      style={
        { "--tone": scene.colors[1], "--current": color } as React.CSSProperties
      }
    >
      <header>
        <div className="logo">
          <Leaf />
        </div>
        <div>
          <strong>
            Rudy<span>Ambient</span>
          </strong>
          <small>Personal Lighting Studio</small>
        </div>
        <div className="space" />
        <button className="status" onClick={() => open(0)}>
          <Bluetooth />
          {m.demo ? "Демо · " : ""}
          {m.demo && m.connected ? "Виртуальная лента" : m.status}
          <i className={m.connected ? "on" : ""} />
        </button>
        <button
          className={"circle " + (m.power ? "lit" : "")}
          title="Питание"
          onClick={() => m.toggle()}
        >
          <Power />
        </button>
        <button className="circle" title="Настройки" onClick={() => open(0)}>
          <Settings />
        </button>
      </header>
      <section className="player">
        <div className="hero">
          <div
            className="art"
            key={scene.id}
            style={{ opacity: m.power ? 0.28 + (0.72 * s.level) / 100 : 0.14 }}
          >
            <Art
              colors={scene.colors}
              index={
                scene.id.startsWith("s")
                  ? Number(scene.id.slice(1))
                  : index + 25
              }
              wide
            />
          </div>
          <div className="wash" />
          {s.mode === 1 && <div className="singleGlow" />}
          <div className="info">
            <div className="eyebrow">
              <span className="bars">ıΙıΙı</span>
              {!m.power
                ? "Свет выключен"
                : m.manual
                  ? "Ручное управление"
                  : s.mode === 0
                    ? "Предпросмотр градиента"
                    : s.mode === 3
                      ? "Встроенные эффекты"
                      : m.paused
                        ? "На паузе"
                        : m.connected
                          ? "Сейчас играет"
                          : "Предпросмотр"}
            </div>
            <div className="row">
              <h1>{s.mode === 3 ? "Effect " + s.effect : scene.name}</h1>
              <HeartButton scene={scene} />
            </div>
            <p>
              {s.mode === 3
                ? effects[s.effect - 1] || "Проверка эффекта"
                : scene.desc}
            </p>
            <div className="row palette">
              {scene.colors.map((c, i) => (
                <button
                  key={i}
                  title={c}
                  style={{ background: c }}
                  onClick={() => m.change({ mode: 1, color: c })}
                />
              ))}
              <button title="Редактировать палитру" onClick={() => editor()}>
                <Pencil />
              </button>
            </div>
          </div>
          {s.mode !== 3 && s.mode !== 0 && (
            <div className="current">
              <i />
              {color.toUpperCase()}
            </div>
          )}
        </div>
        <div className="controls">
          <div className="modes">
            {[Blend, Palette, Waves, Sparkles].map((Icon, i) => (
              <button
                key={i}
                className={s.mode === i ? "active" : ""}
                onClick={() => {
                  if (i === 3) open(5);
                  else if (i !== s.mode || m.manual)
                    m.change({ mode: i, color });
                }}
              >
                <Icon />
                {modes[i]}
              </button>
            ))}
          </div>
          {s.mode === 0 ? (
            <>
              <div className="strip" style={{ background: gradient(scene) }} />
              <div className="row">
                Только предпросмотр · управление сегментами не подтверждено
                <span className="space" />
                <button onClick={() => editor()}>Gradient Studio</button>
              </div>
            </>
          ) : (
            <div className="controlsRow row">
              <Sun />
              <Slider
                label="Яркость"
                value={s.level}
                set={(level) => m.change({ level })}
              />
              <div className="divider" />
              {s.mode === 2 ? (
                <>
                  <Timer />
                  <div className="tempo">
                    <span>Скорость переходов</span>
                    <div className="row">
                      {speeds.map((n, i) => (
                        <button
                          key={n}
                          className={s.speed === i ? "active" : ""}
                          onClick={() => m.change({ speed: i })}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    className="pause"
                    title={m.paused ? "Продолжить" : "Пауза"}
                    onClick={() => m.pause()}
                  >
                    {m.paused ? <Play /> : <Pause />}
                  </button>
                </>
              ) : s.mode === 1 ? (
                <>
                  <Color value={s.color} set={(color) => m.change({ color })} />
                  <Slider
                    label="Насыщенность"
                    value={Math.round(m.target.s * 100)}
                    set={(n) =>
                      m.change({ color: rgb({ ...m.target, s: n / 100 }) })
                    }
                  />
                </>
              ) : (
                <>
                  <Slider
                    label="Скорость эффекта"
                    value={s.rate}
                    set={(rate) => m.change({ rate })}
                  />
                  <button onClick={() => open(5)}>Каталог</button>
                </>
              )}
            </div>
          )}
        </div>
      </section>
      <div className="row collection">
        <h2>Атмосферы</h2>
        <span className="count">{s.scenes.length}</span>
        <div className="space" />
        <button
          className={!fav && !vibes ? "active" : ""}
          onClick={() => {
            filter(false);
            showVibes(false);
          }}
        >
          Все
        </button>
        <button
          className={vibes ? "active" : ""}
          onClick={() => {
            showVibes(true);
            filter(false);
          }}
        >
          Vibes
        </button>
        <button
          className={fav ? "active" : ""}
          onClick={() => {
            filter(true);
            showVibes(false);
          }}
        >
          <Heart /> Избранные
        </button>
        <button className="create" onClick={() => editor(true)}>
          <Plus />
          Создать
        </button>
      </div>
      <div className="grid">
        {s.scenes.map((item, i) =>
          (fav && !item.fav) ||
          (vibes && !/^s(1[5-9]|2[0-4])$/.test(item.id)) ? null : (
            <article key={item.id} className={scene === item ? "selected" : ""}>
              <button className="card" onClick={() => m.select(item)}>
                <Art
                  colors={item.colors}
                  index={
                    item.id.startsWith("s") ? Number(item.id.slice(1)) : i + 25
                  }
                />
                <div className="caption">
                  {item.name}
                  <div className="dots">
                    {item.colors.map((c, j) => (
                      <i key={j} style={{ background: c }} />
                    ))}
                  </div>
                </div>
              </button>
              <HeartButton scene={item} />
              {scene === item && (
                <span className="check">
                  <Check />
                </span>
              )}
            </article>
          ),
        )}
      </div>
      {fav && !s.scenes.some((x) => x.fav) && (
        <p>Нажмите на сердце, чтобы добавить атмосферу.</p>
      )}
      {tab >= 0 && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) open(-1);
          }}
        >
          <section className="modal" role="dialog">
            <div className="row">
              <h2>{tabs[tab]}</h2>
              <div className="space" />
              <button title="Закрыть" onClick={() => open(-1)}>
                <X />
              </button>
            </div>
            {tab !== 6 && (
              <nav>
                {[
                  Radio,
                  Sun,
                  SlidersHorizontal,
                  Monitor,
                  FlaskConical,
                  Sparkles,
                ].map((Icon, i) => (
                  <button
                    key={i}
                    title={tabs[i]}
                    className={tab === i ? "active" : ""}
                    onClick={() => open(i)}
                  >
                    <Icon />
                    {tabs[i]}
                  </button>
                ))}
              </nav>
            )}
            <div className="body">
              {tab === 6 ? (
                <Editor initial={editing} close={() => open(-1)} />
              ) : tab === 5 ? (
                <Effects />
              ) : tab === 4 ? (
                <Lab />
              ) : tab === 2 ? (
                <Calibration />
              ) : (
                <Options tab={tab} />
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
function Editor({ initial, close }: { initial: Scene; close: () => void }) {
  const [scene, set] = useState(initial);
  const patch = (p: Partial<Scene>) => set({ ...scene, ...p });
  const { colors, positions } = scene;
  return (
    <>
      <input
        aria-label="Название"
        maxLength={32}
        value={scene.name}
        onChange={(e) => patch({ name: e.target.value })}
      />
      <input
        aria-label="Описание"
        maxLength={80}
        value={scene.desc}
        onChange={(e) => patch({ desc: e.target.value })}
      />
      <div
        className="strip"
        style={{ background: gradient(scene), opacity: scene.level / 100 }}
      />
      <div className="row">
        Gradient Studio · только на экране
        <Choice
          items={["Плавно", "Сегменты"]}
          value={+scene.segments}
          set={(i) => patch({ segments: !!i })}
        />
      </div>
      <Photo
        apply={(colors) =>
          patch({ colors, positions: positionsFor(colors.length) })
        }
      />
      {colors.map((c, i) => (
        <div className="row" key={i}>
          <Color
            value={c}
            set={(hex) =>
              patch({ colors: colors.map((v, j) => (i === j ? hex : v)) })
            }
          />
          <Slider
            label={"Точка " + (i + 1)}
            value={positions[i]}
            set={(n) =>
              patch({ positions: positions.map((v, j) => (i === j ? n : v)) })
            }
          />
          <button
            disabled={colors.length <= 2}
            onClick={() =>
              patch({
                colors: colors.filter((_, j) => i !== j),
                positions: positions.filter((_, j) => i !== j),
              })
            }
          >
            <X />
          </button>
        </div>
      ))}
      <button
        disabled={colors.length >= 10}
        onClick={() =>
          patch({
            colors: [...colors, "#ffe990"],
            positions: [...positions, 50],
          })
        }
      >
        Добавить точку
      </button>
      <Slider
        label="Яркость"
        value={scene.level}
        set={(level) => patch({ level })}
      />
      <Choice
        items={speeds}
        value={scene.speed}
        set={(speed) =>
          patch({ speed, fade: timings[speed][0], hold: timings[speed][1] })
        }
      />
      <div className="row">
        <button
          onClick={() => set(presets.find((x) => x.id === scene.id) || initial)}
        >
          Сбросить
        </button>
        <button
          className="primary"
          disabled={!scene.name.trim()}
          onClick={() => {
            if (m.s.scenes.some((x) => x.id === scene.id)) m.replace(scene);
            else m.save({ scenes: [...m.s.scenes, scene] });
            m.select(scene);
            close();
          }}
        >
          Сохранить
        </button>
      </div>
    </>
  );
}
function Options({ tab }: { tab: number }) {
  const s = m.s;
  const toggle = (
    key:
      | "login"
      | "hidden"
      | "minimize"
      | "closeTray"
      | "offExit"
      | "restore"
      | "auto",
    label: string,
  ) => (
    <label>
      <input
        type="checkbox"
        checked={s[key]}
        onChange={() => m.save({ [key]: !s[key] })}
      />
      {label}
    </label>
  );
  if (tab === 3)
    return (
      <>
        {toggle("login", "Запуск вместе с Windows (после установки)")}
        {toggle("hidden", "Запуск в трее")}
        {toggle("minimize", "Сворачивать в трей")}
        {toggle("closeTray", "При закрытии оставаться в трее")}
        {toggle("offExit", "Устанавливать яркость 0 при выходе")}
      </>
    );
  if (tab === 1)
    return (
      <>
        {toggle("restore", "Восстанавливать последнюю атмосферу и настройки")}
        <Slider
          label="Начальная яркость"
          value={s.base}
          set={(base) => m.save({ base })}
        />
        Начальная скорость
        <Choice
          items={speeds}
          value={s.baseSpeed}
          set={(baseSpeed) => m.save({ baseSpeed })}
        />
        <Slider
          label="Ограничение яркости"
          value={s.limit}
          set={(limit) => m.change({ limit })}
        />
      </>
    );
  return (
    <>
      <div className="row">
        <Bluetooth />
        {m.demo ? "Демо · " : ""}
        {m.status} {!m.demo && s.address}
        <div className="space" />
        {m.connected ? (
          <button disabled={m.busy} onClick={() => m.disconnect()}>
            Отключить
          </button>
        ) : (
          <>
            <button disabled={m.busy} onClick={() => m.scan()}>
              Поиск BLE
            </button>
            {(s.address || m.demo) && (
              <button disabled={m.busy} onClick={() => m.connect()}>
                Подключить
              </button>
            )}
          </>
        )}
      </div>
      {!m.connected &&
        m.devices.map((d) => (
          <button key={d.id} disabled={m.busy} onClick={() => m.connect(d.id)}>
            {compatible(d) && "★ "}
            {d.name} · {d.id} · {d.services.join(", ")}
          </button>
        ))}
      {toggle("auto", "Подключаться при запуске и после обрыва")}
      <label>
        <input
          disabled={!window.studio || m.busy}
          type="checkbox"
          checked={m.demo}
          onChange={() => m.switchDemo()}
        />
        Демонстрационный режим
      </label>
      {m.demo && window.studio && (
        <small>Изменения в демо не сохраняются после выхода из режима.</small>
      )}
      {m.demo && (
        <button disabled={!m.connected} onClick={() => m.simulate()}>
          Имитировать обрыв связи
        </button>
      )}
      <small>
        MR Star · GATT–DEMO · FFF0 / FFF3 / FFF4. Кнопка питания использует
        яркость 0. Полное гашение требует проверки.
      </small>
      {m.logs.length > 0 && <code>{m.logs[0]}</code>}
    </>
  );
}
const samples = [
  "#ff0000",
  "#00ff00",
  "#0000ff",
  "#ffff00",
  "#00ffff",
  "#ff00ff",
  "#ffffff",
  "#bfff00",
  "#ff8000",
  "#ffb9cf",
];
function Calibration() {
  const { s, profile: p } = m;
  const patch = (part: Partial<Profile>) =>
    m.change({ profiles: { ...s.profiles, [s.profile]: { ...p, ...part } } });
  const [name, set] = useState(""),
    [step, next] = useState(0);
  const target = (color: string) => m.change({ mode: 1, color });
  const { h } = m.target,
    pt = p.points.find((x) => x.h === h) || { h, dh: 0, ds: 0, dv: 0 };
  const global = (
    key: Exclude<keyof Profile, "points" | "enabled">,
    label: string,
    min = 0,
    max = 200,
    step = 1,
  ) => (
    <Slider
      label={label}
      value={p[key]}
      min={min}
      max={max}
      step={step}
      unit=""
      set={(n) => patch({ [key]: n })}
    />
  );
  const [wizard, start] = useState(false);
  if (wizard) return <MatchWizard close={() => start(false)} />;
  return (
    <>
      <button
        className="primary"
        disabled={!m.connected || !m.power || m.busy || !s.limit}
        onClick={() => {
          if (m.manual || s.mode === 0 || s.mode === 3) m.change({ mode: 1 });
          start(true);
        }}
      >
        Откалибровать ленту · 20 цветов
      </button>
      <small>
        Включите свет и подключите ленту. Поправки сохраняются в отдельный
        профиль. Ниже — ручные настройки.
      </small>
      <div className="row">
        <select
          value={s.profile}
          onChange={(e) => m.change({ profile: e.target.value })}
        >
          {Object.keys(s.profiles).map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <input
          placeholder="Новый профиль"
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <button
          disabled={!name.trim() || name in s.profiles}
          onClick={() => {
            m.change({ profile: name, profiles: { ...s.profiles, [name]: p } });
            set("");
          }}
        >
          Копия
        </button>
        <button onClick={() => patch(neutral)}>Сброс</button>
      </div>
      <label>
        <input
          type="checkbox"
          checked={p.enabled}
          onChange={() => patch({ enabled: !p.enabled })}
        />
        Применять коррекцию
      </label>
      <div className="row">
        <Color value={rgb(m.target)} set={target} />
        <button
          onClick={() => {
            target(samples[step]);
            next((step + 1) % 10);
          }}
        >
          Тест {step + 1}/10 <i style={{ background: samples[step] }} />
        </button>
      </div>
      <div className="compare">
        {[m.target, m.output].map((c, i) => (
          <div key={i} style={{ borderLeft: "24px solid " + rgb(c) }}>
            {i ? "К отправке" : "Цель"} {rgb(c)} · H {Math.round(c.h)}° S{" "}
            {Math.round(c.s * 100)}% B {Math.round(c.v * 100)}%
          </div>
        ))}
      </div>
      <div className="two">
        {global("hue", "Hue", -180, 180)}
        {global("sat", "Насыщенность")}
        {global("value", "Яркость")}
        {global("warm", "Теплота", -50, 50)}
        {global("r", "R")}
        {global("g", "G")}
        {global("b", "B")}
        {global("gamma", "Гамма", 0.1, 3, 0.1)}
      </div>
      <Slider
        label="Максимум"
        value={s.limit}
        set={(limit) => m.change({ limit })}
      />
      <b>Точка коррекции · {Math.round(h)}°</b>
      {s.mode !== 1 ? (
        <button onClick={() => target(rgb(m.target))}>
          Зафиксировать текущий цвет
        </button>
      ) : (
        <>
          {(["dh", "ds", "dv"] as const).map((key, i) => (
            <Slider
              key={key}
              label={["Δ Hue", "Δ Saturation", "Δ Brightness"][i]}
              min={i ? -100 : -180}
              max={i ? 100 : 180}
              unit={i ? "%" : "°"}
              value={Math.round(pt[key] * (i ? 100 : 1))}
              set={(v) =>
                patch({
                  points: [
                    ...p.points.filter((x) => x.h !== h),
                    { ...pt, [key]: v / (i ? 100 : 1) },
                  ],
                })
              }
            />
          ))}
        </>
      )}
      {p.points.map((x) => (
        <button
          key={x.h}
          onClick={() => patch({ points: p.points.filter((y) => y !== x) })}
        >
          Удалить поправку {x.h.toFixed(1)}°
        </button>
      ))}
      <small>
        Коррекция оттенков применяется к программным цветам. Точное совпадение с
        экраном не гарантируется.
      </small>
    </>
  );
}
const groups = [
  "Все",
  "Плавные",
  "Разноцветные",
  "Природные",
  "Бегущие",
  "Динамичные",
  "Прочие",
  "Избранные",
];
const group = (i: number) =>
  (i >= 10 && i <= 15) || (i >= 47 && i <= 54)
    ? 1
    : i >= 55 && i <= 75
      ? 3
      : i >= 76 || (i >= 16 && i <= 27)
        ? 4
        : i <= 3
          ? 2
          : i <= 9
            ? 5
            : 6;
function Effects() {
  const { s } = m;
  const [id, pick] = useState(s.effect),
    [category, choose] = useState(0);
  const note = s.notes[id] || {};
  const edit = (k: string, v: string) =>
    m.save({ notes: { ...s.notes, [id]: { ...note, [k]: v } } });
  return (
    <>
      <small>
        Предварительный каталог 1–117. Возможны вспышки, особенно 7–9. Нулевая
        скорость не останавливает движение. Запуск только вручную.
      </small>
      <Choice items={groups} value={category} set={choose} />
      <select size={6} value={id} onChange={(e) => pick(+e.target.value)}>
        {effects.map((name, i) => {
          const n = i + 1,
            x = s.notes[n];
          return (
            (!category ||
              (category === 7 ? x?.fav === "1" : category === group(n))) && (
              <option key={n} value={n}>
                {n} · {x?.name || name} {x?.fav === "1" ? "♥" : ""}
              </option>
            )
          );
        })}
      </select>
      <div className="row">
        <button disabled={id <= 1} onClick={() => pick(id - 1)}>
          −
        </button>
        <input
          type="number"
          min={1}
          max={117}
          value={id}
          onChange={(e) =>
            pick(Math.min(117, Math.max(1, Math.floor(+e.target.value))))
          }
        />
        <button disabled={id >= 117} onClick={() => pick(id + 1)}>
          +
        </button>
        <button onClick={() => edit("fav", note.fav === "1" ? "0" : "1")}>
          <Heart fill={note.fav === "1" ? "currentColor" : "none"} />
        </button>
        <button
          className="primary"
          disabled={!m.connected || !m.power}
          onClick={() => m.play(id)}
        >
          Запустить №{id}
        </button>
      </div>
      <Slider
        label="Скорость активного эффекта"
        value={s.rate}
        set={(rate) => m.change({ rate })}
      />
      <Slider
        label="Яркость"
        value={s.level}
        set={(level) => m.change({ level })}
      />
      <div className="two">
        {[
          "name",
          "Палитра",
          "Минимальная скорость",
          "Результат проверки",
          "Комментарии",
        ].map((k) => (
          <input
            key={k}
            placeholder={k === "name" ? "Название" : k}
            value={note[k] || ""}
            onChange={(e) => edit(k, e.target.value)}
          />
        ))}
        {["Пространственный", "Движение", "Мигание", "Остановка"].map((k) => (
          <label key={k}>
            {k}{" "}
            <Choice
              items={["?", "Да", "Нет"]}
              value={+(note[k] || 0)}
              set={(i) => edit(k, String(i))}
            />
          </label>
        ))}
      </div>
    </>
  );
}
function Lab() {
  const [hex, set] = useState("BC040600500352000055"),
    [mode, choose] = useState(0);
  const [topic, study] = useState(0);
  const notes = m.s.notes.research || {};
  return (
    <>
      <Slider
        label={"Частота BLE · сейчас до " + m.queue.hz}
        value={m.s.hz}
        min={2}
        max={20}
        unit=" Гц"
        set={(hz) => m.change({ hz })}
      />
      <details>
        <summary>
          BLE Inspector · FFF4 {m.services.length ? "подписка активна" : ""}
        </summary>
        {m.devices.map((d) => (
          <p key={d.id}>
            {d.name} {d.id}
          </p>
        ))}
        {m.services.map((s, i) => (
          <pre key={i}>
            {s.uuid}
            {s.chars.map((c) => "\n → " + c.uuid + " " + c.props.join(", "))}
          </pre>
        ))}
      </details>
      <b>HEX Terminal</b>
      <div className="row">
        <input value={hex} onChange={(e) => set(e.target.value)} />
        <Choice
          items={["auto", "write", "write-without-response"]}
          value={mode}
          set={choose}
        />
        <button
          disabled={!m.connected || m.busy}
          onClick={() =>
            m.raw(hex, ["auto", "write", "write-without-response"][mode])
          }
        >
          Отправить
        </button>
      </div>
      <Research hex={hex} set={set} />
      <div className="row">
        {["BC01010155", "BC01010055"].map((x) => (
          <button key={x} onClick={() => set(x)}>
            {x}
          </button>
        ))}
        Питание · не проверено
      </div>
      <small>
        Ручная запись приостанавливает автоматику и обходит ограничение яркости.
        Для возврата выберите режим.
      </small>
      <details>
        <summary>Protocol Research</summary>
        <Choice
          items={[
            "Палитры",
            "Сегменты",
            "Отдельные LED",
            "Статический градиент",
            "Остановка анимации",
            "Загрузка эффектов",
          ]}
          value={topic}
          set={study}
        />
        <textarea
          placeholder="Гипотеза, команда и результат ручной проверки"
          value={notes[topic] || ""}
          onChange={(e) =>
            m.save({
              notes: {
                ...m.s.notes,
                research: { ...notes, [topic]: e.target.value },
              },
            })
          }
        />
      </details>
      <div className="row">
        Журнал
        <button
          onClick={() => navigator.clipboard.writeText(m.logs.join("\n"))}
        >
          Копировать
        </button>
      </div>
      <pre>{m.logs.join("\n")}</pre>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

function MatchWizard({ close }: { close: () => void }) {
  const [index, step] = useState(0);
  const [points, edit] = useState(() =>
    targets.map((c) => ({ h: hsv(c).h, dh: 0, ds: 0, dv: 0 })),
  );
  const color = targets[index],
    point = points[index];
  const level = Math.min(m.s.limit, 80);
  const ready = m.power && m.connected && !m.busy && level > 0;
  useEffect(() => {
    if (!ready) return;
    m.match = calibrate(
      hsv(color),
      { ...neutral, points: [point] },
      level,
      m.s.limit,
    );
    m.run();
  }, [point, color, ready, level]);
  useEffect(
    () => () => {
      m.match = undefined;
      m.queue.clear();
      m.run();
    },
    [],
  );
  const finish = () => {
    let n = 1;
    while ("Лента " + n in m.s.profiles) n++;
    const name = "Лента " + n;
    m.save({
      profile: name,
      profiles: { ...m.s.profiles, [name]: fit(points) },
    });
    close();
  };
  return (
    <>
      <div className="row">
        <b>Сопоставление · {index + 1} / 20</b>
        <div className="space" />
        <button onClick={close}>Отменить</button>
      </div>
      <progress
        max={20}
        value={index + 1}
        style={{ width: "100%", accentColor: "var(--accent)" }}
      />
      <div style={{ background: color, height: 132, borderRadius: 18 }} />
      <small>
        Эталон {color.toUpperCase()} остаётся неизменным. Подстройте свет ленты
        до визуального совпадения. Если оттенок уже подходит, нажмите
        «Совпадает». Яркость сравнения {level}%. После 20 шагов появится новый
        профиль.
      </small>
      {!ready && (
        <b>Нужно подключение, включённый свет и ненулевой лимит яркости.</b>
      )}
      {(["dh", "ds", "dv"] as const).map((key, i) => (
        <Slider
          key={key}
          label={["Оттенок ленты", "Насыщенность", "Светлее / темнее"][i]}
          min={[-90, -73, -79][i]}
          max={[90, 26, 20][i]}
          value={Math.round(point[key] * (i ? 100 : 1))}
          unit={i ? "%" : "°"}
          set={(x) =>
            edit(
              points.map((p, j) =>
                j === index ? { ...p, [key]: x / (i ? 100 : 1) } : p,
              ),
            )
          }
        />
      ))}
      <div className="row">
        <button disabled={!index} onClick={() => step(index - 1)}>
          Назад
        </button>
        <button
          disabled={!ready}
          className="primary"
          onClick={() => (index === 19 ? finish() : step(index + 1))}
        >
          {index === 19 ? "Сохранить профиль" : "Совпадает →"}
        </button>
      </div>
    </>
  );
}
function Photo({ apply }: { apply: (colors: string[]) => void }) {
  const [error, msg] = useState("");
  return (
    <>
      <label>
        Палитра из фото{" "}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              const img = await createImageBitmap(file, {
                resizeWidth: 128,
                resizeHeight: 128,
              });
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 128;
              const ctx = canvas.getContext("2d")!;
              ctx.drawImage(img, 0, 0);
              img.close();
              apply(extract(ctx.getImageData(0, 0, 128, 128).data));
              msg("");
            } catch {
              msg("Не удалось выделить палитру. Попробуйте другое фото.");
            }
          }}
        />
      </label>
      {error && <small>{error}</small>}
    </>
  );
}
function Research({ hex, set }: { hex: string; set: (x: string) => void }) {
  const [report, show] = useState("");
  const [note, write] = useState("");
  const notes = m.s.notes.trials || {};
  let detail = "",
    key = "";
  try {
    detail = describe(hex);
    key = decode(hex).hex;
  } catch {
    detail = "Проверьте BC, длину, данные и 55";
  }
  return (
    <>
      <small>{detail}</small>
      <details>
        <summary>Исследование адресации · журнал проб</summary>
        <p>
          Проба A · сохранится ли рисунок при смене оттенка? Выберите шаг,
          нажмите «Отправить» и подтвердите. Возможны вспышки. Проверьте каждый
          шаг отдельно.
        </p>
        <div className="row">
          {["BC0602000E55", "BC08010055", "BC0406012C03E8000055"].map(
            (x, i) => (
              <button
                key={x}
                className={key === x ? "active" : ""}
                onClick={() => set(x)}
              >
                {["1 · Эффект 14", "2 · Скорость 0", "3 · Пурпурный"][i]}
              </button>
            ),
          )}
        </div>
        <small>
          После шага 3 проверьте, остались ли разные цвета одновременно. Если
          вся лента стала пурпурной, команда 04 переключает режим. Этот тест не
          адресует отдельные LED.
        </small>
        <p>
          Вставьте одну команду в HEX Terminal. Отправка только по кнопке. После
          проверки опишите, какие участки изменились.
        </p>
        <textarea
          placeholder="Начало, середина, конец, движение…"
          value={note}
          onChange={(e) => write(e.target.value)}
        />
        <button
          disabled={!key || !note.trim()}
          onClick={() => {
            m.save({
              notes: { ...m.s.notes, trials: { ...notes, [key]: note } },
            });
            write("");
          }}
        >
          Записать наблюдение
        </button>
        {Object.entries(notes).map(([packet, result]) => (
          <button
            style={{ overflowWrap: "anywhere" }}
            key={packet}
            onClick={() => {
              set(packet);
              write(result);
            }}
          >
            {packet} · {result}
          </button>
        ))}
        <p>
          Импорт собственного Android btsnoop_hci.log. Локально, без отправки
          команд. Показаны исходящие записи BC всех соединений, handle не равен
          адресу светодиода.
        </p>
        <input
          type="file"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              if (f.size > 64 * 1024 * 1024) throw Error("Максимум 64 МБ");
              show(readSnoop(await f.arrayBuffer()));
            } catch (err) {
              show(String(err));
            }
          }}
        />
        {report && <pre>{report}</pre>}
      </details>
    </>
  );
}
