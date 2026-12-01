"""Native separator drag, relationship inventory and horizontal routing checks."""

import json


def check_band_interactions(page, settle, out, result):
    """Operate the retained recording through real pointer and form controls."""

    def geometry():
        return page.evaluate(
            """() => ({bands:graphDebug.layerBands, camera:graphDebug.camera,
          nodes:Object.fromEntries(graphDebug.graph.boxes.map(b=>[b.id,{x:b.x,y:b.y}])),
          ids:graphDebug.graph.edges.map(e=>e.id).sort()})"""
        )

    before = geometry()
    canvas = page.locator("canvas:visible").all()
    canvas = max(canvas, key=lambda el: el.bounding_box()["width"])
    box = canvas.bounding_box()
    band = before["bands"][0]
    x = box["x"] + 290
    y = box["y"] + before["camera"]["pan"]["y"] + band["bottom"] * before["camera"]["scale"]
    page.mouse.move(x, y)
    assert canvas.evaluate("el=>el.style.cursor") == "ns-resize"
    page.mouse.down()
    page.mouse.move(x, y + 45, steps=8)
    page.mouse.up()
    settle()
    after = geometry()
    shift = 45 / before["camera"]["scale"]
    assert abs(after["bands"][0]["bottom"] - band["bottom"] - shift) < 0.01
    assert after["camera"] == before["camera"] and after["ids"] == before["ids"]
    for a, b in zip(before["bands"][1:], after["bands"][1:]):
        assert abs(b["y"] - a["y"] - shift) < 0.01
    page.screenshot(path=str(out / "resized-band.png"))
    page.click("#undo-layout")
    settle()
    restored = geometry()
    assert restored["nodes"] == before["nodes"]
    assert restored["bands"] == before["bands"]
    result["checks"].append(
        {"case": "native separator drag and undo", "shift": shift, "camera_preserved": True}
    )

    # Count facts separately from folding/filtering and the display-only switch.
    def inventory():
        return page.evaluate(
            """async () => {
        const {layerOf}=await import('/graph-layers.js');
        const g=graphDebug.graph, d=graphDebug.displayGraph;
        const count=(edges, nodes)=>{
          const pairs={}; let missing=0;
          for(const e of edges){
            const a=nodes.get(e.from),b=nodes.get(e.to);
            if(!a||!b){missing++;continue;}
            const key=layerOf(a.node||a)+'>'+layerOf(b.node||b);
            pairs[key]=(pairs[key]||0)+1;
          } return {pairs,total:edges.length,missing};
        };
        return {model:count(graphDebug.view.model.edges,new Map(graphDebug.view.model.nodes.map(n=>[n.id,n]))),
          projected:count(g.edges,g.byId),
          presentation:count(graphDebug.presentation.edges,d.byId),
          painted:count(graphDebug.presentation.edges.filter(e=>graphDebug.paintedEdges.includes(e.id)),d.byId)};
        }"""
        )

    hidden = inventory()
    page.click("#cross-layer-links")
    settle()
    shown = inventory()
    assert hidden["model"] == shown["model"] and hidden["projected"] == shown["projected"]
    assert shown["presentation"] == shown["painted"]
    assert shown["presentation"]["missing"] == 0
    assert page.evaluate("graphDebug.planarPorts.length") == shown["painted"]["total"]
    result["checks"].append(
        {
            "case": "relation inventory and visible endpoint integrity",
            "hidden": hidden,
            "shown": shown,
        }
    )
    page.click("#cross-layer-links")
    page.select_option("#analysis-view", "business")
    settle()
    page.click("#expand")
    settle()
    page.click("#arrange")
    settle()
    for style in ["straight", "curve", "orthogonal", "rounded", "bus"]:
        page.select_option("#edge-routing", style)
        settle()
        report = page.evaluate(
            """() => ({solver:graphDebug.metrics.routeSolver,
            edges:graphDebug.paintedEdges, paths:graphDebug.planarPorts.map(p=>p.id)})"""
        )
        (out / ("dense-" + style + ".json")).write_text(
            json.dumps(report, indent=2), encoding="utf-8"
        )
        assert set(report["edges"]) == set(report["paths"]), report
        page.screenshot(path=str(out / ("horizontal-" + style + ".png")))
        result["checks"].append({"case": "horizontal route mode", "style": style, **report})
    page.select_option("#analysis-view", "functions")
    settle()
    page.click("#expand")
    settle()
    page.click("#arrange")
    settle()
    for style in ["rounded", "bus", "curve"]:
        page.select_option("#edge-routing", style)
        if (
            style == "curve"
            and page.locator("#edge-bundling").get_attribute("aria-pressed") != "true"
        ):
            page.click("#edge-bundling")
        settle()
        report = page.evaluate(
            """() => ({solver:graphDebug.metrics.routeSolver,
          edges:graphDebug.paintedEdges,paths:graphDebug.planarPorts.map(e=>e.id)})"""
        )
        if report["solver"].get("unresolved"):
            scene = page.evaluate(
                """async style=>{
              const {planarScene}=await import('/routing-scene.js');
              const {ObstacleIndex,obstacleContains}=await import('/routing-geometry.js');
              const p=graphDebug.presentation;
              const scene=planarScene(graphDebug.displayGraph,{...p,edges:p.edges.filter(e=>graphDebug.paintedEdges.includes(e.id))},style,graphDebug.camera.scale);
              const idx=new ObstacleIndex(scene.obstacles);
              return {scene,failed:scene.edges.filter(e=>graphDebug.metrics.routeSolver.failures.includes(e.id)).map(e=>({edge:e,
                blocked:idx.items.filter(o=>!idx.excluded(o,e)&&(obstacleContains(o,e.a)||obstacleContains(o,e.b))) }))};
            }""",
                style,
            )
            (out / "unresolved-scene.json").write_text(
                json.dumps(scene, indent=2), encoding="utf-8"
            )
        assert set(report["edges"]) == set(report["paths"]), report
        page.screenshot(path=str(out / ("dense-" + style + ".png")))
        result["checks"].append({"case": "dense function routing", "style": style, **report})
    page.select_option("#edge-routing", "curve")
