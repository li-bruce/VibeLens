# Readability browser evidence

The retained colleague-files-trial recording is read-only. These runs exercise the viewer using real Chrome pointer, keyboard and selector interactions. They do not rerun the original business application or establish new business acceptance.

## Before evidence

- baseline-01: harness mistake retained. The identity check compared collapsed projected edges with expanded projected edges, which legitimately differ. Native camera, anchor, drag, pin and reload checks passed.
- baseline-02: corrected arrange-before/after identity comparison. The full retained inventory was not enabled, so this lighter sample is not the final comparison.
- baseline-03: enabled the full retained source/value inventory, matching the supplied screenshot density. Functions: 177 boxes, 108 rendered node captions, scale 17.84%. All seven views and persistence interactions passed.
- baseline-04: same view and actions, with an HTTP-response-only read-only route getter. The exact injected getter is retained in diagnostic-injection.txt. Frozen assets and all layout/render instructions are unchanged. Functions have 334 route/caption crossings; states 11; rules 29. Node-caption-to-node-caption overlaps are zero in the before sample.
- baseline-05: adds painted-route IDs, route solver diagnostics and actual viewport clipping metadata. Use this as the final before sample.

## First integration failure

- after-01: same actual graph identities and interactions pass, but function layout becomes narrow and tall (fit scale 8.8%), 21 node-caption overlaps, 33 unresolved placement reservations, and labels spill toward controls. Route/caption crossings fall to zero but only 87 routes were captured versus 107 before; this cannot be considered a passing visual result. The failure was sent to the layout and parent agents before retesting.

Every run directory retains result.json and screenshots. The exact original recording SHA is stored in each result. No screenshots are altered.

- after-02: horizontal fit recovered to 16.86%, with every actual node/edge and all 108 glyphs preserved. Four caption pairs still overlap. The functions view has 12 missing routes and states has 10; complete worker scenes and route failure details are retained for offline reproduction. Zero crossings here does not imply routing success.
- baseline-06: additionally captures a real pointer-wheel zoom at FileService.facts, to compare local readability as well as the overview. Use this run for the final before/after comparison.

- after-03: all routes are now present (functions 108/108, states 32/32, rules 41/41), with zero route/name crossings. Overview still has two overlapping node-caption pairs (72px2), retained as a failure. Local function zoom has zero node-label overlaps and zero route/name crossings; visual inspection additionally identified crowded edge descriptions, which are not counted by the node-caption metric.

## Integrated retest

- after-04: 101 browser checks pass. Functions retain all 177 boxes, 108 glyphs and every graph identity. All 108 expected routes are rendered; source/target endpoint direction matches the submitted scene. States render 32/32 routes and rules 41/41. Node-caption overlaps and route/name crossings are zero in all seven overview views.
- Native wheel zoom at facts: 55 rendered node captions and 5 actual relation titles; zero caption overlap, zero route/name crossing and correct route direction.
- Manual visual limit: the dense overview still uses small labels, and a few displaced left-edge labels fall behind the floating layer tool. The viewport-bounds check does not claim absence of floating-tool occlusion. Local zoom is materially clearer than the baseline.

- after-05: added actual node/group/relation caption versus layer-tool, legend and view-toolbar DOM rectangle checks. All tool occlusions are gone and all routes remain complete/directed/clear. The tighter Fit scale exposes two new node-caption collisions around create_app.share / create_app.received. This remains a failed result until the placement fix is retested.

## Final acceptance

- after-06: all 124 checks pass across seven populated views and a native pointer-wheel detail view. Every expected relation is routed, all directions match declared endpoints, node/group caption reservations are clear, actual relation titles avoid other names, and explicit Fit keeps names clear of the three floating tools. The original full-inventory identities and glyph IDs match the baseline.
- Functions: 177 boxes / 108 glyphs preserved; 108/108 routes versus 107/108 before; route/name crossings 334 -> 0; node-name truncations 15 -> 0. State crossings 11 -> 0; rule crossings 29 -> 0. Local facts route/name crossings 22 -> 0.
- Snapshot: after-06/asset-files-sha256.json records the exact viewer files used. The test asserts these assets were unchanged during acceptance.
- The dense whole-graph overview still needs zoom for sustained reading; its purpose is navigation. The before/after local screenshots demonstrate the reading flow.
- browser-summary.json contains compact metrics and every final check; full scenes and actual rectangles remain in after-06/result.json.

- migration-smoke: loads baseline-06/preferences.json directly through the fixture HTTP initial preferences. All 11 checks pass: selected business view, grouping method, exact old dragged/pinned upload coordinates, exact saved camera, old fold state, pin preservation after opening the recording and arranging, and all eight previously expanded function owners. The old preference file stays byte-identical. This is a cross-version persistence check, separate from final renderer acceptance.
