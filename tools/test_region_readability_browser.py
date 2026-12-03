"""Compare nested-region paint using an immutable recording and real viewer controls.

HTTP response getters expose existing Pixi/Three paint objects without changing
layout, styling, graph facts or source files. Before and after use the same
recording, controls, camera gestures and viewport.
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
RECORDING = ROOT / "docs/review/2026-11-06-coupling-flow/concept-browser/focused-recording.json"

# Read-only inspection is deliberately served to the test browser, not stored in
# product assets. The same getters inspect the old and new implementations.
PAINT_GETTER = """
    get regionPaintAudit() {
      const owners = new Map([...renderPool].map(([key,item])=>[item.object,key]));
      return scene.children.map((object,index)=>({
        key:owners.get(object),index,alpha:object.alpha,text:object.text,
        paint:(object.context?.instructions||[]).map(i=>({
          action:i.action,color:i.data?.style?.color,alpha:i.data?.style?.alpha
        }))
      }));
    },
"""
VIEWER_GETTER = """
  get regionPaintAudit() { return renderer.regionPaintAudit; },
  get spatialPaintAudit() {
    if(!spatial?.model) return null;
    return {
      shells:spatial.group.children.filter(o=>o.userData.volume).map(o=>({
        id:o.userData.volume.id,layer:o.userData.volume.layer,
        opacity:o.material.opacity,color:o.material.color.getHex(),
        depthWrite:o.material.depthWrite,depthTest:o.material.depthTest,
        order:o.renderOrder,projection:o.userData.volume.projection
      })),
      glyphs:(spatial.pickable||[]).flatMap(m=>m.userData.ids.map((id,i)=>({
        id,source:spatial.model.byId.get(id).color,
        rgb:Array.from(m.instanceColor.array.slice(i*3,i*3+3)),
        opacity:m.material.opacity,transparent:m.material.transparent
      }))),
      borders:spatial.group.children.filter(o=>o.userData.regionBorder).map(o=>({
        id:o.userData.regionBorder.id,layer:o.userData.regionBorder.layer,
        opacity:o.material.opacity
      }))
    };
  },
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--compare", type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    assets = args.assets or ROOT / "skills/vibelens/assets/stategraph-viewer"
    hashes = {
        path.name: hashlib.sha256(path.read_bytes()).hexdigest()
        for path in assets.iterdir()
        if path.is_file()
    }
    recording_hash = hashlib.sha256(RECORDING.read_bytes()).hexdigest()
    result = {
        "passed": False,
        "recording_sha256": recording_hash,
        "checks": [],
        "views": {},
        "page_errors": [],
        "failed_resources": [],
    }
    server = subprocess.Popen(
        [
            "node",
            str(ROOT / "tools/serve_readability_viewer.mjs"),
            str(RECORDING),
            str(assets.resolve()),
        ],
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
            page = browser.new_page(viewport={"width": 1920, "height": 1080})

            def expose(route):
                response = route.fetch()
                body = response.text().replace("\r\n", "\n")
                if route.request.url.endswith("/renderer.js"):
                    marker = "  return {\n    draw,"
                    assert body.count(marker) == 1
                    body = body.replace(marker, "  return {\n" + PAINT_GETTER + "    draw,")
                else:
                    marker = "window.graphDebug = {"
                    assert body.count(marker) == 1
                    body = body.replace(marker, marker + VIEWER_GETTER)
                route.fulfill(response=response, body=body)

            page.route("**/renderer.js", expose)
            page.route("**/viewer.js", expose)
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
                page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                page.wait_for_function(
                    "window.graphDebug?.graph && !graphDebug.layoutBusy && !graphDebug.geometryBusy && !graphDebug.sourceBusy",
                    timeout=60000,
                )
                page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")

            def check(name, passed, **evidence):
                result["checks"].append({"case": name, "passed": bool(passed), **evidence})

            def geometry():
                return page.evaluate(
                    """({
                  camera:graphDebug.layers.enabled?graphDebug.spatial.camera:graphDebug.camera,
                  positions:graphDebug.layers.enabled?graphDebug.spatialPositions:
                    Object.fromEntries(graphDebug.graph.boxes.map(b=>[b.id,{x:b.x,y:b.y}])),
                  identity:{nodes:[...graphDebug.graph.all.keys()].sort(),
                    edges:graphDebug.graph.edges.map(e=>[e.id,e.from,e.to,e.type]).sort()}
                })"""
                )

            def point(node):
                return page.locator("#semantic [data-node-id]").evaluate_all(
                    "(els,id)=>{const e=els.find(e=>e.dataset.nodeId===id);return e?{x:+e.dataset.screenX,y:+e.dataset.screenY}:null}",
                    node,
                )

            def select(node):
                p = point(node)
                page.mouse.click(p["x"], p["y"])
                settle()
                # A collapsed owner is represented by its region; the accessible
                # control is the same select handler if a circle occupies its point.
                if node not in page.evaluate("graphDebug.selectedNodes"):
                    page.locator("#semantic [data-node-id]").evaluate_all(
                        "(els,id)=>els.find(e=>e.dataset.nodeId===id)?.click()", node
                    )
                    settle()

            def capture(key):
                item = geometry()
                item.update(
                    page.evaluate(
                        """({
                  selected:graphDebug.selectedNodes,
                  regions:graphDebug.displayGraph.regions.map(r=>({id:r.id,depth:r.depth,x:r.x,y:r.y,w:r.w,h:r.h})),
                  paint:graphDebug.regionPaintAudit,
                  spatial:graphDebug.layers.enabled?graphDebug.spatialPaintAudit:null,
                  glyphs:[...graphDebug.presentation.glyphs],
                  captions:graphDebug.planarCaptions,
                  emphasis:[...document.querySelectorAll('#semantic [data-node-id]')].map(e=>({id:e.dataset.nodeId,emphasis:e.dataset.emphasis}))
                })"""
                    )
                )
                result["views"][key] = item
                page.screenshot(path=str(args.out / (key + ".png")))
                return item

            # The viewer polls live HTTP resources, so its own settled geometry
            # is the readiness condition rather than global network inactivity.
            page.goto(ready["url"] + "?lang=zh-CN", wait_until="domcontentloaded")
            settle()
            page.select_option("#record-list", ready["recording"])
            settle()
            ruler = page.locator("#layer-controls canvas")
            ruler.click(position={"x": ruler.bounding_box()["width"] - 18, "y": 20})
            settle()
            for view in ("all", "functions", "project"):
                if page.locator("#layered-toggle").inner_text().strip() == "3D":
                    page.click("#layered-toggle")
                    settle()
                if view == "all":
                    ruler.click(position={"x": ruler.bounding_box()["width"] - 18, "y": 20})
                else:
                    page.select_option("#analysis-view", view)
                settle()
                page.click("#collapse")
                page.select_option("#layout-method", "sets")
                settle()
                for _ in range(4):
                    page.click("#expand")
                    settle()
                page.click("#arrange")
                settle()
                page.click("#fit")
                settle()
                focus = page.evaluate(
                    """view=>{
                    const boxes=graphDebug.graph.boxes;
                    return (view!=='project'?boxes.find(b=>b.id==='facts'||/FileService\\.facts/.test(b.id)):
                      boxes.find(b=>b.open&&graphDebug.presentation.regions.has(b.id)))?.id;
                }""",
                    view,
                )
                assert focus, "The retained case needs an expanded focus region"
                before = geometry()
                select(focus)
                after = geometry()
                check("select preserves layout, identity and camera", after == before, view=view)
                selected = capture(view + "-2d")
                check("expanded region paint is present", len(selected["regions"]) > 0, view=view)
                if view == "all":
                    # This retained case has sibling regions within each plane.
                    # Deep parent chains are covered by the separate style test.
                    check(
                        "full graph includes multiple region surfaces", len(selected["regions"]) > 5
                    )
                    continue
                if view == "functions":
                    p = point(focus)
                    page.mouse.move(p["x"], p["y"])
                    page.mouse.wheel(0, -600)
                    settle()
                    capture(view + "-2d-detail")
                    check(
                        "pointer zoom retains identity",
                        geometry()["identity"] == before["identity"],
                    )
                    page.click("#fit")
                    settle()
                # Folding through the visible owner uses the same native double
                # click as normal browsing; reopening may re-layout its children.
                previous_camera = geometry()["camera"]
                was_open = page.evaluate("id=>graphDebug.graph.byId.get(id).open", focus)
                p = point(focus)
                page.mouse.dblclick(p["x"], p["y"])
                settle()
                check(
                    "double click changes expansion",
                    page.evaluate("id=>graphDebug.graph.byId.get(id).open", focus) != was_open,
                    view=view,
                )
                check("fold keeps camera", geometry()["camera"] == previous_camera, view=view)
                p = point(focus)
                page.mouse.dblclick(p["x"], p["y"])
                settle()
                check(
                    "double click restores expansion",
                    page.evaluate("id=>graphDebug.graph.byId.get(id).open", focus) == was_open,
                    view=view,
                )
                check("reopen keeps camera", geometry()["camera"] == previous_camera, view=view)
                page.click("#layered-toggle")
                settle()
                page.click("#fit")
                settle()
                for _ in range(4):
                    page.click("#zoom-in")
                    settle()
                old = geometry()
                # Select a second visible identity then the focus owner so both
                # rebuild and incremental emphasis paths are exercised.
                other = page.evaluate(
                    "id=>[...graphDebug.presentation.glyphs].find(n=>n!==id)", focus
                )
                select(other)
                select(focus)
                check("3D emphasis keeps positions and camera", geometry() == old, view=view)
                focused = capture(view + "-3d")
                check(
                    "3D retained graph identity",
                    geometry()["identity"] == before["identity"],
                    view=view,
                )
                page.locator("#viewport").focus()
                page.keyboard.press("Escape")
                settle()
                clear = page.evaluate("graphDebug.spatialPaintAudit")
                result["views"][view + "-3d"]["cleared"] = clear
                check(
                    "Escape clears 3D selection",
                    not page.evaluate("graphDebug.selectedNodes"),
                    view=view,
                )
                check("clear keeps 3D camera and layout", geometry() == old, view=view)
                if args.compare:
                    check(
                        "focus never changes 3D fill opacity",
                        [(r["id"], r["opacity"]) for r in focused["spatial"]["shells"]]
                        == [(r["id"], r["opacity"]) for r in clear["shells"]],
                        view=view,
                    )
                    check(
                        "focus never washes out 3D glyph colors",
                        focused["spatial"]["glyphs"] == clear["glyphs"],
                        view=view,
                    )
                    check(
                        "region border emphasis clears",
                        bool(clear["borders"])
                        and all(r["opacity"] == 0.48 for r in clear["borders"]),
                        view=view,
                    )
            check(
                "no browser or resource errors",
                not result["page_errors"] and not result["failed_resources"],
            )
            check(
                "recording bytes unchanged",
                hashlib.sha256(RECORDING.read_bytes()).hexdigest() == recording_hash,
            )
            check(
                "assets unchanged",
                all(
                    hashlib.sha256((assets / n).read_bytes()).hexdigest() == h
                    for n, h in hashes.items()
                ),
            )
            if args.compare:
                baseline = json.loads(args.compare.read_text(encoding="utf-8"))
                for key, item in result["views"].items():
                    old = baseline["views"][key]
                    check(
                        "before-after identities unchanged",
                        item["identity"] == old["identity"],
                        view=key,
                    )
                    check(
                        "before-after camera unchanged", item["camera"] == old["camera"], view=key
                    )
                    check(
                        "before-after positions unchanged",
                        item["positions"] == old["positions"],
                        view=key,
                    )
                    if item["spatial"]:
                        check(
                            "3D region opacity stays within budget",
                            all(
                                0 < r["opacity"] <= 0.05 and not r["depthWrite"] and r["depthTest"]
                                for r in item["spatial"]["shells"]
                            ),
                            view=key,
                        )
                    else:
                        nodes = [
                            p for p in item["paint"] if (p.get("key") or "").startswith("node:")
                        ]
                        regions = [
                            p for p in item["paint"] if (p.get("key") or "").startswith("region:")
                        ]
                        check(
                            "every visible node and name remains opaque",
                            bool(nodes) and all(p["alpha"] == 1 for p in nodes),
                            view=key,
                        )
                        check(
                            "region backgrounds precede foreground nodes",
                            max(p["index"] for p in regions) < min(p["index"] for p in nodes),
                            view=key,
                        )
                        fills = [[i for i in p["paint"] if i["action"] == "fill"] for p in regions]
                        check(
                            "each region has one nonaccumulating pale fill",
                            all(
                                len(f) == 1
                                and f[0]["alpha"] == 1
                                and min((f[0]["color"] >> s) & 255 for s in (16, 8, 0)) >= 240
                                for f in fills
                            ),
                            view=key,
                        )
                        groups = [
                            p
                            for p in item["paint"]
                            if (p.get("key") or "").startswith("layout-set:")
                        ]
                        check(
                            "overlapping layout groups cannot accumulate fill",
                            all(i["action"] != "fill" for p in groups for i in p["paint"]),
                            view=key,
                        )
            result["passed"] = all(c["passed"] for c in result["checks"])
            browser.close()
            browser = None
    except Exception as error:
        result.update(error=str(error), traceback=traceback.format_exc())
    finally:
        if browser:
            try:
                browser.close()
            except Exception:
                pass  # Playwright's context may have already closed after a failure.
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
        (args.out / "result.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        (args.out / "asset-files-sha256.json").write_text(
            json.dumps(hashes, indent=2), encoding="utf-8"
        )
        (args.out / "diagnostic-injection.txt").write_text(
            PAINT_GETTER + VIEWER_GETTER, encoding="utf-8"
        )
        print(
            json.dumps(
                {
                    "passed": result["passed"],
                    "checks": len(result["checks"]),
                    "failed": [c for c in result["checks"] if not c["passed"]],
                    "error": result.get("error"),
                },
                ensure_ascii=False,
            )
        )
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
