import { Lamp } from "./Lamp";
import { Lightbulb } from "lucide-react";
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
  Palette,
  Waves,
  X,
  Pencil,
  Check,
  SlidersHorizontal,
  Radio,
  Monitor,
} from "lucide-react";
import { studio as m, compatible } from "./controller";
import { targets, fit, extract } from "./studio";
import { rgb, hsv, calibrate, neutral, timings, type Profile } from "./engine";
import { presets, type Scene } from "./scenes";

import { Art } from "./Art";
import "./style.css";

const speeds = ["Медленно", "Спокойно", "Динамично", "Быстро"];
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
          {value.toLocaleString("ru-RU")}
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
  "Палитра",
  "Лампа Яндекса",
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
  const [fade, hold] = s.durations ?? timings[s.speed];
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
    open(4);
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
          <small>Студия освещения</small>
        </div>
        <div className="space" />
        <button
          className="status"
          title="Лампа Яндекса"
          onClick={() => open(5)}
        >
          <Lightbulb />
          {m.demo || !s.pair
            ? "Лампа"
            : m.wall.error
              ? "Ошибка лампы"
              : s.pair.mode === "same"
                ? "Вместе"
                : "Дополняют"}
        </button>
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
                : m.paused
                  ? "На паузе"
                  : m.connected
                    ? "Сейчас играет"
                    : "Предпросмотр"}
            </div>
            <div className="row">
              <h1>{scene.name}</h1>
              <HeartButton scene={scene} />
            </div>
            <p>{scene.desc}</p>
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
          <div className="current">
            <i />
            {color.toUpperCase()}
          </div>
        </div>
        <div className="controls">
          <div className="modes">
            {[Palette, Waves].map((Icon, i) => (
              <button
                key={i}
                className={s.mode === i + 1 ? "active" : ""}
                onClick={() => {
                  if (s.mode !== i + 1) m.change({ mode: i + 1, color });
                }}
              >
                <Icon />
                {i ? "Переходы" : "Один цвет"}
              </button>
            ))}
          </div>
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
                        className={
                          !s.durations && s.speed === i ? "active" : ""
                        }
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
            ) : (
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
            )}
          </div>
          {s.mode === 2 && (
            <div className="timing">
              <Slider
                label="Смена цвета"
                value={fade}
                min={0.5}
                max={30}
                step={0.5}
                unit=" с"
                set={(v) => m.change({ durations: [v, hold] })}
              />
              <Slider
                label="Пауза на цвете"
                value={hold}
                max={20}
                step={0.5}
                unit=" с"
                set={(v) => m.change({ durations: [fade, v] })}
              />
              <label title="Смешивать два соседних цвета напрямую, без обхода цветового круга">
                <input
                  type="checkbox"
                  checked={!!s.direct}
                  onChange={() => m.change({ direct: !s.direct })}
                />
                Меньше промежуточных оттенков
              </label>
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
          Настроения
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
            {tab !== 4 && (
              <nav>
                {[Radio, Sun, SlidersHorizontal, Monitor].map((Icon, i) => (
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
              {tab === 5 ? (
                <Lamp colors={scene.colors} current={color} demo={m.demo} />
              ) : tab === 4 ? (
                <Editor initial={editing} close={() => open(-1)} />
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
  const { colors } = scene;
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
      <Photo apply={(colors) => patch({ colors })} />
      {colors.map((c, i) => (
        <div className="row" key={i}>
          <Color
            value={c}
            set={(hex) =>
              patch({ colors: colors.map((v, j) => (i === j ? hex : v)) })
            }
          />
          <button
            disabled={colors.length <= 2}
            onClick={() =>
              patch({
                colors: colors.filter((_, j) => i !== j),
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
          })
        }
      >
        Добавить цвет
      </button>
      <Slider
        label="Яркость"
        value={scene.level}
        set={(level) => patch({ level })}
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
              Найти ленту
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
        MR Star · GATT–DEMO. Кнопка питания использует яркость 0. Полное гашение
        требует проверки.
      </small>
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
            <option key={n} value={n}>
              {n === "Default" ? "Основной" : n}
            </option>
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
            {i ? "К отправке" : "Цель"} {rgb(c)} · Оттенок {Math.round(c.h)}°
            Насыщенность {Math.round(c.s * 100)}% Яркость{" "}
            {Math.round(c.v * 100)}%
          </div>
        ))}
      </div>
      <div className="two">
        {global("hue", "Оттенок", -180, 180)}
        {global("sat", "Насыщенность")}
        {global("value", "Яркость")}
        {global("warm", "Теплота", -50, 50)}
        {global("r", "Красный")}
        {global("g", "Зелёный")}
        {global("b", "Синий")}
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
              label={["Δ Оттенок", "Δ Насыщенность", "Δ Яркость"][i]}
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
      <label className="photo">
        Выбрать палитру из фотографии
        <input
          type="file"
          hidden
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
createRoot(document.getElementById("root")!).render(<App />);
