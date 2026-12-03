/** Exact caption geometry captured from the file-sharing browser regression. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { performance } from "node:perf_hooks";
import { placeLabels } from "../skills/vibelens/assets/stategraph-viewer/label-placement.js";

const intersects = (a, b) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-7 &&
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-7;
const report = { passed: false, checks: [] };
const out = process.env.BO_LABEL_EVIDENCE || ".validation/readability-20261203";
fs.mkdirSync(out, { recursive: true });
try {
  for (const name of ["caption-placement", "caption-placement-wrapped"]) {
    const input = JSON.parse(fs.readFileSync(`tests/fixtures/${name}.json`, "utf8"));
    const original = JSON.stringify(input);
    const start = performance.now();
    const plan = placeLabels(input.items, input.obstacles, input.scale);
    const elapsed = performance.now() - start;
    const labels = [...plan.placements.values()];
    assert.equal(labels.length, input.items.length, "No label may be removed");
    assert.equal(plan.diagnostics.unresolved, 0, `${name} contains an actual overlap`);
    for (let i = 0; i < labels.length; i++) {
      const label = labels[i];
      const source = input.items.find((item) => item.id === label.id);
      assert.equal(label.w, source.w, "Avoidance must not shrink a caption");
      assert.equal(label.h, source.h, "Avoidance must not shrink a caption");
      assert.ok(Math.abs(label.x - source.preferred.x) * input.scale <= 84 + 1e-6);
      assert.ok(Math.abs(label.y - source.preferred.y) * input.scale <= 84 + 1e-6);
      for (const other of labels.slice(i + 1))
        assert.equal(intersects(label, other), false, `${label.id} overlaps ${other.id}`);
      for (const glyph of input.obstacles)
        assert.equal(intersects(label, glyph), false, `${label.id} overlaps glyph ${glyph.id}`);
    }
    const reversed = placeLabels([...input.items].reverse(), input.obstacles, input.scale);
    assert.deepEqual(
      [...reversed.placements],
      [...plan.placements],
      "Placement must be stable across input ordering",
    );
    assert.equal(JSON.stringify(input), original, "Captured inputs must remain immutable");
    report.checks.push({
      case: name,
      labels: labels.length,
      milliseconds: elapsed,
      ...plan.diagnostics,
    });
  }
  report.passed = true;
} catch (error) {
  report.error = error.stack;
  throw error;
} finally {
  fs.writeFileSync(`${out}/label-placement-final.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}
