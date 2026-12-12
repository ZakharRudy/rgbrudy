const fs = require("node:fs");
const path = require("node:path");
const prefix = "devices.capabilities.";
function lamps(data) {
  if (!Array.isArray(data.devices))
    throw Error("Не удалось получить список устройств");
  return data.devices
    .filter(
      (d) =>
        typeof d.id === "string" &&
        /^devices\.types\.light(?:\.|$)/.test(d.type),
    )
    .map((d) => {
      const caps = d.capabilities || [];
      const power = caps.find((c) => c.type === prefix + "on_off");
      const color = caps.find((c) => c.type === prefix + "color_setting");
      const bright = caps.find(
        (c) =>
          c.type === prefix + "range" &&
          c.parameters?.instance === "brightness",
      );
      const temp = color?.parameters?.temperature_k;
      return {
        id: d.id,
        name: d.name || "Лампа",
        power: !!power,
        on: power?.state?.value,
        brightness: !!bright,
        level: bright?.state?.value,
        model: color?.parameters?.color_model,
        temp:
          temp &&
          Number.isInteger(temp.min) &&
          Number.isInteger(temp.max) &&
          temp.min < temp.max
            ? [temp.min, temp.max]
            : undefined,
      };
    });
}
function command(lamp, kind, value) {
  let type,
    instance = kind;
  if (kind === "on" && lamp.power && typeof value === "boolean")
    type = "on_off";
  if (
    kind === "brightness" &&
    lamp.brightness &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 100
  )
    type = "range";
  if (
    kind === "temperature_k" &&
    lamp.temp &&
    Number.isInteger(value) &&
    value >= lamp.temp[0] &&
    value <= lamp.temp[1]
  )
    type = "color_setting";
  if (
    kind === "color" &&
    ["rgb", "hsv"].includes(lamp.model) &&
    /^#[0-9a-f]{6}$/i.test(value)
  ) {
    type = "color_setting";
    instance = lamp.model;
    if (instance === "rgb") value = parseInt(value.slice(1), 16);
    else {
      const [r, g, b] = value
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16));
      const max = Math.max(r, g, b),
        delta = max - Math.min(r, g, b);
      const h = delta
        ? 60 *
          (max === r
            ? (g - b) / delta
            : max === g
              ? (b - r) / delta + 2
              : (r - g) / delta + 4)
        : 0;
      value = {
        h: (Math.round(h) + 360) % 360,
        s: max ? Math.round((100 * delta) / max) : 0,
        v: Math.round((100 * max) / 255),
      };
    }
  }
  if (!type) throw Error("Эта настройка недоступна для выбранной лампы");
  return {
    devices: [
      {
        id: lamp.id,
        actions: [{ type: prefix + type, state: { instance, value } }],
      },
    ],
  };
}
function combined(lamp, frame) {
  const body = command(lamp, "on", frame.on);
  if (frame.on) {
    for (const [kind, value] of [
      ["color", frame.color],
      ["brightness", frame.brightness],
    ]) {
      body.devices[0].actions.push(
        command(lamp, kind, value).devices[0].actions[0],
      );
    }
  }
  return body;
}
async function request(token, body, transport = fetch) {
  let res;
  try {
    res = await transport(
      "https://api.iot.yandex.net/v1.0/" +
        (body ? "devices/actions" : "user/info"),
      {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    );
  } catch {
    throw Error("Нет ответа от Яндекса. Проверьте интернет и обновите список.");
  }
  if ([401, 403].includes(res.status))
    throw Error(
      "Проверьте токен и разрешения на просмотр и управление умным домом.",
    );
  if (!res.ok)
    throw Error("Ошибка Яндекса (" + res.status + "). Повторите позже.");
  const data = await res.json().catch(() => null);
  if (data?.status !== "ok") throw Error("Яндекс отклонил запрос");
  if (!body) return lamps(data);
  // The write API accepts actions but reports their results in capabilities.
  const [target] = body.devices;
  const device = data.devices?.find((d) => d.id === target.id);
  for (const action of target.actions) {
    const { instance } = action.state;
    const result = device?.capabilities?.find(
      (c) =>
        c.type === action.type &&
        (c.state?.instance == null || c.state.instance === instance),
    )?.state?.action_result;
    if (result?.status !== "DONE") {
      const code =
        result?.error_code ??
        device?.error_code ??
        device?.action_result?.error_code;
      const label = {
        on: "Питание",
        brightness: "Яркость",
        temperature_k: "Белый свет",
        rgb: "Цвет RGB",
        hsv: "Цвет HSV",
      }[instance];
      const detail =
        typeof code === "string" && /^[A-Z_]{2,50}$/.test(code)
          ? "код ошибки " + code
          : result?.status === "ERROR"
            ? "Яндекс отклонил команду"
            : "Яндекс не прислал подтверждение";
      throw Error(
        label + " — " + detail + ". Обновите список ламп и повторите.",
      );
    }
  }
  return true;
}
function register({ app, ipcMain, safeStorage, shell }) {
  const file = path.join(app.getPath("userData"), "yandex.bin");
  let devices = [],
    tail = Promise.resolve();
  ipcMain.handle("lamp", (_, args) => {
    const next = tail.then(() => handle(args));
    tail = next.catch(() => {});
    return next;
  });
  async function handle(args) {
    try {
      const { op, id, token, kind, value } = args;
      if (op === "register" || op === "authorize") {
        if (op === "authorize" && !/^[a-f0-9]{32}$/i.test(id))
          throw Error("Проверьте идентификатор приложения");
        await shell.openExternal(
          op === "register"
            ? "https://oauth.yandex.ru/client/new"
            : "https://oauth.yandex.ru/authorize?response_type=token&client_id=" +
                id,
        );
        return {};
      }
      if (op === "forget") {
        fs.rmSync(file, { force: true });
        devices = [];
        return { devices: [], linked: false };
      }
      if (op === "status") return { linked: fs.existsSync(file) };
      if (process.platform !== "win32" || !safeStorage.isEncryptionAvailable())
        throw Error("Для защиты токена нужна служба шифрования Windows");
      if (op === "link") {
        if (
          typeof token !== "string" ||
          !/^[-a-zA-Z0-9_.~+/=]{12,2048}$/.test(token)
        )
          throw Error("Вставьте только токен доступа Яндекса");
        const list = await request(token);
        fs.writeFileSync(file, safeStorage.encryptString(token));
        devices = list;
        return { devices, linked: true };
      }
      if (!fs.existsSync(file)) throw Error("Сначала подключите Яндекс");
      const secret = safeStorage.decryptString(fs.readFileSync(file));
      if (op === "list") {
        devices = await request(secret);
        return { devices, linked: true };
      }
      if ((op === "sync" || op === "send") && !devices.length)
        devices = await request(secret);
      const lamp = devices.find((d) => d.id === id);
      if (!["send", "sync"].includes(op) || !lamp)
        throw Error("Обновите список ламп");
      await request(
        secret,
        op === "sync" ? combined(lamp, value) : command(lamp, kind, value),
      );
      return { sent: true };
    } catch (err) {
      return {
        error: /^[А-ЯЁ]/.test(err.message)
          ? err.message
          : "Ошибка подключения Яндекса. Попробуйте подключить аккаунт заново.",
      };
    }
  }
}
module.exports = { combined, register, command, lamps, request };
