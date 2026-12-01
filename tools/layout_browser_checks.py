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

    def cross_state():
        return page.evaluate(
            """async () => {
            const {isCrossLayer}=await import('/edge-visibility.js');
            const g=graphDebug.displayGraph;
            const ids=graphDebug.presentation.edges.filter(e=>isCrossLayer(e,g.byId)).map(e=>e.id);
            const painted=graphDebug.paintedEdges.filter(id=>ids.includes(id));
            const paths=(graphDebug.layers.enabled?graphDebug.spatial.edgePorts:graphDebug.planarPorts)
                .filter(e=>ids.includes(e.id)).map(e=>e.id);
            return {ids,painted,paths,active:graphDebug.activeEdges,
                moving:graphDebug.transferPoints.filter(p=>ids.includes(p.id)).map(p=>p.id)};
            }"""
        )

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
            cross_ids = cross_state()["ids"]
            try:
                page.wait_for_function(
                    "ids=>graphDebug.transferPoints.some(p=>ids.includes(p.id))",
                    arg=cross_ids,
                    timeout=2200,
                )
            except PlaywrightTimeout:
                continue
            witness = cross_state()
            assert witness["painted"] and witness["moving"], witness
            assert set(witness["painted"]) <= set(witness["active"]), witness
            page.screenshot(path=str(out / (mode + "-triggered.png")))
            # A held step repeats the animation, with a static gap between loops.
            # Verify the renderer's completion callback closes that reveal too.
            page.wait_for_function("graphDebug.activeEdges.length === 0", timeout=10000)
            page.wait_for_function(
                "ids=>!graphDebug.paintedEdges.some(id=>ids.includes(id))",
                arg=cross_ids,
                timeout=1000,
            )
            break
        assert witness, f"No recorded cross-layer transfer rendered in {mode}"
        # Reopening the recording stops the held-step animation using a real UI
        # action. Its current-event edge reveal must not leak into static viewing.
        page.select_option("#record-list", page.locator("#record-list").input_value())
        settle()
        assert not cross_state()["painted"] and not cross_state()["paths"]
        result["checks"].append(
            {"case": "triggered-only connections", "mode": mode, "witness": witness}
        )
    # Reduced motion still explains the triggered connection, without particles.
    page.emulate_media(reduced_motion="reduce")
    page.select_option("#replay-grain", "events")
    page.select_option("#replay-events", option)
    page.wait_for_function("graphDebug.activeEdges.length > 0")
    reduced = cross_state()
    assert reduced["painted"] and not reduced["moving"], reduced
    page.wait_for_function("graphDebug.activeEdges.length === 0", timeout=10000)
    page.select_option("#record-list", page.locator("#record-list").input_value())
    settle()
    assert not cross_state()["painted"]
    page.emulate_media(reduced_motion="no-preference")
    result["checks"].append(
        {"case": "reduced motion reveals and clears without arrows", "passed": True}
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
