/** Real Wasm/worker/WebGL acceptance. Synthetic geometry is not business evidence. */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const assets = new URL("../skills/vibelens/assets/stategraph-viewer/", import.meta.url);
const output = pathToFileURL(
  path.resolve(process.env.BO_BROWSER_EVIDENCE || "docs/review/spatial-routing/engine") + path.sep,
);
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const name = req.url.slice(1).split("?")[0];
    if (!name) {
      res.writeHead(200, { "content-type": "text/html" });
      return res.end(
        '<body style="margin:0;background:#f6f8fa;font-family:Segoe UI"><main id="gallery"></main></body>',
      );
    }
    if (name.includes("..")) throw Error("Invalid asset");
    if (name === "routing-caption-scene.json") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(
        await readFile(new URL("../tests/fixtures/routing-caption-scene.json", import.meta.url)),
      );
    }
    const data = await readFile(new URL(name, assets));
    res.writeHead(200, {
      "content-type": name.endsWith(".wasm") ? "application/wasm" : "text/javascript",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BO_BROWSER_EXECUTABLE,
});
const errors = [],
  results = {};
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("http://127.0.0.1:" + server.address().port);
  results.geometry = await page.evaluate(async () => {
    const { AvoidLib } = await import("/routing-libavoid.vendor.js");
    await AvoidLib.load(new URL("/libavoid.wasm", location.href).href);
    const { routeScene } = await import("/routing-engine.js"),
      { ObstacleIndex } = await import("/routing-geometry.js");
    const obstacles = [{ key: "wall", id: "wall", kind: "glyph", x: 100, y: 0, r: 40, level: 0 }];
    const edges = [
      {
        id: "one",
        from: "a",
        to: "b",
        type: "call",
        a: { x: 0, y: 0, level: 0 },
        b: { x: 200, y: 0, level: 0 },
      },
    ];
    const cache = new Map(),
      scene = { style: "orthogonal", obstacles, edges, parents: [] };
    const initial = await routeScene(scene, AvoidLib.getInstance(), cache);
    const moved = {
      ...scene,
      obstacles: [{ ...obstacles[0], x: 30, y: initial.routes.get("one")[1].y }],
    };
    const after = await routeScene(moved, AvoidLib.getInstance(), cache);
    const clear = (snapshot, answer) =>
      snapshot.edges.every(
        (e) =>
          answer.routes.has(e.id) &&
          new ObstacleIndex(snapshot.obstacles).clear(answer.routes.get(e.id), e),
      );
    const bundleEdges = Array.from({ length: 6 }, (_, i) => ({
      id: "bundle" + i,
      from: "s" + i,
      to: "t" + i,
      type: "call",
      a: { x: 0, y: i * 12, level: 0 },
      b: { x: 600, y: i * 12, level: 0 },
    }));
    const bundled = await routeScene(
      { style: "bus", obstacles: [], parents: [], edges: bundleEdges },
      AvoidLib.getInstance(),
    );
    const multi = {
      ...scene,
      spatial: true,
      obstacles: [obstacles[0], { ...obstacles[0], key: "middle", x: 100, level: 100 }],
      edges: [{ ...edges[0], b: { x: 200, y: 0, level: 200 } }],
    };
    const cross = await routeScene(multi, AvoidLib.getInstance());
    const rectangleScene = {
      ...scene,
      obstacles: [{ ...obstacles[0], kind: "region", w: 70, h: 30, r: 40 }],
    };
    const rectangle = await routeScene(rectangleScene, AvoidLib.getInstance());
    const rounded = await routeScene(
      { ...rectangleScene, style: "rounded" },
      AvoidLib.getInstance(),
    );
    const { clearScopePorts } = await import("/routing-ports.js");
    const portChecks = [];
    for (const shape of ["rectangle", "circle"]) {
      const scope = {
        key: "scope",
        id: "scope",
        kind: "region",
        x: 0,
        y: 0,
        r: 100,
        level: 0,
        ...(shape === "rectangle" ? { w: 200, h: 200 } : {}),
      };
      const portScene = {
        style: "rounded",
        parents: [],
        obstacles: [
          scope,
          { key: "child", id: "child", kind: "glyph", x: 85, y: 0, r: 35, level: 0 },
        ],
        edges: [
          {
            id: "scope-edge",
            from: "scope",
            to: "target",
            sourceRegion: true,
            type: "call",
            a: { x: 100, y: 0, level: 0 },
            b: { x: 300, y: 0, level: 0 },
          },
        ],
      };
      const blocked = await routeScene(portScene, AvoidLib.getInstance());
      const fixed = { ...portScene, edges: clearScopePorts(portScene.edges, portScene.obstacles) };
      const routed = await routeScene(fixed, AvoidLib.getInstance());
      const port = fixed.edges[0].a;
      portChecks.push({
        shape,
        blocked: blocked.stats,
        fixed: routed.stats,
        clear: clear(fixed, routed),
        original: portScene.edges[0].a,
        port,
        target: fixed.edges[0].b,
        onBoundary:
          shape === "rectangle"
            ? Math.abs(Math.max(Math.abs(port.x), Math.abs(port.y)) - 100) < 1e-7
            : Math.abs(Math.hypot(port.x, port.y) - 100) < 1e-7,
      });
      const ordinary = { ...portScene.edges[0], sourceRegion: false };
      if (clearScopePorts([ordinary], portScene.obstacles)[0] !== ordinary)
        throw Error("Ordinary icon ports must remain at their exact centres");
    }
    return {
      initial: initial.stats,
      after: after.stats,
      clear: clear(scene, initial) && clear(moved, after),
      paths: [...initial.routes],
      moved: [...after.routes],
      bundles: bundled.stats,
      bundledPaths: [...bundled.routes],
      cross: [...cross.routes],
      rectangle: { ...rectangle.stats, clear: clear(rectangleScene, rectangle) },
      portChecks,
      rounded: {
        ...rounded.stats,
        clear: clear(rectangleScene, rounded),
        points: rounded.routes.get("one"),
      },
    };
  });
  assert.equal(
    results.geometry.clear,
    true,
    "Actual routed segments avoid obstacles before and after unrelated obstacle movement",
  );
  assert.ok(
    results.geometry.initial.wasm > 0,
    "The real browser Wasm engine handled a blocked route",
  );
  assert.ok(
    results.geometry.bundles.bundles > 0 && results.geometry.bundles.routed === 6,
    "Different source nodes share a typed trunk without losing edge IDs",
  );
  assert.equal(results.geometry.cross.length, 1);
  assert.equal(results.geometry.rectangle.clear, true);
  assert.ok(results.geometry.rectangle.wasm > 0, "Rectangle uses real Wasm obstacle routing");
  assert.ok(results.geometry.rounded.clear, "Rounded elbows retain obstacle clearance");
  assert.ok(results.geometry.rounded.points.length > results.geometry.rectangle.routed + 2);
  for (const check of results.geometry.portChecks) {
    assert.equal(check.blocked.unresolved, 1);
    assert.equal(check.fixed.unresolved, 0);
    assert.ok(check.clear && check.onBoundary);
    assert.deepEqual(check.original, { x: 100, y: 0, level: 0 });
    assert.deepEqual(check.target, { x: 300, y: 0, level: 0 });
  }
  results.captionChannels = await page.evaluate(async () => {
    const { AvoidLib } = await import("/routing-libavoid.vendor.js");
    const { routeScene } = await import("/routing-engine.js");
    const { ObstacleIndex } = await import("/routing-geometry.js");
    const A = AvoidLib.getInstance();
    const blocked = {
      style: "orthogonal",
      parents: [],
      obstacles: [
        { key: "caption:a", kind: "label", id: "a", x: 100, y: 0, w: 80, h: 35, level: 0 },
      ],
      edges: [
        {
          id: "label-wall",
          from: "a",
          to: "b",
          type: "call",
          a: { x: 0, y: 0, level: 0 },
          b: { x: 200, y: 0, level: 0 },
        },
      ],
    };
    const fallback = await routeScene(blocked, A);
    const nodes = Array.from({ length: 28 }, (_, i) => ({
      key: `n:${i}`,
      id: `f:${i}`,
      kind: "glyph",
      x: i * 170,
      y: 100,
      r: 28,
      level: 0,
    }));
    const labels = nodes.map((n) => ({
      key: `label:${n.id}`,
      id: n.id,
      kind: "label",
      x: n.x,
      y: 150,
      w: 140,
      h: 26,
      level: 0,
    }));
    const edges = Array.from({ length: 12 }, (_, i) => ({
      id: `call:${i}`,
      from: nodes[i].id,
      to: nodes[i + 12].id,
      type: "call",
      fromLayer: "code",
      toLayer: "code",
      a: { x: nodes[i].x, y: 100, level: 0 },
      b: { x: nodes[i + 12].x, y: 100, level: 0 },
    }));
    const variants = [];
    for (const style of ["orthogonal", "rounded", "bus"]) {
      const scene = { style, parents: [], obstacles: [...nodes, ...labels], edges };
      const index = new ObstacleIndex(scene.obstacles);
      const answer = await routeScene(scene, A);
      variants.push({
        style,
        ...answer.stats,
        valid: edges.every((edge) => {
          const route = answer.routes.get(edge.id);
          return (
            route?.length >= 2 &&
            index.clear(route, edge) &&
            JSON.stringify(route[0]) === JSON.stringify(edge.a) &&
            JSON.stringify(route.at(-1)) === JSON.stringify(edge.b)
          );
        }),
      });
    }
    return {
      fallback: {
        ...fallback.stats,
        clear: new ObstacleIndex(blocked.obstacles).clear(
          fallback.routes.get("label-wall"),
          blocked.edges[0],
        ),
      },
      variants,
    };
  });
  assert.ok(results.captionChannels.fallback.wasm > 0, "Real libavoid receives caption rectangles");
  assert.ok(results.captionChannels.fallback.clear);
  assert.ok(
    results.captionChannels.variants.every(
      (v) => v.valid && v.unresolved === 0 && v.channelRoutes === 12,
    ),
    "Dense function rows retain every clear, identity-preserving channel route",
  );
  results.realCaptionScene = await page.evaluate(async () => {
    // This geometry was captured from the actual colleague-files-trial viewer.
    // The former shared navigator lost 12 edges by choosing a path through a
    // different expanded scope. All 108 routes must now pass full certification.
    const scene = await (await fetch("/routing-caption-scene.json")).json();
    const { routeScene } = await import("/routing-engine.js");
    const { AvoidLib } = await import("/routing-libavoid.vendor.js");
    const { ObstacleIndex } = await import("/routing-geometry.js");
    const started = performance.now();
    const answer = await routeScene(scene, AvoidLib.getInstance());
    const elapsedMs = performance.now() - started;
    const index = new ObstacleIndex(scene.obstacles);
    return {
      ...answer.stats,
      elapsedMs,
      expected: scene.edges.length,
      invalid: scene.edges.flatMap((edge) => {
        const route = answer.routes.get(edge.id);
        const clear = route?.length >= 2 && index.clear(route, edge);
        const endpoints =
          route &&
          JSON.stringify(route[0]) === JSON.stringify(edge.a) &&
          JSON.stringify(route.at(-1)) === JSON.stringify(edge.b);
        return clear && endpoints
          ? []
          : [
              {
                id: edge.id,
                clear,
                endpoints,
                a: edge.a,
                b: edge.b,
                first: route?.[0],
                last: route?.at(-1),
              },
            ];
      }),
      certified: scene.edges.every((edge) => {
        const route = answer.routes.get(edge.id);
        return (
          route?.length >= 2 &&
          index.clear(route, edge) &&
          JSON.stringify(route[0]) === JSON.stringify(edge.a) &&
          JSON.stringify(route.at(-1)) === JSON.stringify(edge.b)
        );
      }),
    };
  });
  assert.equal(results.realCaptionScene.expected, 108);
  assert.equal(results.realCaptionScene.routed, results.realCaptionScene.expected);
  assert.equal(results.realCaptionScene.unresolved, 0);
  assert.equal(results.realCaptionScene.certified, true);
  assert.ok(
    results.realCaptionScene.scopedNavigation > 0,
    "The fallback preserves unrelated scope boundaries",
  );
  results.icons = await page.evaluate(async () => {
    const { nodeTypes } = await import("/graph-core.js"),
      { legendGlyph } = await import("/glyphs.js"),
      { nodeGeometry, spatialLegend } = await import("/spatial-geometry.js");
    const images = spatialLegend(nodeTypes),
      results = [];
    const gallery = document.querySelector("#gallery");
    gallery.style.cssText =
      "display:grid;grid-template-columns:repeat(5,1fr);gap:24px;padding:36px";
    for (const [type, style] of Object.entries(nodeTypes)) {
      const geometry = nodeGeometry(type),
        dense = nodeGeometry(type, true),
        card = document.createElement("article");
      card.style.cssText =
        "border-bottom:1px solid #dce3e9;padding:16px;display:flex;align-items:center;gap:12px";
      const icon = legendGlyph(type, style);
      icon.style.cssText = "width:42px;height:42px";
      const image = new Image();
      image.src = images.get(type);
      image.width = image.height = 56;
      const title = document.createElement("span");
      title.textContent = style.label;
      card.append(icon, image, title);
      gallery.append(card);
      geometry.computeBoundingBox();
      results.push({
        type,
        icon: geometry.userData.icon,
        object: geometry.userData.object,
        family: geometry.userData.family,
        vertices: geometry.attributes.position.count,
        denseVertices: dense.attributes.position.count,
        thickness: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
        finite: [...geometry.attributes.position.array].every(Number.isFinite),
      });
      geometry.dispose();
      dense.dispose();
    }
    await Promise.all([...document.images].map((img) => img.decode()));
    return results;
  });
  assert.deepEqual(
    results.icons.map((node) => node.type).sort(),
    [
      "code-directory",
      "code-endpoint",
      "code-file",
      "code-class",
      "code-function",
      "code-parameter",
      "code-unresolved",
      "code-reference",
      "unknown",
      "business",
      "function",
      "state",
      "decision",
      "resource",
      "data",
      "effect",
      "wait",
      "store",
      "dataset",
      "column",
      "query",
      "write",
      "transaction",
      "transform",
    ].sort(),
    "Every semantic and source type has a corresponding planar icon and solid object",
  );
  assert.ok(results.icons.every((n) => n.family === "VibeLens solids"));
  assert.equal(results.icons.find((n) => n.type === "store").object, "tiered-database");
  assert.equal(results.icons.find((n) => n.type === "resource").object, "stacked-crates");
  assert.ok(
    new Set(results.icons.map((n) => n.icon)).size >= 18,
    "Semantic silhouettes distinguish node types",
  );
  assert.ok(
    results.icons.every((n) => n.finite && n.thickness > 0.1 && n.denseVertices < n.vertices),
    "Real volumetric meshes offer reduced detail for dense graphs",
  );
  await page.screenshot({ path: fileURLToPath(new URL("icons.png", output)) });
  assert.deepEqual(errors, []);
  results.passed = true;
} catch (error) {
  results.error = String(error.stack || error);
  throw error;
} finally {
  await writeFile(new URL("results.json", output), JSON.stringify({ ...results, errors }, null, 2));
  await browser.close();
  server.close();
}
console.log(
  "PASS: real libavoid, obstacle invalidation, typed bundles, cross-layer route and matched 2D/3D icons.",
);
