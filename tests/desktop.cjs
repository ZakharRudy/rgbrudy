const { _electron } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ambient-test-"));
  const app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH || require("electron"),
    args: [
      ...(process.env.CI_XVFB ? ["--no-sandbox", "--disable-gpu"] : []),
      "--user-data-dir=" + dir,
      path.resolve(__dirname, ".."),
    ],
    timeout: 15000,
  });
  try {
    const page = await app.firstWindow();
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.setDefaultTimeout(6000);
    const click = (selector) => page.locator(selector).first().click();
    const close = () => page.keyboard.press("Escape");
    await page.waitForSelector("article");
    assert.equal(await page.locator("article").count(), 37);
    assert.deepEqual(
      await page.evaluate(() => [typeof window.studio, typeof window.require]),
      ["object", "undefined"],
    );
    await click("text=Настроения");
    assert.equal(await page.locator("article").count(), 10);
    await click("button:text-is('Все')");
    await click("article:nth-child(2) .card");
    await click(".info .heart");
    await page.reload();
    await page.waitForSelector("article");
    assert.equal(await page.locator("h1").innerText(), "Мшистый лес");
    await click(".status:has(.lucide-bluetooth)");
    await page.locator("input[type=checkbox]").last().click();
    await click("text=Имитировать обрыв");
    await page.waitForSelector("text=Переподключение");
    await page.waitForFunction(() =>
      document
        .querySelector(".status:has(.lucide-bluetooth)")
        .textContent.includes("Виртуальная"),
    );
    await close();
    await click("text=Один цвет");
    await page.fill("input.hex", "#ff0000");
    await click("[title='Редактировать палитру']");
    await click("text=Добавить цвет");
    assert.equal(await page.locator(".body .hex").count(), 5);
    await click("text=Сохранить");
    await click("text=Переходы");
    await click("text=Быстро");
    await page.getByLabel("Смена цвета").press("ArrowLeft");
    assert.equal(await page.getByLabel("Смена цвета").inputValue(), "0.5");
    await click(".pause");
    await click("[title=Продолжить]");
    await click(".status:has(.lucide-bluetooth)");
    await click("text=Калибровка");
    await click("text=Тест 1/10");
    await click("text=Откалибровать ленту");
    await page.getByLabel("Оттенок ленты").press("ArrowRight");
    for (let i = 0; i < 19; i++) await click("text=Совпадает →");
    await click("text=Сохранить профиль");
    assert.equal(
      await page.locator(".body select").first().inputValue(),
      "Лента 1",
    );
    await close();
    await click(".status:has(.lucide-bluetooth)");
    await page.locator("input[type=checkbox]").last().click();
    await close();
    await page.waitForFunction(
      () =>
        !document
          .querySelector(".status:has(.lucide-bluetooth)")
          .textContent.includes("Демо"),
    );
    assert.equal(await page.locator(".palette button").count(), 5);
    await click("[title='Лампа Яндекса']");
    await page.waitForSelector("text=Подключение «Дома с Алисой»");
    await close();
    // Use isolated IPC fixtures, without OAuth or a physical controller.
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler("lamp");
      ipcMain.removeHandler("ble");
      globalThis.frames = [];
      ipcMain.handle("lamp", (_, q) => {
        if (q.op === "status") return { linked: true };
        if (q.op === "list")
          return {
            linked: true,
            devices: [
              {
                id: "desk",
                model: "rgb",
                name: "Стол",
                brightness: true,
                power: true,
              },
            ],
          };
        if (q.op === "sync") globalThis.frames.push(q.value);
        if (q.op === "send") globalThis.manual = q;
        return { sent: true };
      });
      ipcMain.handle("ble", (_, q) =>
        q.op === "scan"
          ? [{ id: "00:11:22:33:44:55", name: "GATT-DEMO", services: [] }]
          : q.op === "connect"
            ? []
            : true,
      );
    });
    await click(".status:has(.lucide-bluetooth)");
    await click("text=Найти ленту");
    await click("button:has-text('00:11:22:33:44:55')");
    await close();
    await click("article:first-child .card");
    await click(".palette button");
    await click("[title='Лампа Яндекса']");
    await click(".body button:text-is('Вместе')");
    await page.waitForTimeout(100);
    const frame = () => app.evaluate(() => globalThis.frames.at(-1));
    assert.equal((await frame()).on, true);
    const first = (await frame()).color;
    await click(".body button:text-is('Дополняют')");
    await page.waitForTimeout(1700);
    assert.notEqual((await frame()).color, first);
    await close();
    await click(".modes button:text-is('Пары')");
    assert.equal(await page.locator("article").count(), 12);
    await page.getByLabel("Дыхание", { exact: true }).press("Home");
    await page.getByLabel("Лента", { exact: true }).press("Home");
    await page.getByLabel("Лампа слева", { exact: true }).press("ArrowRight");
    await page.waitForTimeout(1750);
    assert.deepEqual(await frame(), {
      on: true,
      color: "#c2ff35",
      brightness: 29,
    });
    await click("[title='Питание']");
    await page.waitForTimeout(1700);
    assert.equal((await frame()).on, false);
    await click("[title='Лампа Яндекса']");
    await click("text=Разъединить лампу и ленту");
    await close();
    await page.getByLabel("Лампа слева", { exact: true }).press("End");
    await page.waitForTimeout(600);
    assert.deepEqual(await app.evaluate(() => globalThis.manual), {
      op: "send",
      id: "desk",
      kind: "brightness",
      value: 100,
    });
    assert.deepEqual(errors, []);
    console.log("Electron smoke passed");
  } finally {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
