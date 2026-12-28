const { chromium } = require("playwright");
const { mkdirSync, readFileSync } = require("node:fs");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const assert = require("node:assert/strict");
const out = path.resolve(process.argv[2] || ".test-output");
const url =
  process.argv[3] || pathToFileURL(path.resolve("dist/site/index.html")).href;
const saveKey = "devquest:shift:v1";
mkdirSync(out, { recursive: true });
async function run() {
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  try {
    for (const w of [1440, 390, 320]) {
      const p = await b.newPage({
        locale: "zh-CN",
        viewport: { width: w, height: w === 1440 ? 900 : 800 },
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(4000);
      const errors = [],
        network = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (!r.isNavigationRequest()) network.push(r.url());
      });
      const L = (s) => p.locator(s);
      const button = (name) => L(`[data-act="${name}"]`).first();
      const click = (name) => button(name).click();
      const shown = async (s) => L(s).first().waitFor({ state: "visible" });
      const state = () =>
        p.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey);
      const fit = async () =>
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow at " + w,
        );
      const snap = async (name) => {
        await p.evaluate(() => document.fonts.ready);
        await fit();
        await p.screenshot({
          path: path.join(out, w + "-" + name + ".png"),
          fullPage: true,
        });
      };
      await p.goto(url);
      await shown(".dialogue");
      await snap("office");
      if (url.startsWith("file:")) await p.context().setOffline(true);
      assert.equal(await L(".route button:disabled").count(), 2);
      await p.keyboard.press("Tab");
      assert.equal(await L(":focus").getAttribute("data-act"), "room");
      await click("cat");
      await shown("#toast");
      await click("profile");
      await p.keyboard.press("Escape");
      await click("audio");
      await shown('[aria-label="关闭音效"]');
      assert.equal((await state()).audio, true);
      await click("audio");
      await shown('[aria-label="开启音效"]');
      for (const id of [0, 1, 2]) {
        await click("start:" + id);
        await click("tab:1");
        await shown(".viewer pre");
        await click("tab:2");
        await shown(".viewer pre");
        await click("ask");
        await shown("dialog[open]");
        await click("close");
        assert.equal((await state()).hints[id], true);
        await click("pick:0");
        await click("submit");
        await shown(".bad");
        await click("pick:1");
        await click("submit");
        await shown(".good");
        await fit();
        if (id === 0) {
          await p.reload();
          await click("start:0");
          assert.equal((await state()).active.step, 1);
        } else await click("advance");
        const correct = [1, 2, 0][id];
        await click("pick:" + ((correct + 1) % 3));
        await click("submit");
        await shown(".bad");
        assert.ok(await L("table .red").count());
        if (id === 0) await snap("regression");
        await click("pick:" + correct);
        await click("submit");
        await shown(".good");
        assert.equal(await L("table .green").count(), 4);
        await click("advance");
        await click("pick:" + ((id + 1) % 3));
        await click("submit");
        await shown(".bad");
        await click("pick:" + id);
        await click("submit");
        await shown(".victory");
        assert.equal((await state()).completed, id + 1);
        await click("lab:" + id);
        await click("judge");
        await shown(".bad");
        if (id === 0) {
          await click("op:0");
          await click("op:1");
        }
        if (id === 1) {
          await click("down:0");
          await click("down:1");
        }
        if (id === 2) {
          await click("up:3");
          await click("up:2");
          await click("up:1");
        }
        await click("judge");
        await shown(".good");
        await fit();
        if (id === 1) await snap("lab");
        await click("room");
        await click("shop");
        await click("buy:" + id);
        await shown('[data-act="buy:' + id + '"]:disabled');
        await click("close");
        assert.equal((await state()).bought.length, id + 1);
      }
      await p.reload();
      await shown(".heart");
      assert.equal(await L(".decor").count(), 3);
      await click("summary");
      await shown(".report");
      await snap("complete");
      const download = p.waitForEvent("download");
      await click("download");
      assert.match(
        readFileSync(await (await download).path(), "utf8"),
        /并发时序/,
      );
      await click("close");
      await click("start:0");
      await click("pick:1");
      await click("submit");
      await click("advance");
      await click("pick:1");
      await click("submit");
      await click("advance");
      await click("pick:0");
      await click("submit");
      await shown(".victory");
      assert.equal((await state()).completed, 3);
      assert.equal(await L(".wallet b").first().textContent(), "20");
      await click("repo");
      await click("offline");
      await click("example");
      await click("parse");
      await click("quiz");
      await click("guess:0");
      await shown(".warning");
      await click("guess:1");
      await click("nextRepo");
      await shown(".victory");
      await click("cancelRepo");
      await click("offline");
      const unsafe =
        '--- a/demo.js\n+++ b/demo.js\n@@ -1 +1 @@\n-old\n+<img src="fake" onerror="window.leak=1">\n';
      await L('input[type="file"]').setInputFiles({
        name: "sample.diff",
        mimeType: "text/plain",
        buffer: Buffer.from(unsafe),
      });
      await click("audio");
      await click("parse");
      await shown("article .snippet");
      assert.equal(await L("img").count(), 0);
      assert.ok((await L("article").innerText()).includes("window.leak"));
      await click("quiz");
      await fit();
      await click("guess:0");
      if (await L(".warning").count()) await click("guess:1");
      await click("nextRepo");
      await shown(".victory");
      assert.ok(!JSON.stringify(await state()).includes("leak"));
      await click("cancelRepo");
      await L("#repoURL").fill("https://example.com/not/allowed");
      await click("fetch");
      await shown(".warning");
      await click("offline");
      await L("#diff").fill("garbage");
      await click("parse");
      await shown(".warning");
      await click("settings");
      await click("confirmReset");
      await click("close");
      assert.equal((await state()).completed, 3);
      await click("settings");
      await click("confirmReset");
      await click("reset");
      await L("dialog").waitFor({ state: "hidden" });
      await p.reload();
      assert.equal((await state()).completed, 0);
      assert.deepEqual(network, []);
      assert.deepEqual(errors, []);
      await p.evaluate((k) => localStorage.setItem(k, "oops"), saveKey);
      await p.reload();
      await shown(".warning");
      await click("start:0");
      await shown(".console");
      assert.equal((await state()).active.id, 0);
      assert.deepEqual(errors, []);
      console.log(
        w,
        "PASS main, retries, labs, currency, save/replay/reset, patch challenge, no subrequests or script errors",
      );
      await p.close();
    }
    {
      // Distinct pages with the same origin, including two stale writers.
      const ctx = await b.newContext({ reducedMotion: "reduce" });
      const [a, z] = await Promise.all([ctx.newPage(), ctx.newPage()]);
      const read = (page) =>
        page.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey);
      const click = (page, action) =>
        page
          .locator('[data-act="' + action + '"]')
          .first()
          .click({ timeout: 4000 });
      await Promise.all([a.goto(url), z.goto(url)]);
      for (const act of [
        "start:0",
        "pick:1",
        "submit",
        "advance",
        "pick:1",
        "submit",
        "advance",
        "pick:0",
        "submit",
        "room",
        "shop",
        "buy:0",
        "close",
      ]) {
        await click(a, act);
        if (act === "buy:0")
          await a
            .locator('[data-act="buy:0"]:disabled')
            .waitFor({ timeout: 3000 });
        if (act === "submit")
          await a.locator(".good,.victory").first().waitFor({ timeout: 3000 });
      }
      assert.deepEqual((await read(a)).bought, [0]);
      await click(z, "audio");
      await z.locator('[aria-label="关闭音效"]').waitFor({ timeout: 3000 });
      await a.reload();
      assert.equal((await read(a)).completed, 1);
      assert.deepEqual((await read(a)).bought, [0]);
      await z.reload();
      for (const act of ["settings", "confirmReset", "reset"])
        await click(a, act);
      await a.locator("dialog").waitFor({ state: "hidden" });
      assert.equal((await read(a)).completed, 0);
      await click(z, "audio");
      await z.locator(".route .locked").nth(1).waitFor({ timeout: 3000 });
      await a.reload();
      assert.equal((await read(a)).completed, 0);
      assert.deepEqual((await read(a)).bought, []);
      console.log("PASS cross-tab progress, purchase and reset");
      await ctx.close();
    }
    const page = await b.newPage();
    await page.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      }),
    );
    await page.goto(url);
    await page.locator(".dialogue button").click();
    await page.locator(".warning").waitFor();
    await page.locator('[data-act="pick:1"]').click();
    await page.locator('[data-act="submit"]').click();
    await page.locator(".good").waitFor();
    console.log("PASS restricted storage");
    if (process.env.CHECK_PUBLIC) {
      const online = await b.newPage();
      online.setDefaultTimeout(26000);
      await online.goto(url);
      const click = (action) =>
        online.locator(`[data-act="${action}"]`).first().click();
      await click("repo");
      await click("try");
      await click("commit:0");
      await online.locator("article .snippet").first().waitFor();
      await online.screenshot({
        path: path.join(out, "real-repo.png"),
        fullPage: true,
      });
      const n = await online.locator("article").count();
      for (let i = 0; i < n; i++) {
        if (!i) await click("quiz");
        await click("guess:0");
        if (await online.locator(".warning").count()) await click("guess:1");
        await click("nextRepo");
      }
      await online.locator(".victory").waitFor();
      console.log("PASS real public GitHub import and quiz", n);
    }
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
