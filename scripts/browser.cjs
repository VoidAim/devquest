const { chromium } = require("playwright");
const { mkdirSync, readFileSync } = require("node:fs");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const assert = require("node:assert/strict");
const out = path.resolve(process.argv[2] || ".test-output");
const url =
  process.argv[3] || pathToFileURL(path.resolve("dist/site/index.html")).href;
const saveKey = "devquest:shift:v1";
const exampleId = "f17d95b4919d6a03c36c861afcb9ea3094d83c3e";
const sampleRepo = "https://github.com/VoidAim/loopquench";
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
      const choice = (text) =>
        L(".option").filter({ has: p.getByText(text, { exact: true }) });
      const solve = async (text) => {
        await choice(text).click();
        await shown(".quiz .good");
        assert.equal(await L(".quiz .warning").count(), 0);
        assert.equal(await L(".quiz .option:enabled").count(), 0);
        await fit();
        await click("nextRepo");
      };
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
      if (w === 1440) {
        const assets = await p.evaluate(async () => {
          const dimensions = [];
          for (const rule of document.styleSheets[0].cssRules) {
            const source = rule.style?.backgroundImage;
            if (!source?.startsWith('url("data:image/webp;')) continue;
            const image = new Image();
            image.src = source.slice(5, -2);
            await image.decode();
            dimensions.push([image.naturalWidth, image.naturalHeight]);
          }
          const [pixel] = await document.fonts.load("24px Pixel", "值班");
          return [dimensions, pixel?.status];
        });
        assert.deepEqual(assets, [
          [
            [1254, 1254],
            [2060, 763],
          ],
          "loaded",
        ]);
        console.log("PASS embedded WebP dimensions and Chinese pixel font");
      }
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
      const beforePractice = await state();
      await click("repo");
      await snap("training-menu");
      await click("warmup:0");
      await shown('.quiz[data-kind="boundary"]');
      await snap("training");
      await p.keyboard.press("Tab");
      assert.equal(await L(":focus").getAttribute("data-act"), "guess:0");
      await choice("79").press("Enter");
      await shown(".quiz .incorrect:focus");
      assert.match(await L(".quiz .warning").innerText(), /旧版为假，新版为假/);
      await choice("81").press("Enter");
      await shown(".quiz .incorrect:focus");
      assert.match(await L(".quiz .warning").innerText(), /旧版为真，新版为真/);
      await snap("training-hint");
      await choice("80").press("Enter");
      await shown(".quiz .good:focus");
      assert.match(await L(".quiz .good").innerText(), /旧版为假，新版为真/);
      await snap("training-feedback");
      await p.keyboard.press("Tab");
      assert.equal(await L(":focus").getAttribute("data-act"), "nextRepo");
      await p.keyboard.press("Enter");
      await solve("3");
      await snap("training-assertion");
      await solve("0");
      await solve("def stub(*, email=None):");
      await shown(".victory");
      assert.match(await L(".victory").innerText(), /首答正确 3 \/ 4/);
      assert.match(await L(".victory").innerText(), /2 次答错/);
      await snap("review");
      await click("retry");
      assert.equal(await L(".quizTitle h1").innerText(), "错题复练");
      assert.equal(await L(".quizTitle span").innerText(), "1 / 1");
      await solve("80");
      assert.match(await L(".victory").innerText(), /首答正确 1 \/ 1/);
      assert.equal(await button("retry").count(), 0);
      await click("warmup:1");
      await solve("0");
      await solve("旧版抛出异常，新版跳过分支");
      await snap("training-logic");
      await solve("求值 2 项，结果为真");
      await solve("真、真、假");
      assert.match(await L(".victory").innerText(), /首答正确 4 \/ 4/);
      assert.deepEqual(await state(), beforePractice);
      await click("cancelRepo");
      await click("offline");
      await click("example");
      await click("parse");
      await click("quiz");
      await choice("49").click();
      await shown(".warning");
      await click("study");
      await shown("article .snippet");
      await click("quiz");
      assert.equal(await L(".quiz .incorrect,.quiz .warning").count(), 0);
      await solve("50");
      await shown(".victory");
      assert.match(await L(".victory").innerText(), /首答正确 0 \/ 1/);
      await click("retry");
      await solve("50");
      assert.match(await L(".victory").innerText(), /首答正确 1 \/ 1/);
      await click("cancelRepo");
      await click("offline");
      await L("#diff").fill(
        "--- a/file.py\n+++ b/file.py\n@@ -1,4 +1,5 @@\n-name = 'A'\n+name = 'B'\n # validation\n-if n >= 11:\n+if n > 11:\n     process()\n+    if ready:\n",
      );
      await click("parse");
      assert.equal(await L("article").count(), 3);
      assert.match(await L(".practice").innerText(), /2 道推理题.*1 道记忆题/);
      await click("quiz");
      await solve("11");
      await shown('.quiz[data-kind="guard"]');
      assert.match(await L(".patchMeta").innerText(), /L5/);
      await solve("假、假、真");
      await shown('.quiz[data-kind="recall"]');
      await choice("name = 'A'").click();
      await shown(".quiz .warning");
      await solve("name = 'B'");
      await click("retry");
      await shown('.quiz[data-kind="recall"]');
      await solve("name = 'B'");
      assert.deepEqual(await state(), beforePractice);
      await click("cancelRepo");
      await click("offline");
      await L("#diff").fill(
        "--- a/flags.py\n+++ b/flags.py\n@@ -1 +1 @@\n-result = wrap(wrap())\n+result = wrap(wrap(enabled=True))\n" +
          "--- a/pricing.py\n+++ b/pricing.py\n@@ -1 +1 @@\n-result = original(order)\n+result = convert_currency_using_conversion_rate(order)\n" +
          "--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-before\n+after\n",
      );
      await click("parse");
      const paths = await L("article .patchMeta").allTextContents();
      assert.deepEqual(
        paths.map((text) => text.split(" · ")[0]),
        ["flags.py", "pricing.py", "README.md"],
      );
      await click("quiz");
      await shown('.quiz[data-kind="recall"]');
      await solve("result = wrap(wrap(enabled=True))");
      await shown('.quiz[data-kind="recall"]');
      await solve("result = convert_currency_using_conversion_rate(order)");
      await solve("after");
      await shown(".victory");
      assert.deepEqual(await state(), beforePractice);
      await click("cancelRepo");
      await click("offline");
      await L("#diff").fill(
        "--- a/setup.py\n+++ b/setup.py\n@@ -1 +1 @@\n-version='1.1.0'\n+version='1.1.1'\n",
      );
      await click("parse");
      await shown('[data-act="warmup:0"]');
      assert.match(await L(".practice").innerText(), /只有记忆题.*虚构/);
      await snap("recall-only");
      await click("warmup:0");
      await shown('.quiz[data-kind="boundary"]');
      assert.equal(await L(".quizTitle h1").innerText(), "商城发版");
      assert.doesNotMatch(
        await L(".practice").innerText(),
        /setup\.py|version=/,
      );
      assert.deepEqual(await state(), beforePractice);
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
      await solve('<img src="fake" onerror="window.leak=1">');
      await shown(".victory");
      assert.equal(await p.evaluate(() => window.leak), undefined);
      assert.ok(!JSON.stringify(await state()).includes("leak"));
      await click("cancelRepo");
      await L("#repoURL").fill("https://example.com/not/allowed");
      await click("fetch");
      await shown(".warning");
      await click("offline");
      await L("#diff").fill("garbage");
      await click("parse");
      await shown(".warning");
      await L("#file").setInputFiles({
        name: "bad-encoding.diff",
        mimeType: "text/plain",
        buffer: Buffer.from([0xc0, 0xff]),
      });
      await click("parse");
      await shown(".practice .warning");
      assert.match(await L(".practice .warning").innerText(), /UTF-8/);
      await L("#file").setInputFiles({
        name: "oversize.diff",
        mimeType: "text/plain",
        buffer: Buffer.alloc(524289),
      });
      await click("parse");
      await shown(".practice .warning");
      assert.match(await L(".practice .warning").innerText(), /512/);
      await click("room");
      await click("repo");
      assert.equal(await L(".practice .warning").count(), 0);
      await click("offline");
      assert.equal(await L("#diff").inputValue(), "");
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
        "PASS main, retries, labs, currency, save/replay/reset, 8 offline reasoning cards, keyboard, review, mixed patch challenge, invalid files, no subrequests or script errors",
      );
      await p.close();
    }
    {
      const practice = await b.newPage({
        locale: "zh-CN",
        viewport: { width: 320, height: 780 },
      });
      const requests = [];
      practice.on("request", (req) => {
        if (!req.isNavigationRequest()) requests.push(req.url());
      });
      await practice.goto(url + "#training");
      if (url.startsWith("file:")) await practice.context().setOffline(true);
      await practice.getByRole("heading", { name: "夏姐的班前训练" }).waitFor();
      await practice.locator('[data-act="warmup:1"]').press("Enter");
      await practice.locator('.quiz[data-kind="truth"]').waitFor();
      await practice.locator('nav [data-act="room"]').click();
      await practice.locator(".dialogue").waitFor();
      assert.equal(
        await practice.evaluate((k) => localStorage.getItem(k), saveKey),
        null,
      );
      assert.deepEqual(requests, []);
      await practice.close();
      console.log("PASS direct training link, offline and no campaign writes");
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
    {
      // Hold the first request until the player has cancelled it and started
      // an offline drill. No API traffic leaves the browser in this test.
      const remote = await b.newPage();
      remote.setDefaultTimeout(4000);
      const list = "https://api.github.com/repos/VoidAim/loopquench/commits";
      const id = "a".repeat(40);
      const pending = Promise.withResolvers();
      const requested = [];
      const errors = [];
      remote.on("pageerror", (e) => errors.push(e.message));
      await remote.route("https://api.github.com/**", async (route) => {
        const req = route.request();
        const headers = { "Access-Control-Allow-Origin": "*" };
        requested.push([
          req.url(),
          req.method(),
          req.headers()["authorization"],
          req.headers()["cookie"],
          req.headers()["referer"],
        ]);
        if (requested.length === 1) await pending.promise;
        if (requested.length === 3) {
          await route.fulfill({ status: 429, headers, body: "rate limit" });
          return;
        }
        if (req.url() === list + "/" + id) {
          await route.fulfill({
            headers,
            body: "diff --git a/foo.py b/foo.py\n--- a/foo.py\n+++ b/foo.py\n@@ -0,0 +1 @@\n+run()\n",
          });
          return;
        }
        if (req.url() === list + "/" + exampleId) {
          await route.fulfill({
            headers,
            body: "diff --git a/t.py b/t.py\n--- a/t.py\n+++ b/t.py\n@@ -1 +1 @@\n-if price > 32:\n+if price >= 32:\n",
          });
          return;
        }
        await route.fulfill({
          headers,
          json: [
            {
              sha: id,
              commit: { message: "<img src=x> fix " + "repository".repeat(10) },
            },
          ],
        });
      });
      const click = (act) =>
        remote.locator(`[data-act="${act}"]`).first().click();
      await remote.goto(url);
      await click("repo");
      const fetchList = async () => {
        await remote.locator("#repoURL").fill(sampleRepo);
        await click("fetch");
      };
      const first = remote.waitForRequest(list + "?per_page=10");
      const cancelled = remote.waitForEvent("requestfailed", {
        predicate: (req) => req.url() === list + "?per_page=10",
      });
      await fetchList();
      await first;
      await click("cancelRepo");
      // Pin opposite ends of the shuffle on this disposable page only.
      await remote.evaluate(() => {
        Math.random = () => 0;
      });
      await click("warmup:0");
      pending.resolve();
      await cancelled;
      await remote.locator('.quiz[data-kind="boundary"]').waitFor();
      const firstOrder = await remote.locator(".choiceText").allTextContents();
      await remote.getByText("80", { exact: true }).click();
      await remote.locator(".quiz .good").waitFor();
      await click("cancelRepo");
      await remote.evaluate(() => {
        Math.random = () => 0.999999;
      });
      await click("warmup:0");
      const secondOrder = await remote.locator(".choiceText").allTextContents();
      assert.deepEqual([...firstOrder].sort(), ["79", "80", "81"]);
      assert.deepEqual([...secondOrder].sort(), ["79", "80", "81"]);
      assert.notEqual(firstOrder.indexOf("80"), secondOrder.indexOf("80"));
      await remote.getByText("80", { exact: true }).click();
      await remote.locator(".quiz .good").waitFor();
      await click("cancelRepo");
      await fetchList();
      await remote.locator(".commit").waitFor();
      assert.equal(await remote.locator(".commit img").count(), 0);
      for (const width of [320, 390, 540, 541, 1024]) {
        await remote.setViewportSize({ width, height: 760 });
        const fits = await remote.locator(".commit").evaluate((button) => {
          const range = document.createRange();
          range.selectNodeContents(button.querySelector("b"));
          return (
            range.getClientRects().length === 1 &&
            button.scrollWidth <= button.clientWidth &&
            document.documentElement.scrollWidth <= innerWidth
          );
        });
        assert.ok(fits, `commit ID and title should fit at ${width}px`);
      }
      await click("commit:0");
      await remote.locator(".practice .warning").waitFor();
      assert.match(
        await remote.locator(".practice .warning").innerText(),
        /请求过多/,
      );
      await click("commit:0");
      await remote.getByText(/没有找到可练习/).waitFor();
      await click("cancelRepo");
      await remote.locator("#repoURL").fill("https://github.com/org/other");
      await click("try");
      await remote.locator("article .snippet").first().waitFor();
      await click("quiz");
      await remote.getByText("32", { exact: true }).click();
      await click("nextRepo");
      assert.equal(
        await remote.locator(".victory a").getAttribute("href"),
        sampleRepo + "/commit/" + exampleId,
      );
      await click("cancelRepo");
      await click("warmup:1");
      await remote.locator('.quiz[data-kind="truth"]').waitFor();
      assert.deepEqual(
        requested,
        [
          list + "?per_page=10",
          list + "?per_page=10",
          list + "/" + id,
          list + "/" + id,
          list + "/" + exampleId,
        ].map((path) => [path, "GET", undefined, undefined, undefined]),
      );
      assert.deepEqual(errors, []);
      await remote.close();
      console.log(
        "PASS shuffled choices and scoring, mocked GitHub cancellation, selection, rate limit, offline recovery",
      );
    }
    if (process.env.CHECK_PUBLIC) {
      const online = await b.newPage();
      online.setDefaultTimeout(26000);
      await online.goto(url);
      const click = (action) =>
        online.locator(`[data-act="${action}"]`).first().click();
      await click("repo");
      await online.locator("#repoURL").fill(sampleRepo);
      await click("fetch");
      await online.locator(".commit").first().waitFor();
      const selected = online
        .locator(".commit")
        .filter({ hasText: exampleId.slice(0, 7) });
      if (await selected.count()) {
        await selected.click();
        await online.locator("article .snippet").first().waitFor();
        assert.equal(await online.locator("article").count(), 3);
        console.log("PASS selected a real example from the live list");
      }
      await click("cancelRepo");
      await click("try");
      await online.locator("article .snippet").first().waitFor();
      await online.screenshot({
        path: path.join(out, "real-repo.png"),
        fullPage: true,
      });
      const n = await online.locator("article").count();
      assert.equal(n, 3);
      await click("quiz");
      for (const answer of [
        "求值 1 项，结果为假",
        "求值 2 项，结果为真",
        "求值 1 项，结果为真",
      ]) {
        await online.locator('.quiz[data-kind="logic"]').waitFor();
        await online.getByText(answer, { exact: true }).click();
        await online.locator(".quiz .good").waitFor();
        await click("nextRepo");
      }
      await online.locator(".victory").waitFor();
      assert.match(
        await online.locator(".victory").innerText(),
        /首答正确 3 \/ 3/,
      );
      assert.equal(
        await online.locator(".victory a").getAttribute("href"),
        sampleRepo + "/commit/" + exampleId,
      );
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
