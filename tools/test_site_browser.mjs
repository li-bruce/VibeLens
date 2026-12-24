/** Exercise the bilingual product introduction and its separate sample walkthrough. */
import assert from "node:assert/strict";
import { startSite } from "./site_browser_fixture.mjs";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const output = path.resolve(process.env.BO_SITE_EVIDENCE || ".validation/site-browser");
const server = await startSite();
const base = server.url;
let browser;
const errors = [],
  checks = [];

/** Use a fresh page so a prior play cannot mask an accidental preload. */
async function checkOverviewFilm(browser) {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const media = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.url().endsWith(".mp4")) media.push(request.url());
  });
  const dialog = page.locator("#product-film");
  const launch = page.locator("#watch-film");
  const video = dialog.locator("video");
  await page.goto(base + "/?lang=en");
  assert.ok(await launch.locator("img").evaluate((image) => image.naturalWidth > 0));
  assert.deepEqual(media, [], "The hero must not download a film before play");
  for (const language of ["en", "zh-CN"]) {
    if (language === "zh-CN") await page.click("#language");
    const path = "media/vibelens-" + language + ".mp4";
    assert.equal(await launch.getAttribute("href"), path);
    await launch.press("Enter");
    await page.waitForFunction(() => document.querySelector("#product-film video").currentTime > 0);
    assert.ok(media.at(-1).endsWith(path));
    const info = await video.evaluate((player) => [player.duration, player.videoWidth, player.videoHeight]);
    assert.deepEqual(info, [15, 1600, 900]);
    assert.equal(await launch.locator("time").innerText(), "0:15");
    assert.equal(await launch.locator("time").getAttribute("datetime"), "PT15S");
    const filmTitle = language === "zh-CN" ? "15 秒看懂 VibeLens" : "VibeLens in 15 seconds";
    assert.equal(await dialog.getAttribute("aria-label"), filmTitle);
    assert.equal(await video.getAttribute("aria-label"), filmTitle);
    const summary = await dialog.locator("#film-summary").textContent();
    assert.match(
      summary,
      language === "zh-CN"
        ? /帮我做个交付系统.*三轮迭代.*源文件.*黑盒.*盒子合上.*技术债.*分析你与 AI 的对话.*业务流程.*状态模型.*规则网.*自动解析 AI 生成的源码.*入口.*工程结构.*代码执行.*函数与参数.*数据结构.*实时追踪.*甘特图.*等待.*执行.*AI 修改代码.*调用线.*新增函数.*三维.*155 度/
        : /Build a delivery app.*Three rounds.*Source files.*black box.*lid closes.*technical debt.*your conversation with AI.*workflows, states and rules.*automatically analyzes AI-generated code.*entry points.*project structure.*functions, parameters and stored data.*real time.*Gantt chart.*wait or run.*AI edits the code.*highlights the new function and the call.*3D.*155 degrees/,
    );
    // Seek across code batches, the closing lid, all seven layers, trace, replay, change and orbit.
    await video.evaluate((player) => player.pause());
    for (const target of [
      0.1, 0.44, 0.72, 1.0, 1.5, 1.75, 1.95, 2.35, 2.86, 3.37, 3.89, 4.4, 4.92, 5.43,
      6.33, 6.95, 7.65, 8.05, 8.33, 9.0, 9.75, 10.2, 10.5, 10.85, 11.4, 12.18, 12.4, 13.7, 14.93,
    ]) {
      await video.evaluate((player, time) => { player.currentTime = time; }, target);
      await page.waitForFunction((time) => {
        const player = document.querySelector("#product-film video");
        return !player.seeking && Math.abs(player.currentTime - time) < 0.04;
      }, target);
    }
    if (language === "en") await page.keyboard.press("Escape");
    else await dialog.locator("button").click();
    await page.waitForFunction(() => {
      const player = document.querySelector("#product-film video");
      return player.paused && !player.hasAttribute("src");
    });
    assert.ok(await launch.evaluate((element) => document.activeElement === element));
  }
  await page.route("**/*.mp4", (route) => route.abort(), { times: 1 });
  await launch.click();
  await page.waitForFunction(() => document.querySelector("#product-film video").error !== null);
  assert.match(await dialog.locator(".film-status").textContent(), /加载失败/);
  await page.mouse.click(5, 5);
  await dialog.waitFor({ state: "hidden" });
  await launch.click();
  await page.waitForFunction(() => document.querySelector("#product-film video").currentTime > 0);
  assert.equal(await dialog.locator(".film-status").textContent(), "");
  await page.close();
  checks.push("Localized film loads on demand, plays, seeks, closes and recovers from a failed request");
}
/** Every overview shortcut should lead to the same layer in the interactive model.
 * Check the localized native captures separately from the full application demo. */
