/** Native context-menu handoff against an unchanged, recorded application run. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { timeline } from "../skills/vibelens/assets/stategraph-viewer/recording.js";
import { serveRecording } from "./recording_browser_fixture.mjs";

const out = path.resolve(process.env.BO_CONTEXT_EVIDENCE || ".validation/hand-off/browser");
await mkdir(out, { recursive: true });
const original = path.resolve("docs/review/spatial-workspace/replay-fixture.json");
const fixture = await serveRecording(original);
const { recording } = fixture;
const target = "repair.submit";
const items = timeline(recording);
const cursor = items.findIndex((item) => item.node === target && item.phase === "commit");
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const result = {
  passed: false,
  recording: recording.id,
  fixture_sha256: digest(fixture.bytes),
  checks: [],
  errors: [],
};
let browser, page;
const control = (name) => page.locator("#context-" + name);
const node = (id) => page.locator('button[data-node-id="' + id + '"]');
const ready = () =>
  page.waitForFunction(
    () =>
      window.graphDebug?.graph &&
      !graphDebug.layoutBusy &&
      !graphDebug.geometryBusy &&
      !graphDebug.sourceBusy,
  );
const screenshot = (name) => page.screenshot({ path: path.join(out, name + ".png") });

async function point(id) {
  await ready();
  return node(id).evaluate((el) => ({
    x: Number(el.dataset.screenX),
    y: Number(el.dataset.screenY),
  }));
}

async function openPreview(kind) {
  await page.locator('#graph-menu[data-kind="' + kind + '"]').waitFor({ state: "visible" });
  await control("open").click();
  await control("dialog").waitFor({ state: "visible" });
  assert.equal(await control("copy").isEnabled(), true, await control("status").innerText());
  assert.equal(await control("markdown").getAttribute("aria-pressed"), "true");
}

async function inspectNode(id) {
  const { x, y } = await point(id);
  await page.mouse.click(x, y, { button: "right" });
  await openPreview("node");
}

async function jsonPreview() {
  await control("json").click();
  return JSON.parse(await control("preview").inputValue());
}

async function dismiss(escape = false) {
  if (escape) await page.keyboard.press("Escape");
  else await control("close").click();
  await control("dialog").waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.querySelector("#context-preview").value === "");
}

async function relationPreview() {
  const edge = page
    .locator('[data-edge-id][data-from="repair.pending"][data-to="repair.in_progress"]')
    .first();
  // The accessible identity list also contains the visual bundle ID.
  // Only the original mapped transition should cross the handoff boundary.
  const expected = JSON.parse(await edge.getAttribute("data-original-relation-ids")).filter(
    (id) => !id.startsWith("summary:"),
  );
  assert.deepEqual(expected, ["machine.transition.0"]);
  await edge.press("Shift+F10");
  await openPreview("edge");
  assert.equal(await control("children").isVisible(), false);
  const snapshot = await jsonPreview();
  assert.ok(snapshot.selection.edge_ids.length);
  assert.deepEqual(snapshot.selection.edge_ids, expected);
  assert.ok(
    snapshot.graph.edges.every(
      (e) =>
        snapshot.graph.nodes.some((n) => n.id === e.from) &&
        snapshot.graph.nodes.some((n) => n.id === e.to),
    ),
  );
  await dismiss();
  return snapshot.selection.edge_ids;
}

// Select a slice wider than the cursor and cross hidden work between visible
// Timeline points. The export must exclude both future and off-view events.
async function dragRange() {
  await page.waitForFunction(() => graphDebug.timeline?.geometry);
  const geometry = await page.evaluate(() => graphDebug.timeline.geometry);
  const box = await page.locator("#recording-timeline canvas").boundingBox();
  const x = (ratio) => box.x + geometry.left + geometry.plot * ratio;
  await page.keyboard.down("Shift");
  await page.mouse.move(x(0.025), box.y + 38);
  await page.mouse.down();
  await page.mouse.move(x(0.8), box.y + 38, { steps: 14 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  const { range, points, raw } = await page.evaluate(() => graphDebug.timeline);
  assert.ok(range);
  assert.equal(raw, cursor);
  const selected = points.filter((p) => p.time >= range[0] && p.time <= range[1]);
  assert.ok(selected.some((p) => p.raw > cursor));
  return [...new Set(selected.map((p) => p.raw).filter((i) => i <= cursor))].sort((a, b) => a - b);
}

try {
  assert.ok(cursor > 0);
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.BO_BROWSER_EXECUTABLE,
    downloadsPath: out,
    args: ["--enable-unsafe-swiftshader"],
  });
  page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"],
    acceptDownloads: true,
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => result.errors.push(String(error.stack)));
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== new URL(fixture.url).origin)
      result.errors.push("External request: " + url.origin);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) result.errors.push(r.status() + " " + r.url());
  });
  await page.goto(fixture.url + "?lang=en");
  await inspectNode(target);
  assert.equal(await control("time").isVisible(), false);
  assert.match(await control("preview").inputValue(), /Graph context/);
  const single = await jsonPreview();
  assert.deepEqual(single.selection.node_ids, [target]);
  assert.deepEqual(single.facts, []);
  assert.equal(single.graph.nodes.length, 1);
  await control("children").check();
  const family = await jsonPreview();
  assert.ok(family.graph.nodes.length > 1);
  assert.ok(family.selection.include_descendants);
  await dismiss(true);
  result.checks.push("2D node, descendants, no recording, Escape");
  const other = await point("repair.claim");
  await page.keyboard.down("Shift");
  await page.mouse.click(other.x, other.y);
  await page.keyboard.up("Shift");
  await inspectNode(target);
  assert.deepEqual(
    (await jsonPreview()).selection.node_ids.sort(),
    [target, "repair.claim"].sort(),
  );
  await dismiss();
  const edgeIds = await relationPreview();
  result.checks.push("2D multiple nodes and original relation IDs");

  await page.click("#layered-toggle");
  await page.waitForFunction(
    () => document.querySelector("#layered-toggle").textContent === "3D" && graphDebug.spatial,
  );
  await inspectNode(target);
  assert.deepEqual(await jsonPreview(), single);
  await control("markdown").click();
  await screenshot("spatial");
  await dismiss();
  assert.deepEqual(await relationPreview(), edgeIds);
  result.checks.push("3D selection and relation parity");
  await page.click("#layered-toggle");
  await ready();

  await page.goto(fixture.url + "?lang=zh-CN");
  await ready();
  await page.selectOption("#record-list", recording.id);
  await page.locator("#recording-timeline canvas").waitFor({ state: "visible" });
  await page.selectOption("#replay-grain", "events");
  await page.selectOption("#replay-events", String(cursor));
  await page.waitForFunction((index) => graphDebug.view.replay?.index === index, cursor);
  await page.click("#fit");
  await inspectNode(target);
  assert.equal(await control("time").isVisible(), true);
  const position = await page.locator("#replay-position").evaluate((el) => el.value);
  assert.equal(position, cursor + 1 + " / " + items.length);
  assert.equal(await control("scope").innerText(), "回放 · " + position);
  result.displayed_position = position;
  assert.ok(await control("time").locator('[value="range"]').isDisabled());
  const md = await control("preview").inputValue();
  assert.match(md, /运行记录/);
  assert.ok(md.includes(items[cursor].id));
  assert.match(md, /app\/domain\.py/);
  await control("copy").click();
  await page.waitForFunction(() => document.querySelector("#context-status").textContent);
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(clipboard.replaceAll("\r\n", "\n"), md);
  await writeFile(path.join(out, "copied.md"), md);
  await screenshot("step");
  const step = await jsonPreview();
  assert.equal(step.schema, "vibelens.context/v1");
  assert.equal(step.time.recording_id, recording.id);
  assert.equal(step.time.cursor_event_id, items[cursor].id);
  assert.deepEqual(
    step.facts.map((f) => f.id),
    [items[cursor].id],
  );
  assert.equal(step.source_bindings[0].symbol, "RepairService.submit");
  await dismiss();
  result.checks.push("Exact replay event, source binding, Chinese Markdown clipboard");

  const expected = await dragRange();
  await inspectNode(target);
  await control("time").selectOption("range");
  await control("children").check();
  await screenshot("range");
  const range = await jsonPreview();
  assert.deepEqual(range.time.window_indices, expected);
  assert.deepEqual(expected, [3, 4, 11]);
  assert.ok(range.facts.length >= 2);
  assert.ok(range.facts.every((f) => expected.includes(f.raw_index)));
  assert.ok(range.facts.some((f) => f.id === items[cursor].id));
  const pending = page.waitForEvent("download");
  await control("download").click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), "vibelens-context.json");
  const downloaded = path.join(out, download.suggestedFilename());
  await download.saveAs(downloaded);
  assert.deepEqual(JSON.parse(await readFile(downloaded, "utf8")), range);
  await dismiss();
  result.checks.push("Timeline bounds, non-contiguous event scope, preview matches JSON download");
  result.indices = range.time.window_indices;
  result.actual_events = range.facts.map((f) => f.raw_index);
  assert.deepEqual(result.actual_events, [4, 11]);
  // In this recording the data read and its fields share a single plane.
  // Business children live on other planes and never form a physical region.
  await page.selectOption("#analysis-view", "functions");
  const region = "db.read";
  const { x, y } = await point(region);
  await page.mouse.dblclick(x, y);
  await page.waitForFunction((id) => graphDebug.presentation.regions.has(id), region);
  await ready();
  await node(region).press("Shift+F10");
  await openPreview("node");
  assert.deepEqual((await jsonPreview()).selection.node_ids, [region]);
  await dismiss();
  result.checks.push("Expanded region");
  assert.deepEqual(fixture.writes, []);
  assert.equal(digest(await readFile(original)), result.fixture_sha256);
  assert.deepEqual(result.errors, []);
  result.checks.push("No application writes, external calls, recording changes or browser errors");
  result.passed = true;
  console.log("PASS", result.checks);
} catch (error) {
  result.failure = String(error.stack);
  if (page) await screenshot("failure-" + Date.now()).catch(() => {});
  throw error;
} finally {
  const report = JSON.stringify(result, null, 2) + "\n";
  if (!result.passed) await writeFile(path.join(out, "failure-" + Date.now() + ".json"), report);
  await writeFile(path.join(out, "result.json"), report);
  await browser?.close();
  await fixture.close();
}
