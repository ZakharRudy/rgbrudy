const {
  app,
  BrowserWindow,
  Tray,
  nativeImage,
  Menu,
  ipcMain,
  powerMonitor,
  dialog,
} = require("electron");
const path = require("node:path"),
  { spawn } = require("node:child_process"),
  storage = require("./storage.cjs");
const file = path.join(app.getPath("userData"), "settings.json");
let win,
  tray,
  child,
  pending,
  exiting = false,
  settings = storage.load(file) || {};
function send(data) {
  if (win && !win.isDestroyed()) win.webContents.send("event", data);
}
function settle(msg) {
  if (!pending) return;
  clearTimeout(pending.timer);
  const { resolve, reject } = pending;
  pending = null;
  if (msg.error) reject(Error(msg.error));
  else resolve(msg.result);
}
function launch() {
  const root = app.isPackaged
    ? process.resourcesPath
    : path.join(__dirname, "..");
  const python = app.isPackaged
    ? path.join(root, "runtime/tools/python.exe")
    : "python";
  const proc = spawn(python, ["-I", "-u", path.join(root, "desktop/ble.py")], {
    windowsHide: true,
  });
  child = proc;
  require("node:readline")
    .createInterface({ input: proc.stdout })
    .on("line", (line) => {
      if (child !== proc) return;
      try {
        const msg = JSON.parse(line);
        if (msg.rx || msg.lost) send(msg);
        else settle(msg);
      } catch {
        send({ error: "BLE JSON" });
      }
    });
  proc.stderr.on("data", (data) => send({ error: String(data).slice(-600) }));
  function fail(error) {
    if (child === proc) {
      child = null;
      settle({ error: String(error) });
      send({ lost: true });
    }
  }
  proc.on("error", fail);
  proc.stdin.on("error", fail);
  proc.on("exit", (code) => fail("BLE process " + code));
}
function request(req) {
  if (pending) throw Error("BLE busy");
  if (!child) launch();
  return new Promise((resolve, reject) => {
    pending = {
      resolve,
      reject,
      timer: setTimeout(
        () => {
          child?.kill();
          settle({ error: "BLE timeout" });
        },
        req.op === "connect" ? 40000 : 12000,
      ),
    };
    child.stdin.write(JSON.stringify(req) + "\n");
  });
}
ipcMain.handle("ble", async (_, req) => {
  if (!["connect", "close", "scan", "write"].includes(req?.op))
    throw Error("Operation");
  if (req.op === "connect" && !/^([a-f0-9]{2}:){5}[a-f0-9]{2}$/i.test(req.id))
    throw Error("Address");
  if (req.op === "close" && !child) return true;
  if (req.op === "write") {
    if (
      !/^(?:[0-9A-F]{2}){1,259}$/.test(req.hex) ||
      !["auto", "write", "write-without-response"].includes(req.mode)
    )
      throw Error("HEX");
    const value = parseInt(req.hex.slice(6, 10), 16);
    const safe =
      (/^BC0406........000055$/.test(req.hex) &&
        value <= 359 &&
        parseInt(req.hex.slice(10, 14), 16) <= 1000) ||
      (/^BC0502....55$/.test(req.hex) && value <= 1000) ||
      (/^BC0602....55$/.test(req.hex) && value >= 1 && value <= 117) ||
      (/^BC0801..55$/.test(req.hex) &&
        parseInt(req.hex.slice(6, 8), 16) <= 100);
    if (req.manual || !safe) {
      const { response } = await dialog.showMessageBox(win, {
        type: "warning",
        message: "Отправить " + req.hex + "?",
        detail:
          "Команда может изменить конфигурацию, прошивку или сбросить устройство. Проверьте назначение.",
        buttons: ["Отмена", "Отправить"],
        cancelId: 0,
        defaultId: 0,
      });
      if (response !== 1) return false;
    }
  }
  return request(req);
});
function show() {
  win.show();
  if (win.isMinimized()) win.restore();
  win.focus();
}
function menu() {
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "RudyAmbient", click: show },
      { label: "Питание", click: () => send({ action: "power" }) },
      { label: "Пауза / Продолжить", click: () => send({ action: "pause" }) },
      ...(Array.isArray(settings.scenes)
        ? settings.scenes
            .filter((s) => s?.fav && typeof s.name === "string")
            .map((s) => ({ label: s.name, click: () => send({ scene: s.id }) }))
        : []),
      { label: "Выход", click: () => app.quit() },
    ]),
  );
}
ipcMain.on("load", (e) => (e.returnValue = settings));
ipcMain.handle("save", (_, data) => {
  storage.save(file, data);
  if (
    process.platform === "win32" &&
    app.isPackaged &&
    data.login !== settings.login
  )
    app.setLoginItemSettings({ openAtLogin: !!data.login });
  settings = data;
  menu();
});
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => win && show());
  app.whenReady().then(() => {
    win = new BrowserWindow({
      width: 1360,
      height: 940,
      minWidth: 930,
      minHeight: 700,
      show: settings.hidden !== true,
      backgroundColor: "#111412",
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.removeMenu();
    tray = new Tray(
      nativeImage.createFromPath(path.join(__dirname, "../dist/leaf.png")),
    );
    tray.setToolTip("RudyAmbient");
    tray.on("click", show);
    menu();
    win.on("minimize", () => {
      if (settings.minimize) win.hide();
    });
    win.on("close", (e) => {
      if (!exiting) {
        e.preventDefault();
        if (settings.closeTray !== false) win.hide();
        else app.quit();
      }
    });
    powerMonitor.on("resume", () => send({ action: "resume" }));
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  });
  function finish() {
    child?.kill();
    app.exit();
  }
  ipcMain.on("done", () => {
    if (exiting) finish();
  });
  app.on("before-quit", (e) => {
    if (!win) return;
    e.preventDefault();
    if (!exiting) {
      exiting = true;
      send({ action: "exit" });
      setTimeout(finish, 5500);
    }
  });
}
