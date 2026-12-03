"""Compare real recording layouts using native browser interactions.

The recording is read-only. Before/after runs use identical viewport, presets,
folding and routing choices. Metrics measure actual rendered caption bounds;
they never treat invisible labels or deleted graph elements as an improvement.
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

ROOT = Path(__file__).resolve().parents[1]
VIEWS = ("functions", "business", "states", "rules", "api", "project", "database")


def caption_metrics(captions, camera, viewport):
    """Count positive-area overlaps in visible, actually painted label bounds."""
    scale, pan = camera["scale"], camera["pan"]
    labels, clipped = [], []
    for caption in captions:
        box = dict(caption)
        box.update(
            x=caption["x"] * scale + pan["x"],
            y=caption["y"] * scale + pan["y"],
            w=caption["w"] * scale,
            h=caption["h"] * scale,
        )
        if (
            box["x"] + box["w"] > 0
            and box["y"] + box["h"] > 0
            and box["x"] < viewport["width"]
            and box["y"] < viewport["height"]
        ):
            labels.append(box)
        if (
            box["x"] < 0
            or box["y"] < 0
            or box["x"] + box["w"] > viewport["width"]
            or box["y"] + box["h"] > viewport["height"]
        ):
            clipped.append(box["id"])
    pairs = []
    for index, left in enumerate(labels):
        for right in labels[index + 1 :]:
            if left["id"] == right["id"]:
                continue
            width = min(left["x"] + left["w"], right["x"] + right["w"]) - max(left["x"], right["x"])
            height = min(left["y"] + left["h"], right["y"] + right["h"]) - max(
                left["y"], right["y"]
            )
            if width > 0.5 and height > 0.5:
                pairs.append(
                    {"left": left["id"], "right": right["id"], "area": round(width * height, 2)}
                )
    return {
        "painted": len(captions),
        "visible": len(labels),
        "clipped": clipped,
        "overlap_pairs": len(pairs),
        "overlap_area_px": round(sum(item["area"] for item in pairs), 2),
        "truncated": sum(
            "…" in str(item.get("text", "")) or "..." in str(item.get("text", ""))
            for item in labels
        ),
        "pairs": pairs,
    }


def route_caption_metrics(paths, captions, edges):
    """Measure unrelated text crossings against the renderer's own polyline.

    End labels are excluded because leaving/entering a node is not an unrelated
    crossing. A one-world-unit inset avoids counting tangent contact as damage.
    """
    if paths is None:
        return {"available": False}
    endpoints = {edge[0]: set(edge[1:3]) for edge in edges}

    def intersects(start, end, rectangle):
        left, top = rectangle["x"] + 1, rectangle["y"] + 1
        right, bottom = rectangle["x"] + rectangle["w"] - 1, rectangle["y"] + rectangle["h"] - 1
        dx, dy = end["x"] - start["x"], end["y"] - start["y"]
        low, high = 0, 1
        for p, q in (
            (-dx, start["x"] - left),
            (dx, right - start["x"]),
            (-dy, start["y"] - top),
            (dy, bottom - start["y"]),
        ):
            if abs(p) < 1e-12:
                if q < 0:
                    return False
            elif p < 0:
                low = max(low, q / p)
            else:
                high = min(high, q / p)
            if low > high:
                return False
        return True

    crossings = []
    for path in paths:
        points = path.get("points", [])
        for caption in captions:
            if caption["id"] in endpoints.get(path["id"], set()) | {
                path.get("from"),
                path.get("to"),
            }:
                continue
            if any(intersects(start, end, caption) for start, end in zip(points, points[1:])):
                crossings.append({"edge": path["id"], "caption": caption["id"]})
    return {
        "available": True,
        "routed_edges": len(paths),
        "crossings": len(crossings),
        "pairs": crossings,
    }


def route_direction_mismatches(paths, scene):
    """Verify actual animation paths still run from the declared source to target."""
    if paths is None or scene is None:
        return None
    declared = {edge["id"]: edge for edge in scene["edges"]}
    mismatches = []
    for path in paths:
        edge, points = declared.get(path["id"]), path.get("points", [])
        if not edge or not points:
            mismatches.append(path["id"])
            continue
        if any(
            abs(actual[axis] - expected[axis]) > 1e-6
            for actual, expected in ((points[0], edge["a"]), (points[-1], edge["b"]))
            for axis in ("x", "y")
        ):
            mismatches.append(path["id"])
    return mismatches


def relation_caption_metrics(titles, captions, camera, viewport):
    """Check actual edge-title rectangles against other titles and node names."""
    edge_titles = [{**title, "id": "edge:" + title["id"]} for title in titles]
    metrics = caption_metrics([*captions, *edge_titles], camera, viewport)
    pairs = [
        pair
        for pair in metrics["pairs"]
        if pair["left"].startswith("edge:") or pair["right"].startswith("edge:")
    ]
    return {"painted": len(titles), "overlap_pairs": len(pairs), "pairs": pairs}


def tool_occlusions(captions, camera, viewport, tools):
    """Compare canvas-local world labels with real floating-tool screen bounds."""
    scale, pan = camera["scale"], camera["pan"]
    pairs = []
    for caption in captions:
        left = caption["x"] * scale + pan["x"] + viewport["x"]
        top = caption["y"] * scale + pan["y"] + viewport["y"]
        right, bottom = left + caption["w"] * scale, top + caption["h"] * scale
        for tool in tools:
            width = min(right, tool["x"] + tool["width"]) - max(left, tool["x"])
            height = min(bottom, tool["y"] + tool["height"]) - max(top, tool["y"])
            if width > 0.5 and height > 0.5:
                pairs.append(
                    {
                        "caption": caption["id"],
                        "tool": tool["selector"],
                        "area": round(width * height, 2),
                    }
                )
    return pairs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--recording",
        type=Path,
        default=ROOT
        / "docs/review/2026-11-06-coupling-flow/concept-browser/focused-recording.json",
    )
    parser.add_argument("--assets", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--compare", type=Path)
    parser.add_argument("--views", nargs="+", choices=VIEWS, default=VIEWS)
    parser.add_argument(
        "--export-caption-input",
        type=Path,
        help="Capture the first selected view for an offline placement regression, then exit.",
    )
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    asset_root = args.assets or ROOT / "skills/vibelens/assets/stategraph-viewer"
    asset_hashes = {
        path.relative_to(asset_root).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in sorted(asset_root.rglob("*"))
        if path.is_file()
    }
    (args.out / "asset-files-sha256.json").write_text(
        json.dumps(asset_hashes, indent=2), encoding="utf-8"
    )
    source_hash = hashlib.sha256(args.recording.read_bytes()).hexdigest()
    result = {
        "passed": False,
        "viewport": {"width": 1920, "height": 1080},
        "recording_sha256": source_hash,
        "assets": str(args.assets or "maintained"),
        "views": {},
        "checks": [],
        "failures": [],
        "page_errors": [],
        "failed_resources": [],
    }
    command = ["node", str(ROOT / "tools/serve_readability_viewer.mjs"), str(args.recording)]
    if args.assets:
        command.append(str(args.assets.resolve()))
    server = subprocess.Popen(
        command,
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
    )
    lines = queue.Queue()
    threading.Thread(target=lambda: lines.put(server.stdout.readline()), daemon=True).start()
    browser = None
    try:
        ready = json.loads(lines.get(timeout=20))
        with sync_playwright() as driver:
            browser = driver.chromium.launch(
                headless=True,
                executable_path=os.environ.get("BO_BROWSER_EXECUTABLE"),
                args=["--enable-unsafe-swiftshader"],
            )
            page = browser.new_page(viewport=result["viewport"])
            if args.assets:
                # The old build exposes only route endpoints. Add a read-only
                # diagnostic getter to the HTTP response, keeping the frozen
                # assets and every layout/render instruction byte-identical.
                getter = (
                    "  get planarPaths() { return [...edgePaths].map(([id,path]) => "
                    "({id,points:path.points || []})); },\n"
                )
                marker = "  get planarPorts() {"

                def expose_frozen_paths(route):
                    response = route.fetch()
                    original = response.text()
                    if original.count(marker) != 1 or "get planarPaths()" in original:
                        raise AssertionError("Unexpected frozen viewer diagnostic interface")
                    route.fulfill(response=response, body=original.replace(marker, getter + marker))

                page.route("**/viewer.js", expose_frozen_paths)
                (args.out / "diagnostic-injection.txt").write_text(
                    "HTTP response only; frozen asset files, layout and renderer are unchanged.\n"
                    "Inserted immediately before get planarPorts():\n" + getter,
                    encoding="utf-8",
                )
                result["diagnostic_injection"] = (
                    "Read-only edgePaths getter in viewer.js HTTP response"
                )
            page.on("pageerror", lambda error: result["page_errors"].append(str(error)))
            page.on(
                "response",
                lambda response: (
                    result["failed_resources"].append(
                        {"url": response.url, "status": response.status}
                    )
                    if response.status >= 400
                    else None
                ),
            )

            def settle():
                page.evaluate(
                    "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))"
                )
                page.wait_for_function(
                    "() => window.graphDebug?.graph && !graphDebug.layoutBusy && !graphDebug.geometryBusy && !graphDebug.sourceBusy",
                    timeout=60000,
                )
                page.evaluate(
                    "new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))"
                )

            def positions():
                return page.evaluate(
                    "Object.fromEntries(graphDebug.graph.boxes.map(b=>[b.id,{x:b.x,y:b.y}]))"
                )

            def signature():
                return page.evaluate(
                    "({nodes:[...graphDebug.graph.all.keys()].sort(),edges:graphDebug.graph.edges.map(e=>[e.id,e.from,e.to,e.type]).sort()})"
                )

            def check(name, passed, **details):
                item = {"case": name, "passed": bool(passed), **details}
                result["checks"].append(item)
                if not passed:
                    result["failures"].append(item)

            def choose():
                page.select_option("#layout-method", "sets")
                settle()

            def open_snapshot():
                page.wait_for_function(
                    "id=>[...document.querySelector('#record-list').options].some(o=>o.value===id)",
                    arg=ready["recording"],
                )
                page.select_option("#record-list", ready["recording"])
                page.wait_for_function(
                    "id=>graphDebug.view?.replay?.id===id", arg=ready["recording"]
                )
                settle()

            def pointer(target):
                return page.locator("#semantic [data-node-id]").evaluate_all(
                    "(els,id)=>{const e=els.find(e=>e.dataset.nodeId===id);return e?{x:+e.dataset.screenX,y:+e.dataset.screenY}:null}",
                    target,
                )

            page.goto(ready["url"] + "?lang=zh-CN", wait_until="domcontentloaded")
            settle()
            open_snapshot()
            # Enable the retained full inventory before choosing focused presets,
            # including captured values and source symbols already in the file.
            ruler = page.locator("#layer-controls canvas")
            ruler.click(position={"x": ruler.bounding_box()["width"] - 18, "y": 20})
            settle()
            if page.locator("#layered-toggle").inner_text().strip() == "3D":
                page.click("#layered-toggle")
                settle()
            # Use the same native rounded-orthogonal selector in both runs.
            routing = page.locator("select").evaluate_all(
                "els=>els.map(e=>({id:e.id,options:[...e.options].map(o=>({value:o.value,text:o.text}))})).find(e=>e.options.some(o=>o.value==='rounded'))"
            )
            if routing:
                page.select_option("#" + routing["id"], "rounded")
                settle()
            result["routing"] = routing
            for view in args.views:
                page.select_option("#analysis-view", view)
                settle()
                page.click("#collapse")
                settle()
                choose()
                page.click("#fit")
                settle()
                candidate = page.evaluate(
                    """async()=>{const {displayChildren}=await import('/graph-layers.js');
                    const g=graphDebug.displayGraph;return g.boxes.find(b=>graphDebug.presentation.glyphs.has(b.id)&&displayChildren(g,b.id).length)?.id} """
                )
                if candidate:
                    camera, anchor = page.evaluate("graphDebug.camera"), positions()[candidate]
                    point = pointer(candidate)
                    page.mouse.dblclick(point["x"], point["y"])
                    settle()
                    check(
                        "native expansion keeps camera",
                        page.evaluate("graphDebug.camera") == camera,
                        view=view,
                        target=candidate,
                    )
                    check(
                        "native expansion keeps owner position",
                        positions()[candidate] == anchor,
                        view=view,
                        target=candidate,
                    )
                # New projected roots can appear after the first expansion.
                # Repeat the real toolbar operation until visible IDs stabilize.
                previous_boxes = None
                for _ in range(4):
                    page.click("#expand")
                    settle()
                    current_boxes = sorted(positions())
                    if current_boxes == previous_boxes:
                        break
                    previous_boxes = current_boxes
                identities = signature()
                page.click("#arrange")
                settle()
                page.click("#fit")
                settle()
                check("layout preserves graph identity", signature() == identities, view=view)
                if view == "functions":
                    focus = page.evaluate(
                        "graphDebug.graph.boxes.find(b=>b.id==='facts'||/FileService\\.facts$/.test(b.node?.label||b.label||'')||/FileService\\.facts/.test(b.id))?.id"
                    )
                    if focus:
                        page.locator("#semantic [data-node-id]").evaluate_all(
                            "(els,id)=>els.find(e=>e.dataset.nodeId===id)?.click()", focus
                        )
                        settle()
                    result["focus_node"] = focus
                captured = page.evaluate(
                    """({camera:graphDebug.camera,captions:graphDebug.planarCaptions||[],
                    paths:graphDebug.planarPaths||null,paintedEdges:graphDebug.paintedEdges,rendererMetrics:graphDebug.metrics,
                    routingScene:graphDebug.planarRoutingScene||null,
                    captionDiagnostics:graphDebug.captionDiagnostics||null,
                    regionTitles:graphDebug.planarRegionTitles||graphDebug.regionTitles||null,
                    relationTitles:graphDebug.planarRelationTitles||[],glyphs:[...graphDebug.presentation.glyphs],
                    bands:graphDebug.layerBands,regions:graphDebug.displayGraph.regions,boxes:graphDebug.graph.boxes.map(b=>({id:b.id,x:b.x,y:b.y,w:b.w,h:b.h})),
                    identity:{nodes:[...graphDebug.graph.all.keys()].sort(),edges:graphDebug.graph.edges.map(e=>[e.id,e.from,e.to,e.type]).sort()}})"""
                )
                captured["viewport"] = page.locator("#viewport").bounding_box()
                captured["floating_tools"] = []
                for selector in ("#layer-controls", "#legend-panel", ".view-tools"):
                    for locator in page.locator(selector).all():
                        if locator.is_visible():
                            bounds = locator.bounding_box()
                            if bounds:
                                captured["floating_tools"].append({"selector": selector, **bounds})
                captured["metrics"] = caption_metrics(
                    captured["captions"], captured["camera"], captured["viewport"]
                )
                captured["relation_caption_metrics"] = relation_caption_metrics(
                    captured["relationTitles"],
                    captured["captions"],
                    captured["camera"],
                    captured["viewport"],
                )
                captured["tool_occlusions"] = tool_occlusions(
                    [
                        *captured["captions"],
                        *(captured["regionTitles"] or []),
                        *captured["relationTitles"],
                    ],
                    captured["camera"],
                    captured["viewport"],
                    captured["floating_tools"],
                )
                captured["route_caption_metrics"] = route_caption_metrics(
                    captured["paths"], captured["captions"], captured["identity"]["edges"]
                )
                if captured["paths"] is not None:
                    route_ids = {path["id"] for path in captured["paths"]}
                    captured["missing_route_ids"] = sorted(
                        set(captured["paintedEdges"]) - route_ids
                    )
                captured["route_direction_mismatches"] = route_direction_mismatches(
                    captured["paths"], captured["routingScene"]
                )
                result["views"][view] = captured
                page.screenshot(path=str(args.out / (view + ".png")))
                check(
                    "layer has visible caption evidence",
                    captured["metrics"]["painted"] > 0 and len(captured["glyphs"]) > 0,
                    view=view,
                    captions=captured["metrics"]["painted"],
                    glyphs=len(captured["glyphs"]),
                )
                if args.export_caption_input:
                    inputs = page.evaluate("graphDebug.captionPlacementInputs")
                    if not inputs:
                        raise AssertionError(
                            "The viewer did not expose actual caption placement inputs"
                        )
                    args.export_caption_input.parent.mkdir(parents=True, exist_ok=True)
                    args.export_caption_input.write_text(
                        json.dumps(inputs, ensure_ascii=False, indent=2), encoding="utf-8"
                    )
                    result.update(
                        passed=True, capture_only=True, caption_input=str(args.export_caption_input)
                    )
                    browser.close()
                    browser = None
                    return 0
                if view == "functions" and result.get("focus_node"):
                    # A second screenshot checks the actual reading interaction:
                    # point at the selected function and zoom with the wheel.
                    point = pointer(result["focus_node"])
                    if point:
                        page.mouse.move(point["x"], point["y"])
                        page.mouse.wheel(0, -600)
                        settle()
                        detail = page.evaluate(
                            "({camera:graphDebug.camera,captions:graphDebug.planarCaptions||[],paths:graphDebug.planarPaths||null,rendererMetrics:graphDebug.metrics,relationTitles:graphDebug.planarRelationTitles||[],routingScene:graphDebug.planarRoutingScene||null,captionDiagnostics:graphDebug.captionDiagnostics||null})"
                        )
                        detail["metrics"] = caption_metrics(
                            detail["captions"], detail["camera"], captured["viewport"]
                        )
                        detail["relation_caption_metrics"] = relation_caption_metrics(
                            detail["relationTitles"],
                            detail["captions"],
                            detail["camera"],
                            captured["viewport"],
                        )
                        detail["route_caption_metrics"] = route_caption_metrics(
                            detail["paths"], detail["captions"], captured["identity"]["edges"]
                        )
                        detail["route_direction_mismatches"] = route_direction_mismatches(
                            detail["paths"], detail["routingScene"]
                        )
                        result["function_detail"] = detail
                        page.screenshot(path=str(args.out / "functions-detail.png"))
                        check(
                            "pointer wheel zoom opens readable detail",
                            detail["camera"]["scale"] > captured["camera"]["scale"],
                            before=captured["camera"]["scale"],
                            after=detail["camera"]["scale"],
                        )
                        check("detail zoom preserves graph identity", signature() == identities)
                        page.click("#fit")
                        settle()

            # Drag/pin remains a real pointer operation rather than injected state.
            page.select_option("#analysis-view", "business")
            settle()
            page.click("#collapse")
            settle()
            choose()
            page.click("#fit")
            settle()
            target = page.evaluate(
                "graphDebug.graph.boxes.find(b=>graphDebug.presentation.glyphs.has(b.id))?.id"
            )
            before = positions()[target]
            point = pointer(target)
            page.mouse.move(point["x"], point["y"])
            page.mouse.down()
            page.mouse.move(point["x"] + 65, point["y"] + 38, steps=12)
            page.mouse.up()
            settle()
            check("manual drag changes position", positions()[target] != before, target=target)
            page.locator("#semantic [data-node-id]").evaluate_all(
                "(els,id)=>els.find(e=>e.dataset.nodeId===id).click()", target
            )
            page.locator("#viewport").focus()
            page.keyboard.press("Shift+F10")
            page.click("#pin")
            settle()
            pinned = positions()[target]
            page.click("#arrange")
            settle()
            check("arrange preserves pin", positions()[target] == pinned, target=target)
            page.click("#expand")
            settle()
            page.click("#collapse")
            settle()
            check("fold cycle preserves pin", positions()[target] == pinned, target=target)
            page.wait_for_function(
                "async()=>Object.keys((await (await fetch('/api/preferences')).json()).entries).length>0"
            )
            # Allow the normal preference debounce to flush, then inspect saved data.
            page.wait_for_timeout(700)
            preferences = page.evaluate("fetch('/api/preferences').then(r=>r.json())")
            (args.out / "preferences.json").write_text(
                json.dumps(preferences, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            page.reload(wait_until="domcontentloaded")
            settle()
            open_snapshot()
            page.click("#collapse")
            settle()
            check(
                "reload preserves pin",
                positions().get(target) == pinned,
                target=target,
                expected=pinned,
                actual=positions().get(target),
            )
            page.screenshot(path=str(args.out / "manual-layout-reloaded.png"))
            check(
                "recording remains byte-identical",
                hashlib.sha256(args.recording.read_bytes()).hexdigest() == source_hash,
            )
            check(
                "viewer assets remain unchanged during acceptance",
                all(
                    hashlib.sha256((asset_root / name).read_bytes()).hexdigest() == digest
                    for name, digest in asset_hashes.items()
                ),
            )
            if args.compare:
                baseline = json.loads(args.compare.read_text(encoding="utf-8"))
                comparison = {}
                for view, current in result["views"].items():
                    old = baseline["views"][view]
                    check(
                        "before-after preserve actual IDs",
                        current["identity"] == old["identity"],
                        view=view,
                    )
                    check(
                        "before-after preserve displayed glyph IDs",
                        set(current["glyphs"]) == set(old["glyphs"]),
                        view=view,
                    )
                    check(
                        "all visible glyphs retain captions",
                        current["metrics"]["painted"] == len(current["glyphs"]),
                        view=view,
                    )
                    check(
                        "all painted relations receive routes",
                        not current.get("missing_route_ids"),
                        view=view,
                        missing=current.get("missing_route_ids"),
                    )
                    check(
                        "route endpoints preserve execution direction",
                        current["route_direction_mismatches"] == [],
                        view=view,
                        mismatches=current["route_direction_mismatches"],
                    )
                    check(
                        "captions stay inside viewport",
                        not current["metrics"]["clipped"],
                        view=view,
                        clipped=current["metrics"]["clipped"],
                    )
                    check(
                        "floating tools were measured",
                        len(current["floating_tools"]) == 3,
                        view=view,
                    )
                    check(
                        "overview names avoid floating tools",
                        not current["tool_occlusions"],
                        view=view,
                        occlusions=current["tool_occlusions"],
                    )
                    check(
                        "node caption overlaps do not increase",
                        current["metrics"]["overlap_pairs"] <= old["metrics"]["overlap_pairs"],
                        view=view,
                        before=old["metrics"]["overlap_pairs"],
                        after=current["metrics"]["overlap_pairs"],
                    )
                    check(
                        "all caption reservations are clear",
                        current["captionDiagnostics"] is not None
                        and current["captionDiagnostics"]["unresolved"] == 0,
                        view=view,
                        diagnostics=current["captionDiagnostics"],
                    )
                    check(
                        "relation captions avoid other names",
                        current["relation_caption_metrics"]["overlap_pairs"] == 0,
                        view=view,
                    )
                    if current["route_caption_metrics"]["available"]:
                        check(
                            "routes avoid unrelated node names",
                            current["route_caption_metrics"]["crossings"] == 0,
                            view=view,
                            crossings=current["route_caption_metrics"]["crossings"],
                        )
                    comparison[view] = {
                        "before": old["metrics"],
                        "after": current["metrics"],
                        "routes_before": old.get("route_caption_metrics"),
                        "routes_after": current["route_caption_metrics"],
                    }
                result["comparison"] = comparison
                if result.get("function_detail"):
                    detail = result["function_detail"]
                    check(
                        "local function labels remain separated",
                        detail["metrics"]["overlap_pairs"] == 0,
                    )
                    check(
                        "local caption reservations are clear",
                        detail["captionDiagnostics"] is not None
                        and detail["captionDiagnostics"]["unresolved"] == 0,
                        diagnostics=detail["captionDiagnostics"],
                    )
                    check(
                        "local relation descriptions are present",
                        detail["relation_caption_metrics"]["painted"] > 0,
                    )
                    check(
                        "local relation descriptions avoid other names",
                        detail["relation_caption_metrics"]["overlap_pairs"] == 0,
                    )
                    check(
                        "local routes preserve execution direction",
                        detail["route_direction_mismatches"] == [],
                    )
                    if detail["route_caption_metrics"]["available"]:
                        check(
                            "local routes avoid unrelated node names",
                            detail["route_caption_metrics"]["crossings"] == 0,
                        )
            check("no browser exceptions", not result["page_errors"])
            check("no failing HTTP resources", not result["failed_resources"])
            result["passed"] = not result["failures"]
            browser.close()
            browser = None
    except Exception as error:
        result["error"] = str(error)
        result["traceback"] = traceback.format_exc()
    finally:
        if browser:
            try:
                browser.close()
            except Exception:
                pass
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
        (args.out / "result.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        summary = {
            "passed": result["passed"],
            "error": result.get("error"),
            "failures": [
                {
                    "case": item["case"],
                    "view": item.get("view"),
                    "missing_routes": len(item.get("missing") or []),
                }
                for item in result["failures"]
            ],
            "views": {
                key: {
                    metric: number
                    for metric, number in value["metrics"].items()
                    if metric not in ("pairs", "clipped")
                }
                for key, value in result["views"].items()
            },
        }
        print(json.dumps(summary, ensure_ascii=False))
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
