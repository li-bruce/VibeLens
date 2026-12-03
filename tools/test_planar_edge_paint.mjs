/** Compare drawing commands with captured pre-extraction traces, not new code. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import {
  bezierAt,
  strokeRelation,
  drawRelationArrow,
} from "../skills/vibelens/assets/stategraph-viewer/planar-edge-paint.js";

const fixture = JSON.parse(
  await readFile(new URL("../tests/fixtures/planar-edge-paint.json", import.meta.url), "utf8"),
);

/** Record the public Graphics protocol; no Pixi, DOM or GPU allocation needed. */
function graphic() {
  const commands = [];
  const surface = new Proxy(
    { commands },
    {
      get: (target, key) =>
        key in target
          ? target[key]
          : (...args) => {
              commands.push([key, ...args]);
              return surface;
            },
    },
  );
  return surface;
}

const original = JSON.stringify(fixture);
for (const expected of fixture.cases) {
  const path = fixture.paths[expected.path],
    style = fixture.styles[expected.style],
    line = graphic(),
    arrow = graphic();
  strokeRelation(line, path, style, expected.width, expected.alpha);
  drawRelationArrow(arrow, path, style, expected.scale);
  const commands = [...line.commands, ...arrow.commands];
  assert.equal(commands.length, expected.count);
  assert.equal(
    createHash("sha256").update(JSON.stringify(commands)).digest("hex"),
    expected.sha256,
    `Legacy command parity for path ${expected.path}, style ${expected.style}, scale ${expected.scale}`,
  );
  assert.deepEqual(
    [0, 0.5, 0.84, 1].map((t) => bezierAt(path, t)),
    expected.samples,
  );
}
assert.equal(
  JSON.stringify(fixture),
  original,
  "Painting must not change accepted routes or styles",
);
console.log(`PASS: ${fixture.cases.length} legacy stroke/arrow traces and immutable route samples`);
