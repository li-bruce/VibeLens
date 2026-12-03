/** Bound containment paint while preserving readable glyphs and model identity. */
import assert from "node:assert/strict";
import {
  regionAppearance,
  regionDepths,
} from "../skills/vibelens/assets/stategraph-viewer/region-style.js";
import { layerPalette } from "../skills/vibelens/assets/stategraph-viewer/layer-style.js";
import { glyphAppearance } from "../skills/vibelens/assets/stategraph-viewer/glyphs.js";

function luminance(color) {
  const channels = [16, 8, 0].map((shift) => {
    const value = ((color >> shift) & 255) / 255;
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

for (const [layer, color] of Object.entries(layerPalette)) {
  let remaining = 1;
  for (let depth = 0; depth < 64; depth++) {
    const plain = regionAppearance(color, { depth });
    remaining *= 1 - plain.surfaceAlpha;
    for (const emphasis of [{ selected: true }, { related: true }, { core: true }, { dim: true }]) {
      const focused = regionAppearance(color, { depth, ...emphasis });
      assert.equal(focused.fill, plain.fill, `${layer}: selecting ancestors must not darken fill`);
      assert.equal(focused.surfaceAlpha, plain.surfaceAlpha);
    }
    assert.ok(
      contrast(0x30454d, plain.fill) >= 4.5,
      `${layer}: node-name contrast at depth ${depth}`,
    );
    const glyph = glyphAppearance(color);
    assert.ok(contrast(glyph.ink, glyph.fill) >= 4.5, `${layer}: context icon contrast`);
    assert.ok(
      regionAppearance(color, { depth, projection: true }).surfaceAlpha <= plain.surfaceAlpha,
    );
  }
  assert.ok(1 - remaining <= 0.1, `${layer}: ancestor tint budget`);
  const plain = regionAppearance(color),
    selected = regionAppearance(color, { selected: true });
  assert.ok(selected.borderAlpha > plain.borderAlpha && selected.width > plain.width);
}

const nodes = [
  { id: "root", region: true },
  { id: "file", parent: "root", region: false },
  { id: "function", parent: "file", region: true },
  { id: "parameter", parent: "function" },
  { id: "independent", parent: "hidden", region: true },
  { id: "cycle-a", parent: "cycle-b", region: true },
  { id: "cycle-b", parent: "cycle-a", region: true },
];
const original = structuredClone(nodes),
  depths = regionDepths({ nodes });
assert.deepEqual([...depths.values()], [0, 1, 1, 2, 0, 0, 0]);
assert.deepEqual(nodes, original, "Only presentation depth is derived; model facts are unchanged");
assert.deepEqual(regionDepths({ nodes: [...nodes].reverse() }), depths);
assert.ok(Number.isFinite(regionAppearance(0x123456, { depth: NaN }).surfaceAlpha));
console.log(JSON.stringify({ passed: true, layers: Object.keys(layerPalette).length, depths: 64 }));
