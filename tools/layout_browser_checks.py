"""Actual UI checks for captions and transient cross-layer transfers."""

from playwright.sync_api import TimeoutError as PlaywrightTimeout


def check_cross_layer_controls(page, settle, open_snapshot, choose, out, result):
    """Reuse the recording fixture; never inject events or alter business facts."""
    choose("sets")
    caption_data = page.evaluate(
        """() => ({scale:graphDebug.camera.scale, glyphs:graphDebug.presentation.glyphs.size,
        names:graphDebug.planarCaptions.map(c=>({id:c.id,text:c.text}))})"""
    )
    assert caption_data["scale"] < 0.24 and caption_data["glyphs"] > 30
    assert len(caption_data["names"]) == caption_data["glyphs"], caption_data
    assert all(name["text"].strip("…\n ") for name in caption_data["names"])
    result["checks"].append({"case": "overview captions retained", **caption_data})
    page.screenshot(path=str(out / "captions-and-bands.png"))

    sample_source = """ids => {
        const replay=graphDebug.view?.replay;
        const event=replay?.event;
        return {
            ids:[...ids],
            painted:graphDebug.paintedEdges.filter(id=>ids.includes(id)),
            paths:(graphDebug.layers.enabled?graphDebug.spatial.edgePorts:graphDebug.planarPorts)
                .filter(edge=>ids.includes(edge.id)).map(edge=>edge.id),
            active:[...graphDebug.activeEdges],
            moving:graphDebug.transferPoints.filter(point=>ids.includes(point.id)).map(point=>point.id),
            sampled_at:performance.now(),
            event:{id:event?.id,seq:event?.seq,observed_at:event?.observed_at,index:replay?.index}
        };
    }"""

    def cross_ids():
        return page.evaluate(
            """async () => {
            const {isCrossLayer}=await import('/edge-visibility.js');
            const g=graphDebug.displayGraph;
            return graphDebug.presentation.edges.filter(e=>isCrossLayer(e,g.byId)).map(e=>e.id);
            }"""
        )

    def cross_state():
        return page.evaluate(sample_source, cross_ids())

    def wait_cross_state(ids, phase, timeout):
        """Capture one animation frame; a second RPC could land in the idle gap."""
        handle = page.wait_for_function(
            "({ids,phase}) => { const state=("
            + sample_source
            + """)(ids);
            const matches = phase==='moving' ? state.moving.length>0
                : phase==='active' ? state.active.length>0
                : state.active.length===0 && state.painted.length===0;
            return matches ? state : false;
            }""",
            arg={"ids": ids, "phase": phase},
            timeout=timeout,
        )
        try:
            return handle.json_value()
        finally:
            handle.dispose()

    assert page.locator("#cross-layer-links").get_attribute("aria-pressed") == "false"
    static = cross_state()
    assert static["ids"] and not static["painted"] and not static["paths"], static
    page.click("#cross-layer-links")
    settle()
    shown = cross_state()
    assert set(shown["painted"]) == set(shown["ids"])
    assert shown["paths"]
    page.screenshot(path=str(out / "cross-links-enabled.png"))
    page.click("#cross-layer-links")
    settle()
    page.click("#expand")
    settle()
    page.click("#expand")
    settle()
    choose("sets")
    result["checks"].append(
        {
            "case": "cross-layer rest switch",
            "hidden": len(static["ids"]),
            "shown": len(shown["paths"]),
        }
    )
    result["checks"].append(
        {"case": "recording alignment", **page.evaluate("graphDebug.layoutAlignment")}
    )

    for mode in ["2D", "3D"]:
        if page.locator("#layered-toggle").inner_text().strip() != mode:
            page.click("#layered-toggle")
            settle()
        page.select_option("#record-list", page.locator("#record-list").input_value())
        settle()
        assert not cross_state()["painted"]
        page.select_option("#replay-grain", "events")
        options = page.locator("#replay-events option").evaluate_all("els=>els.map(e=>e.value)")
        witness = None
        for option in options[1:]:
            page.select_option("#replay-events", option)
            ids = cross_ids()
            try:
                witness = wait_cross_state(ids, "moving", timeout=2200)
            except PlaywrightTimeout:
                continue
            assert witness["painted"] and witness["moving"], witness
            assert set(witness["painted"]) <= set(witness["active"]), witness
            page.screenshot(path=str(out / (mode + "-triggered.png")))
            # A held step repeats the animation, with a static gap between loops.
            # Verify the renderer's completion callback closes that reveal too.
            completed = wait_cross_state(ids, "idle", timeout=10000)
            assert not completed["active"] and not completed["painted"], completed
            break
        assert witness, f"No recorded cross-layer transfer rendered in {mode}"
        # Reopening the recording stops the held-step animation using a real UI
        # action. Its current-event edge reveal must not leak into static viewing.
        page.select_option("#record-list", page.locator("#record-list").input_value())
        settle()
        assert not cross_state()["painted"] and not cross_state()["paths"]
        result["checks"].append(
            {
                "case": "triggered-only connections",
                "mode": mode,
                "witness": witness,
                "completed": completed,
            }
        )
    # Reduced motion still explains the triggered connection, without particles.
    page.emulate_media(reduced_motion="reduce")
    page.select_option("#replay-grain", "events")
    page.select_option("#replay-events", option)
    reduced = wait_cross_state(cross_ids(), "active", timeout=30000)
    assert reduced["painted"] and not reduced["moving"], reduced
    completed = wait_cross_state(reduced["ids"], "idle", timeout=10000)
    assert not completed["active"] and not completed["painted"], completed
    page.select_option("#record-list", page.locator("#record-list").input_value())
    settle()
    assert not cross_state()["painted"]
    page.emulate_media(reduced_motion="no-preference")
    result["checks"].append(
        {
            "case": "reduced motion reveals and clears without arrows",
            "passed": True,
            "witness": reduced,
            "completed": completed,
        }
    )
    page.click("#cross-layer-links")
    page.select_option("#analysis-view", "business")
    settle()
    page.wait_for_function(
        """async () => {
        const response=await fetch('/api/preferences');
        const saved=await response.json();
        return Object.values(saved.entries||{}).some(entry=>
            typeof entry === 'string' && entry.startsWith('{') &&
            JSON.parse(entry).showCrossLayerLinks === true);
        }"""
    )
    # Source-free view avoids asking the immutable fixture for a live code scan.
    page.reload(wait_until="domcontentloaded")
    settle()
    open_snapshot(show_all=False)
    assert page.locator("#cross-layer-links").get_attribute("aria-pressed") == "true"
    result["checks"].append({"case": "connection preference survives reload", "passed": True})
