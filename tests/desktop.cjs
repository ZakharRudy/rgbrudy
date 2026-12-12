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
    assert.equal(await page.locator("article").count(), 25);
    assert.deepEqual(
      await page.evaluate(() => [typeof window.studio, typeof window.require]),
      ["object", "undefined"],
    );
    await click("text=Vibes");
    assert.equal(await page.locator("article").count(), 10);
    await click("button:text-is('Все')");
    await click("article:nth-child(2) .card");
    await click(".info .heart");
    await page.reload();
    await page.waitForSelector("article");
    assert.equal(await page.locator("h1").innerText(), "Moss Forest");
    await click(".status");
    await page.locator("input[type=checkbox]").last().click();
    await click("text=Имитировать обрыв");
    await page.waitForSelector("text=Переподключение");
    await page.waitForFunction(() =>
      document.querySelector(".status").textContent.includes("Виртуальная"),
    );
    await close();
    await click("text=Single Color");
    await page.fill("input.hex", "#ff0000");
    await click(".status");
    await click("text=Protocol Lab");
    await page.waitForFunction(() =>
      document
        .querySelector(".body")
        .innerText.includes("BC0406000003E8000055"),
    );
    await close();
    await click("text=Gradient");
    await click("text=Gradient Studio");
    await click("text=Добавить точку");
    assert.equal(await page.locator(".body .hex").count(), 5);
    await click("text=Сохранить");
    await click("text=Transitions");
    await click(".pause");
    await click("[title=Продолжить]");
    await click("text=Spatial Effects");
    await click("text=Запустить №10");
    await click("text=Protocol Lab");
    await page.waitForFunction(() =>
      document.querySelector(".body").innerText.includes("BC0602000A55"),
    );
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
    await click(".status");
    await page.locator("input[type=checkbox]").last().click();
    await close();
    await page.waitForFunction(
      () => !document.querySelector(".status").textContent.includes("Демо"),
    );
    assert.equal(await page.locator(".palette button").count(), 5);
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
