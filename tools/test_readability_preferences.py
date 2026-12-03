"""Load an old viewer's HTTP preferences into current assets without migration edits."""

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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preferences", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument(
        "--recording",
        type=Path,
        default=ROOT
        / "docs/review/2026-11-06-coupling-flow/concept-browser/focused-recording.json",
    )
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    original = args.preferences.read_bytes()
    preferences = json.loads(original)
    prefix = "business-observer.layout.v2:" + preferences["project_id"]
    expected = json.loads(preferences["entries"][prefix + ":view:business"])
    result = {"passed": False, "checks": [], "page_errors": [], "failed_resources": []}
    server = subprocess.Popen(
        [
            "node",
            str(ROOT / "tools/serve_readability_viewer.mjs"),
            str(args.recording),
            "",
            str(args.preferences),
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
    try:
        ready = json.loads(lines.get(timeout=20))
        with sync_playwright() as driver:
            browser = driver.chromium.launch(
                headless=True,
                executable_path=os.environ.get("BO_BROWSER_EXECUTABLE"),
                args=["--enable-unsafe-swiftshader"],
            )
            page = browser.new_page(viewport={"width": 1920, "height": 1080})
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
                    "window.graphDebug?.graph && !graphDebug.layoutBusy && !graphDebug.geometryBusy && !graphDebug.sourceBusy",
                    timeout=60000,
                )

            def snapshot():
                return page.evaluate(
                    """({camera:graphDebug.camera,algorithm:graphDebug.layoutAlgorithm,
                    positions:Object.fromEntries(graphDebug.graph.boxes.map(b=>[b.id,{x:b.x,y:b.y,pinned:!!b.pinned}])),
                    open:graphDebug.graph.boxes.filter(b=>b.open).map(b=>b.id),
                    nodes:[...graphDebug.graph.all.keys()]})"""
                )

            def check(name, passed, **evidence):
                result["checks"].append({"case": name, "passed": bool(passed), **evidence})

            page.goto(ready["url"] + "?lang=zh-CN", wait_until="domcontentloaded")
            settle()
            loaded = snapshot()
            result["initial"] = loaded
            check(
                "old selected view restored",
                page.locator("#analysis-view").input_value() == "business",
            )
            check("old grouping algorithm restored", loaded["algorithm"] == expected["algorithm"])
            pins = {
                key: value for key, value in expected["positions"].items() if value.get("pinned")
            }
            check("baseline includes a real manually dragged pin", bool(pins))
            check(
                "old pin coordinates restored exactly",
                all(loaded["positions"].get(key) == value for key, value in pins.items()),
                expected=pins,
            )
            expected_camera = {
                "scale": expected["camera"]["scale"],
                "pan": {"x": expected["camera"]["x"], "y": expected["camera"]["y"]},
            }
            check(
                "old saved camera restored exactly",
                loaded["camera"] == expected_camera,
                expected=expected_camera,
                actual=loaded["camera"],
            )
            check("old fold state restored", sorted(loaded["open"]) == sorted(expected["expanded"]))
            page.screenshot(path=str(args.out / "imported-business.png"))

            # Loading the retained recording must keep the imported pin, too.
            page.select_option("#record-list", ready["recording"])
            settle()
            recorded = snapshot()
            result["recorded"] = recorded
            check(
                "opening recording preserves imported pin",
                all(recorded["positions"].get(key) == value for key, value in pins.items()),
            )
            page.click("#arrange")
            settle()
            check(
                "new layout preserves imported pin",
                all(snapshot()["positions"].get(key) == value for key, value in pins.items()),
            )

            # A second old preset has expanded containers, providing positive
            # evidence that this is more than restoring an empty fold list.
            old_functions = json.loads(preferences["entries"][prefix + ":view:functions"])
            page.select_option("#analysis-view", "functions")
            settle()
            functions = snapshot()
            result["functions"] = functions
            expected_open = set(old_functions["expanded"]) & set(functions["nodes"])
            check(
                "old expanded function owners restore",
                bool(expected_open) and expected_open <= set(functions["open"]),
                expected=sorted(expected_open),
                actual=functions["open"],
            )
            page.screenshot(path=str(args.out / "imported-functions.png"))
            check(
                "old preference file remains byte-identical",
                args.preferences.read_bytes() == original,
            )
            check(
                "no browser or resource errors",
                not result["page_errors"] and not result["failed_resources"],
            )
            result["passed"] = all(item["passed"] for item in result["checks"])
            result["preferences_sha256"] = hashlib.sha256(original).hexdigest()
            browser.close()
    except Exception as error:
        result.update(error=str(error), traceback=traceback.format_exc())
    finally:
        server.terminate()
        try:
            server.wait(timeout=10)
        except subprocess.TimeoutExpired:
            server.kill()
        (args.out / "result.json").write_text(
            json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(
            json.dumps(
                {
                    "passed": result["passed"],
                    "error": result.get("error"),
                    "checks": result["checks"],
                },
                ensure_ascii=False,
            )
        )
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
