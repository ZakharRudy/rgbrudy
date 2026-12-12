import { studio as m } from "./controller";
import { rgb } from "./engine";
import React, { useEffect, useState } from "react";
import { Power, RefreshCw } from "lucide-react";
type Device = {
  id: string;
  name: string;
  power: boolean;
  on?: boolean;
  level?: number;
  brightness: boolean;
  temp?: number[];
  model?: string;
};
export type LampRequest = {
  op:
    | "status"
    | "register"
    | "authorize"
    | "link"
    | "forget"
    | "list"
    | "send"
    | "sync";
  id?: string;
  token?: string;
  kind?: string;
  value?:
    | number
    | string
    | boolean
    | { on: boolean; color: string; brightness: number };
};
export type LampResult = {
  error?: string;
  linked?: boolean;
  devices?: Device[];
  sent?: boolean;
};
export function Lamp({
  colors,
  current,
  demo,
}: {
  colors: string[];
  current: string;
  demo: boolean;
}) {
  const [linked, link] = useState(false),
    [busy, wait] = useState(false),
    [message, notify] = useState(""),
    [devices, list] = useState<Device[]>([]),
    [id, select] = useState(""),
    [token, secret] = useState(""),
    [client, identify] = useState("");
  const lamp = devices.find((d) => d.id === id);
  function choose(d: Device) {
    select(d.id);
    localStorage.yandexLamp = d.id;
    if (d.brightness) localStorage.lampLevel = String(d.level ?? 60);
    else localStorage.removeItem("lampLevel");
  }
  async function call(args: LampRequest) {
    if (!window.studio || demo) return;
    wait(true);
    notify("");
    try {
      const res = await window.studio.lamp(args);
      if (res.error) {
        notify(res.error);
        return;
      }
      if (res.linked !== undefined) link(res.linked);
      if (res.devices) {
        list(res.devices);
        const device =
          res.devices.find(
            (d) => d.id === (m.s.pair?.id ?? localStorage.yandexLamp),
          ) ?? res.devices[0];
        if (device) choose(device);
        else if (res.linked)
          notify("В аккаунте не найдено ламп. Проверьте «Дом с Алисой».");
      }
      if (res.sent && args.kind === "brightness")
        localStorage.lampLevel = String(args.value);
      if (res.sent) notify("Яндекс подтвердил команду");
      if (args.op === "forget") {
        m.change({ pair: undefined });
        localStorage.removeItem("yandexLamp");
        select("");
      }
      if (args.op === "status" && res.linked) await call({ op: "list" });
    } catch {
      notify("Не удалось связаться с Яндексом");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void call({ op: "status" });
  }, [demo]);
  if (demo || !window.studio)
    return (
      <p>Для управления лампой отключите демо в приложении для Windows.</p>
    );
  return (
    <>
      <small>
        Лампа работает через интернет. В связке настройки ленты управляют обоими
        источниками света. Из-за задержки Яндекса при быстрых переходах лампа
        может пропускать оттенки.
      </small>
      {linked ? (
        <>
          <div className="row">
            {devices.length > 0 && (
              <select
                disabled={busy || !!m.s.pair}
                value={id}
                onChange={(e) =>
                  choose(devices.find((d) => d.id === e.target.value)!)
                }
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            <button disabled={busy} onClick={() => call({ op: "list" })}>
              <RefreshCw />
              Обновить
            </button>
            <button disabled={busy} onClick={() => call({ op: "forget" })}>
              Удалить токен с компьютера
            </button>
          </div>
          {m.s.pair && (
            <button onClick={() => m.change({ pair: undefined })}>
              Разъединить лампу и ленту
            </button>
          )}
          {lamp &&
            lamp.power &&
            lamp.brightness &&
            ["rgb", "hsv"].includes(lamp.model ?? "") &&
            (!m.s.pair || m.s.pair.id === id) && (
              <>
                <b>Свет на левой стене</b>
                <div className="row">
                  {(["same", "next"] as const).map((mode) => (
                    <button
                      key={mode}
                      disabled={busy}
                      className={m.s.pair?.mode === mode ? "active" : ""}
                      onClick={() =>
                        m.change({
                          pair: { id, mode, balance: m.s.pair?.balance ?? 28 },
                        })
                      }
                    >
                      {mode === "same" ? "Вместе" : "Дополняют"}
                    </button>
                  ))}
                </div>
                <small>
                  «Вместе» повторяет цвет ленты. В режиме «Пары» лампа слева
                  получает второй оттенок при выборе «Дополняют». В других
                  режимах «Дополняют» берёт следующий цвет палитры. Выбор режима
                  включает связку и сохраняется после перезапуска.
                </small>
                {m.s.pair && (
                  <>
                    <div className="row">
                      <i style={{ background: rgb(m.wallTarget) }} />
                      Лампа <i style={{ background: current }} />
                      Лента ·{" "}
                      {m.connected
                        ? "Целевые оттенки"
                        : "Ожидание подключения ленты"}
                    </div>
                    <label>
                      Яркость лампы · {m.s.pair.balance}%
                      <input
                        style={{ display: "block", marginTop: 16 }}
                        type="range"
                        min={0}
                        max={100}
                        value={m.s.pair.balance}
                        onChange={(e) =>
                          m.change({
                            pair: { ...m.s.pair!, balance: +e.target.value },
                          })
                        }
                      />
                    </label>
                    {m.wall.error && <small>{m.wall.error}</small>}
                  </>
                )}
              </>
            )}
          {lamp && !m.s.pair && (
            <LampControls
              key={lamp.id}
              lamp={lamp}
              busy={busy}
              colors={colors}
              current={current}
              send={(kind, value) => call({ op: "send", kind, value, id })}
            />
          )}
        </>
      ) : (
        <>
          <b>Подключение «Дома с Алисой»</b>
          <small>
            1. Проверьте, что лампа доступна в «Доме с Алисой». Создайте личное
            приложение Яндекс OAuth для веб-сервисов. Укажите адрес возврата
            https://oauth.yandex.ru/verification_code и права iot:view и
            iot:control.
          </small>
          <button disabled={busy} onClick={() => call({ op: "register" })}>
            Открыть регистрацию приложения в Яндексе
          </button>
          <small>
            2. Вставьте идентификатор приложения (Client ID) и разрешите доступ
            в браузере.
          </small>
          <div className="row">
            <input
              aria-label="Идентификатор приложения"
              placeholder="Идентификатор приложения"
              value={client}
              onChange={(e) => identify(e.target.value.trim())}
            />
            <button
              disabled={busy || !client}
              onClick={() => call({ op: "authorize", id: client })}
            >
              Войти через Яндекс
            </button>
          </div>
          <small>
            3. Вставьте выданный токен доступа. Он даёт доступ к умному дому,
            хранится в зашифрованном виде в Windows и отправляется только
            Яндексу. Никому не передавайте токен.
          </small>
          <div className="row">
            <input
              aria-label="Токен доступа"
              autoComplete="off"
              type="password"
              placeholder="Токен доступа"
              value={token}
              onChange={(e) => secret(e.target.value.trim())}
            />
            <button
              className="primary"
              disabled={!token || busy}
              onClick={() => {
                void call({ op: "link", token });
                secret("");
              }}
            >
              Подключить
            </button>
          </div>
        </>
      )}
      <div role="status">{busy ? "Запрос к Яндексу…" : message}</div>
    </>
  );
}
function LampControls({
  lamp,
  busy,
  colors,
  current,
  send,
}: {
  lamp: Device;
  busy: boolean;
  colors: string[];
  current: string;
  send: (k: string, v: number | boolean | string) => void;
}) {
  const [level, setLevel] = useState(lamp.level ?? 60),
    [temp, setTemp] = useState(lamp.temp?.[0] ?? 2700),
    [color, setColor] = useState(current);
  useEffect(() => {
    setLevel(lamp.level ?? 60);
    setTemp(lamp.temp?.[0] ?? 2700);
  }, [lamp]);
  return (
    <fieldset className="lamp" disabled={busy}>
      {lamp.power && (
        <div className="row">
          <button onClick={() => send("on", true)}>
            <Power />
            Включить
          </button>
          <button onClick={() => send("on", false)}>Выключить</button>
        </div>
      )}
      {lamp.brightness && (
        <div className="row">
          <label>
            Яркость · {level}%
            <input
              type="range"
              min={1}
              max={100}
              value={level}
              onChange={(e) => setLevel(+e.target.value)}
            />
          </label>
          <button onClick={() => send("brightness", level)}>
            Применить яркость
          </button>
        </div>
      )}
      {lamp.temp && (
        <div className="row">
          <label>
            Белый свет · {temp} К
            <input
              type="range"
              min={lamp.temp[0]}
              max={lamp.temp[1]}
              step={1}
              value={temp}
              onChange={(e) => setTemp(+e.target.value)}
            />
          </label>
          <button onClick={() => send("temperature_k", temp)}>
            Применить белый
          </button>
        </div>
      )}
      {["rgb", "hsv"].includes(lamp.model ?? "") && (
        <>
          <b>Цвет лампы</b>
          <div className="row palette">
            {colors.map((c, i) => (
              <button
                key={i}
                title={c}
                style={{
                  background: c,
                  outline: c === color ? "2px solid white" : "",
                }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
          <div className="row">
            <input
              aria-label="Цвет лампы"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
            <button onClick={() => setColor(current)}>Взять цвет ленты</button>
            <button className="primary" onClick={() => send("color", color)}>
              Применить цвет
            </button>
          </div>
        </>
      )}
    </fieldset>
  );
}