async function checkOverviewChapters(page, language) {
  const links = page.locator(".prism-keys a");
  const tabs = page.locator("[data-layer-tabs] [role=tab]");
  assert.deepEqual(await links.allTextContents(), await tabs.locator("strong").allTextContents());
  assert.deepEqual(
    await page.locator(".home-steps a").evaluateAll((items) => items.map((a) => a.hash)),
    ["#explore", "#trace", "#sync"],
  );
  // Both the glass plane and the text label lead to the matching tab.
  assert.equal(await links.locator(".plate-hit").count(), 7);
  const target = links.nth(5);
  await (language === "zh-CN" ? target.locator(".plate-hit") : target).click();
  await page.waitForURL(/#explore$/);
  assert.equal(await tabs.nth(5).getAttribute("aria-selected"), "true");
  assert.equal(await page.locator("#layer-explorer").getAttribute("data-selected-layer"), "symbols");
  const clip = page.locator("#call-clip");
  await page.locator("#trace").evaluate((node) =>
    node.scrollIntoView({ behavior: "instant", block: "start" }),
  );
  await page.waitForFunction(() => document.querySelector("#call-clip").currentTime > 0);
  assert.ok((await clip.getAttribute("src")).endsWith("trace-" + language + ".mp4"));
  await page.click('[data-recording="timeline"]');
  assert.ok(await clip.evaluate((player) => player.paused));
  const slider = page.locator("#timeline");
  await slider.press("Home");
  for (let event = 10; event <= 19; event++) {
    if (event > 10) await slider.press("ArrowRight");
    assert.equal(await page.locator(".seek-control output").textContent(), String(event));
    const file = "replay-" + language + "-" + (event - 10) + ".webp";
    await page.waitForFunction((name) => {
      const frame = document.querySelector("#gantt");
      return frame.currentSrc.endsWith(name) && frame.complete && frame.naturalWidth > 1000;
    }, file);
  }
  await slider.press("ArrowLeft");
  assert.equal(await slider.inputValue(), "18");
  await page.click('[data-recording="calls"]');
  assert.ok(await clip.isVisible());
  const comparison = page.locator(".diff");
  await comparison.scrollIntoViewIfNeeded();
  for (const version of ["before", "after"]) {
    await page.click('[data-edition="' + version + '"]');
    const frame = comparison.locator('img[aria-hidden="false"]');
    assert.equal(await frame.getAttribute("data-version"), version);
    assert.ok((await frame.getAttribute("src")).endsWith(version + "-" + language + ".jpg"));
    await frame.evaluate((image) => image.decode());
    assert.equal(await comparison.getAttribute("data-current"), version);
  }
  checks.push(language + ": layer shortcuts, native call clip, ten Gantt positions and source comparison");
}

await mkdir(output, { recursive: true });
try {
  browser = await chromium.launch({
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
    ...(process.env.BO_BROWSER_EXECUTABLE
      ? { executablePath: process.env.BO_BROWSER_EXECUTABLE }
      : {}),
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (error) => errors.push(error.message));
  for (const language of ["en", "zh-CN"]) {
    await page.goto(base + "/?lang=" + language);
    await page.waitForFunction(
      () =>
        document.querySelector("#hero-screenshot").complete &&
        document.querySelector("#hero-screenshot").naturalWidth > 1000,
    );
    assert.equal(await page.locator("html").getAttribute("lang"), language);
    assert.match(await page.locator(".brand").innerText(), /^VibeLens/);
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".brand-mark")].every(
        (image) => image.complete && image.naturalWidth > 0,
      ),
    );
    const brand = await page.locator(".brand .brand-mark").getAttribute("src");
    assert.equal(brand, await page.locator('link[rel="icon"]').getAttribute("href"));
    assert.equal(
      await page
        .locator('header a[href="https://github.com/li-bruce/VibeLens"]')
        .getAttribute("href"),
      "https://github.com/li-bruce/VibeLens",
    );
    assert.match(await page.locator("#install-prompt").textContent(), /^\$vibelens\n/);
    for (const title of await page.locator("h1,h2,h3").allTextContents())
      assert.ok(!/[.。]$/.test(title.trim()), title);
    assert.equal(await page.locator("[data-control-preset]").count(), 0);
    assert.equal(await page.locator(".home-steps > li").count(), 3);
    assert.equal(await page.locator("[data-layer-tabs] [role=tab]").count(), 7);
    await page.screenshot({ path: path.join(output, language + "-hero.png") });
    await checkOverviewChapters(page, language);
    await page.locator('[data-capture="layers"]').focus();
    await page.keyboard.press("Enter");
    assert.equal(
      await page.locator('[data-capture="layers"]').getAttribute("aria-pressed"),
      "true",
    );
    await page.waitForFunction(
      () =>
        document.querySelector("#hero-screenshot").src.includes("layers-") &&
        document.querySelector("#hero-screenshot").complete,
    );
    const previousImage = await page.locator("#hero-screenshot").getAttribute("src");
    await page.click("#language");
    await page.waitForFunction(
      (previous) => document.querySelector("#hero-screenshot").getAttribute("src") !== previous,
      previousImage,
    );
    assert.ok(!(await page.locator("#hero-screenshot").getAttribute("alt")).startsWith("home."));
    await page.click("#language");
    await page.locator("#workflow").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page
      .locator("#workflow")
      .screenshot({ path: path.join(output, language + "-workflow.png") });
    await page.locator("#explore").scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => document.querySelector("#layer-explorer").dataset.webgl === "ready",
    );
    await page.waitForFunction(() =>
      [...document.querySelectorAll("[data-product-image]")].every(
        (image) => image.complete && image.naturalWidth > 1000,
      ),
    );
    await page.locator("#explore").screenshot({ path: path.join(output, language + "-depth.png") });
    await page.locator("#conversation-controls").scrollIntoViewIfNeeded();
    const link = await page.locator("#conversation-controls a").getAttribute("href");
    assert.ok(link.includes("demo.html"));
    await page
      .locator("#conversation-controls")
      .screenshot({ path: path.join(output, language + "-single-example.png") });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + "/?lang=" + language);
    await page.waitForFunction(() => document.querySelector("#hero-screenshot").complete);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "Homepage overflows on mobile",
    );
    await page.locator("#workflow").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page
      .locator("#workflow")
      .screenshot({ path: path.join(output, language + "-mobile-workflow.png") });
    await page.screenshot({ path: path.join(output, language + "-mobile.png"), fullPage: true });
    checks.push(
      language +
        ": problem/model/observation/iteration narrative, native screenshots, localized 2D/3D image switching, seven interactive display layers, demo link and mobile layout",
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  // A matching URL and active graph alone can still leave the reader at the top.
  for (const [language, chapter] of [["zh-CN", "drill"], ["en", "iterate"]]) {
    await page.goto(base + "/?lang=" + language);
    await page.locator('a[href*="demo.html"][href$="#' + chapter + '"]').first().click();
    await page.waitForURL((url) => url.hash === "#" + chapter);
    await page.waitForFunction((id) => {
      const graph = document.querySelector("#forest-graph");
      const heading = document.querySelector("#" + id + " h2")?.getBoundingClientRect();
      if (!heading || graph?.dataset.ready !== "true") return false;
      const view = graph.getBoundingClientRect();
      const nav = document.querySelector(".forest-stages").getBoundingClientRect();
      return document.body.dataset.forestScene === id &&
        heading.top >= nav.bottom && heading.bottom <= innerHeight &&
        view.top < innerHeight * 0.8 && view.bottom > nav.bottom;
    }, chapter);
    await page.screenshot({ path: path.join(output, language + "-" + chapter + ".png") });
    checks.push(language + ": " + chapter + " opens with its heading and graph in view");
  }
  await checkOverviewFilm(browser);
  await page.goto(base + "/practice.html?lang=zh-CN");
  await page.waitForURL(/demo\.html\?lang=zh-CN/);
  await page.waitForSelector('#forest-graph[data-ready="true"]');
  assert.equal(await page.locator("body").getAttribute("data-forest-scene"), "foundation");
  checks.push("The practice link opens the current multi-network introduction");
  // The archived single-network walkthrough owns the case controls tested below.
  await page.goto(base + "/demo.html?lang=zh-CN&story=legacy");
  await page.waitForFunction(() => document.body.dataset.sceneReady === "foundation");
  assert.match(await page.locator(".brand").innerText(), /^VibeLens/);
  assert.equal(
    await page.locator(".case-footer a").first().getAttribute("href"),
    "https://github.com/li-bruce/VibeLens/tree/main/examples/file-sharing",
  );
  await page.click("#case-tools");
  await page.waitForFunction(() => document.body.dataset.sceneReady === "foundation");
  await page.locator('#case-chapters a[href="#run"]').click();
  await page.waitForFunction(() => document.body.dataset.sceneReady === "run");
  await page.click("#run [data-capture-action]");
  await page.click('[data-app-action="revoke"]:enabled');
  const replay = page.frames().find((frame) => frame.url().includes("viewer/index.html?case="));
  await replay.waitForFunction(() => graphDebug.view.replay?.event?.id);
  if (/Pause|暂停/.test(await replay.locator("#replay-play").getAttribute("aria-label")))
    await page.click("#case-play");
  const recorded = await replay.evaluate(
    async () => (await (await fetch("/api/view")).json()).events,
  );
  await page.locator("#case-position").evaluate((node) => {
    node.value = "60";
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await replay.waitForFunction(() => graphDebug.view.replay.index > 0);
  const later = await replay.evaluate(() => graphDebug.view.replay.index);
  await page.locator("#case-position").evaluate((node) => {
    node.value = "10";
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await replay.waitForFunction((later) => graphDebug.view.replay.index < later, later);
  assert.deepEqual(
    await replay.evaluate(async () => (await (await fetch("/api/view")).json()).events),
    recorded,
    "Replay cannot execute new business operations",
  );
  await page.screenshot({ path: path.join(output, "demo-replay.png"), fullPage: true });
  checks.push(
    "Legacy story seeks backward without mutating recorded business facts",
  );
  const quiet = await browser.newPage({ reducedMotion: "reduce" });
  await quiet.goto(base + "/?lang=en#explore");
  await quiet.waitForFunction(
    () => document.querySelector("#layer-explorer").dataset.webgl === "ready",
  );
  assert.equal(await quiet.locator("iframe").count(), 0);
  assert.ok(await quiet.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches));
  await quiet.close();
  checks.push("Reduced-motion homepage has no automatic replay");
  assert.deepEqual(errors, []);
  await writeFile(
    path.join(output, "result.json"),
    JSON.stringify({ passed: true, url: base, checks, errors }, null, 2),
  );
  console.log(
    "PASS: bilingual homepage, native captures, seven display layers, mobile layout and recorded walkthrough.",
  );
} catch (error) {
  await writeFile(
    path.join(output, "result.json"),
    JSON.stringify(
      { passed: false, url: base, checks, errors, error: String(error.stack) },
      null,
      2,
    ),
  );
  throw error;
} finally {
  await browser?.close();
  server.close();
}
