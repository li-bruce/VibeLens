"""Exercise set layouts with unchanged real recording data and maintained assets.

The local fixture only writes in-memory personal preferences. Layout identity,
pin persistence, native pointer movement, folding and 3D lifting are UI checks;
they are not a new execution or acceptance of the recorded business application.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import queue
import subprocess
import threading
import traceback

from playwright.sync_api import sync_playwright
from layout_browser_checks import check_cross_layer_controls
from band_interaction_checks import check_band_interactions

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument(
    "--recording",
    type=Path,
    default=ROOT / "docs/review/2026-11-06-coupling-flow/concept-browser/focused-recording.json",
)
parser.add_argument("--out", type=Path, default=ROOT / ".validation/set-layout-browser")
args = parser.parse_args()
args.out.mkdir(parents=True, exist_ok=False)
source_hash = hashlib.sha256(args.recording.read_bytes()).hexdigest()
result = {"passed": False, "checks": [], "page_errors": [], "failed_resources": []}
server = subprocess.Popen(
    ["node", str(ROOT / "tools/serve_recording_viewer.mjs"), str(args.recording)],
    cwd=ROOT,
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
    text=True,
    encoding="utf-8",
    creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
)
lines = queue.Queue()
threading.Thread(target=lambda: lines.put(server.stdout.readline()), daemon=True).start()
try:
    ready = json.loads(lines.get(timeout=20))
    with sync_playwright() as driver:
        browser = driver.chromium.launch(
            headless=True,
            executable_path=os.environ.get("BO_BROWSER_EXECUTABLE"),
            args=["--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(viewport={"width": 1600, "height": 1050})
        page.on("pageerror", lambda e: result["page_errors"].append(str(e)))
        page.on(
            "response",
            lambda r: (
                result["failed_resources"].append({"url": r.url, "status": r.status})
                if r.status >= 400
                else None
            ),
        )

        def settle():
            # Let scheduled rendering submit the current routing epoch before
            # polling its busy flags; an old idle frame is not completion.
            page.evaluate(
                "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))"
            )
            page.wait_for_function(
                "() => window.graphDebug?.graph && !graphDebug.layoutBusy && !graphDebug.geometryBusy && !graphDebug.sourceBusy",
                timeout=60000,
            )
            page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")

        def positions():
            return page.evaluate(
                "Object.fromEntries(graphDebug.graph.boxes.map(b=>[b.id,{x:b.x,y:b.y}]))"
            )

        def signature():
            return page.evaluate(
                "JSON.stringify({nodes:[...graphDebug.graph.all.keys()].sort(),edges:graphDebug.graph.edges.map(e=>[e.id,e.from,e.to,e.type]).sort()})"
            )

        def choose(algorithm):
            page.select_option("#layout-method", algorithm)
            page.wait_for_function(
                "id=>graphDebug.layoutAlgorithm===id && !graphDebug.layoutBusy",
                arg=algorithm,
                timeout=60000,
            )
            settle()

        def open_snapshot(show_all=True):
            # The fixture has no live source scanner. Open its retained recording
            # before choosing all layers so the viewer uses recorded evidence.
            page.wait_for_function(
                "id=>[...document.querySelector('#record-list').options].some(o=>o.value===id)",
                arg=ready["recording"],
            )
            page.select_option("#record-list", ready["recording"])
            page.wait_for_function("id=>graphDebug.view?.replay?.id===id", arg=ready["recording"])
            settle()
            if show_all:
                ruler = page.locator("#layer-controls canvas")
                ruler.click(position={"x": ruler.bounding_box()["width"] - 18, "y": 20})
                settle()

        try:
            page.goto(ready["url"] + "?lang=en", wait_until="domcontentloaded")
            settle()
            open_snapshot()
            if page.locator("#layered-toggle").inner_text().strip() == "3D":
                page.click("#layered-toggle")
                settle()
            page.click("#collapse")
            settle()
            baseline = signature()
            for algorithm in ["sets", "sets-circle", "sets-align", "sets-grid"]:
                choose(algorithm)
                assert signature() == baseline, "Layout rewrote graph identity or relations"
                groups = page.evaluate("graphDebug.layoutSets")
                assert groups, "No grouping envelopes rendered"
                assert all(g["w"] > 0 and g["h"] > 0 for g in groups)
                page.screenshot(path=str(args.out / (algorithm + ".png")))
                result["checks"].append(
                    {
                        "algorithm": algorithm,
                        "sets": len(groups),
                        "nodes": len(positions()),
                        "identities_unchanged": True,
                    }
                )
            # Model a real user drag before changing layout; pin through the menu.
            choose("sets")
            previous_positions = positions()
            choose("sets-grid")
            page.click("#undo-layout")
            settle()
            assert page.locator("#layout-method").input_value() == "sets"
            assert positions() == previous_positions
            result["checks"].append({"case": "undo method and geometry", "exact": True})
            # A named source-free view can be reloaded independently of the all-
            # elements draft. View coordinates are intentionally scoped by preset.
            page.select_option("#analysis-view", "business")
            settle()
            choose("sets")
            baseline = signature()
            target = page.evaluate(
                "graphDebug.graph.boxes.find(b=>graphDebug.presentation.glyphs.has(b.id)).id"
            )
            before_drag = positions()[target]
            pointer = page.locator("#semantic [data-node-id]").evaluate_all(
                "(els,id)=>{const e=els.find(e=>e.dataset.nodeId===id);return {x:Number(e.dataset.screenX),y:Number(e.dataset.screenY)}}",
                target,
            )
            page.mouse.move(pointer["x"], pointer["y"])
            page.mouse.down()
            page.mouse.move(pointer["x"] + 65, pointer["y"] + 38, steps=12)
            page.mouse.up()
            settle()
            assert positions()[target] != before_drag, "Pointer drag did not move the selected node"
            page.locator("#semantic [data-node-id]").evaluate_all(
                "(els,id)=>els.find(e=>e.dataset.nodeId===id).click()", target
            )
            page.locator("#viewport").focus()
            page.keyboard.press("Shift+F10")
            page.click("#pin")
            pinned = positions()[target]
            choose("sets-circle")
            assert (
                positions()[target] == pinned
            ), f"Pin changed after layout: {positions()[target]} != {pinned}"
            # Await the exact server acknowledgement before reload, not a timeout.
            page.wait_for_function(
                '() => document.querySelector("#layout-method").value === "sets-circle"'
            )
            for _ in range(60):
                saved = page.request.get(
                    ready["url"].split("/graph")[0] + "/api/preferences"
                ).json()
                if any(
                    json.loads(v).get("algorithm") == "sets-circle"
                    for v in saved["entries"].values()
                    if isinstance(v, str) and v.startswith("{")
                ):
                    break
                page.wait_for_timeout(50)
            else:
                raise AssertionError("Layout preference not acknowledged")
            # Reload starts in live mode. A source-free preset prevents requesting
            # a live code index that this immutable recording cannot supply.
            page.select_option("#analysis-view", "business")
            settle()
            page.reload(wait_until="domcontentloaded")
            settle()
            open_snapshot(show_all=False)
            page.click("#collapse")
            settle()
            assert page.locator("#layout-method").input_value() == "sets-circle"
            assert positions()[target] == pinned
            result["checks"].append(
                {"case": "pin and acknowledged reload", "target": target, "exact": True}
            )
            page.click("#expand")
            settle()
            expanded = positions()
            choose("sets")
            assert all(key in positions() for key in expanded)
            page.click("#collapse")
            settle()
            assert positions()[target] == pinned
            result["checks"].append(
                {
                    "case": "expand arrange collapse",
                    "nodes_expanded": len(expanded),
                    "pinned_root_unchanged": True,
                }
            )
            # Reuse the same planar solution when arranging the layered renderer.
            page.click("#layered-toggle")
            settle()
            assert page.evaluate("graphDebug.graph.banded") is False
            page.click("#arrange")
            settle()
            assert page.evaluate("graphDebug.spatialPositions")
            spatial_before = page.evaluate("graphDebug.spatialPositions")
            choose("sets-grid")
            page.click("#undo-layout")
            settle()
            assert page.locator("#layout-method").input_value() == "sets"
            assert page.evaluate("graphDebug.spatialPositions") == spatial_before
            result["checks"].append({"case": "3D undo method and geometry", "exact": True})
            page.screenshot(path=str(args.out / "shared-3d-seeds.png"))
            page.click("#layered-toggle")
            settle()
            assert page.evaluate("graphDebug.graph.banded") is True
            assert signature() == baseline
            result["checks"].append({"case": "2D/3D switch", "same_graph": True})
            page.select_option("#analysis-view", "business")
            settle()
            page.goto(ready["url"] + "?lang=zh-CN", wait_until="domcontentloaded")
            settle()
            open_snapshot(show_all=False)
            assert page.locator('#layout-method option[value="sets"]').inner_text() == "分组布局"
            choose("sets")
            page.screenshot(path=str(args.out / "grouped-zh-CN.png"))
            for view in ["business", "states", "rules", "api", "project", "functions", "database"]:
                page.select_option("#analysis-view", view)
                settle()
                page.click("#collapse")
                settle()
                choose("sets")
                page.click("#fit")
                settle()
                candidate = page.evaluate(
                    """async () => {
                    const {displayChildren}=await import('/graph-layers.js');
                    const g=graphDebug.displayGraph;
                    return g.boxes.find(b=>graphDebug.presentation.glyphs.has(b.id)
                        && displayChildren(g,b.id).length)?.id;
                    }"""
                )
                if candidate:
                    camera = page.evaluate("graphDebug.camera")
                    anchor = positions()[candidate]
                    pointer = page.locator("#semantic [data-node-id]").evaluate_all(
                        "(els,id)=>{const e=els.find(e=>e.dataset.nodeId===id);return {x:+e.dataset.screenX,y:+e.dataset.screenY}}",
                        candidate,
                    )
                    page.mouse.dblclick(pointer["x"], pointer["y"])
                    settle()
                    assert page.evaluate("graphDebug.camera") == camera, "Expansion moved camera"
                    assert (
                        positions()[candidate] == anchor
                    ), f"{view}: expansion anchor {positions()[candidate]} != {anchor}"
                    regions = page.evaluate("graphDebug.displayGraph.regions")
                    assert regions, f"{view}: double-click did not open a region"
                    assert all(r.get("shape") == "rect" for r in regions)
                    result["checks"].append(
                        {
                            "case": "native double-click",
                            "view": view,
                            "target": candidate,
                            "camera_unchanged": True,
                            "anchor_unchanged": True,
                            "rectangular_regions": len(regions),
                        }
                    )
                page.click("#expand")
                settle()
                bands = page.evaluate("graphDebug.layerBands")
                assert bands, f"No layer band for {view}"
                assert all(b["top"] <= b["y"] and b["bottom"] >= b["y"] + b["h"] for b in bands)
                page.screenshot(path=str(args.out / (view + "-zh-CN.png")))
                result["checks"].append(
                    {
                        "case": "layer view",
                        "view": view,
                        "nodes": len(positions()),
                        "bands": [b["id"] for b in bands],
                    }
                )
            open_snapshot()
            page.click("#collapse")
            settle()
            choose("sets")
            for width in [1600, 1920]:
                page.set_viewport_size({"width": width, "height": 1050})
                page.click("#arrange")
                settle()
                bands = page.evaluate("graphDebug.layerBands")
                assert len(bands) >= 7, "Missing occupied semantic bands"
                assert all(b["top"] <= b["y"] and b["bottom"] >= b["y"] + b["h"] for b in bands)
                page.screenshot(path=str(args.out / f"landscape-{width}.png"))
                result["checks"].append(
                    {"case": "landscape bands", "width": width, "bands": len(bands)}
                )
            choose("cluster")
            assert len(page.evaluate("graphDebug.layerBands")) >= 7
            ruler = page.locator("#layer-controls canvas")
            ruler.click(position={"x": 60, "y": 89})
            page.keyboard.press("Alt+ArrowUp")
            settle()
            assert page.evaluate("graphDebug.layerBands[0].id") == "state"
            result["checks"].append(
                {"case": "default cluster and native layer reordering", "passed": True}
            )
            check_band_interactions(page, settle, args.out, result)
            open_snapshot()
            page.click("#collapse")
            settle()
            check_cross_layer_controls(page, settle, open_snapshot, choose, args.out, result)
            assert not result["page_errors"], result["page_errors"]
            assert not result["failed_resources"], result["failed_resources"]
            assert hashlib.sha256(args.recording.read_bytes()).hexdigest() == source_hash
            result.update(passed=True, recording_sha256=source_hash, recording_unchanged=True)
        except Exception as error:
            result["error"] = str(error)
            result["traceback"] = traceback.format_exc()
            page.screenshot(path=str(args.out / "failure.png"), timeout=10000)
        finally:
            browser.close()
finally:
    server.terminate()
    server.wait(timeout=15)
    (args.out / "result.json").write_text(
        json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8", newline="\n"
    )
print(
    json.dumps(
        {"passed": result["passed"], "checks": len(result["checks"]), "out": str(args.out)},
        ensure_ascii=False,
    )
)
raise SystemExit(not result["passed"])
