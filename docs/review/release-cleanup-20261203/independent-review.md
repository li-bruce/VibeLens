# Independent review of the cleanup diff

Reviewed on 2026-12-03 against `fcf4b4f9`. This review inspected the working
source changes independently of the agents implementing the extraction. No
runtime source, test assertions or release settings were edited by the reviewer.

## Result

**No new actionable behavior, dependency or resource-lifetime defect was found
in the reviewed diff.** This is a bounded review of the cleanup and transfer
metadata repair, not an assessment of every pre-existing implementation path.

| Area | What was checked | Result |
|---|---|---|
| Database query analysis | `bo_query_shape` and `_bo_sql_access` against the original AST; optional imports and runtime re-exports | Both function ASTs are exactly equal. Existing import entry points resolve to the extracted functions; parsing remains independent of the runtime, drivers and Web service. |
| Database driver listeners | SQLAlchemy and PyMongo callbacks, operation scope, terminal-event lookup, error capture and detach behavior | The original callback flow is preserved. Runtime and context are explicit inputs. No second operation identity or eager driver import was introduced. |
| 2D edge painting | Route sampling, stroke passes, dash continuity, arrow geometry, style arguments and draw order | Extraction retains the original values and ordering. Thirty baseline drawing traces pass without modifying route/style inputs. |
| 3D visibility | Visible glyphs, ring owners, fitted bounds and projection guides; existing renderer exports | Pure selection rules are preserved and previous import paths remain usable. |
| 3D playback | Current route lookup, delayed readiness, reverse transfer, frame callbacks, stop/completion semantics and GPU disposal | Playback owns its temporary rings and arrows. Shared ring geometry is disposed once; permanent scene resources remain with the renderer. The renderer retains camera, selection and layout ownership. |
| Accessible transfer metadata | Rebuilt semantic edge controls and ordinary event updates in `viewer.js` | Both paths now receive the current transfer map. Seeking clears old payloads while relation IDs remain unchanged. |
| Integration boundaries | Canonical module enumeration, lazy 3D loading and repository consumers of moved playback fields | New Python modules are included by the existing framework enumerator. Lazy renderer loading remains. No external mutation of the moved playback fields or call to the removed internal ring helper was found in maintained viewer code or tests. |

The rendering controllers remain substantial modules. The extraction improves
specific ownership boundaries without claiming a complete decomposition of all
viewer behavior. Listener cleanup and query parsing behavior were compared with
the baseline; this review does not claim new database semantics.

## Independently executed checks

| Command | Result |
|---|---|
| `python tests/test_database_module_boundaries.py` | 5 tests passed |
| `node tools/test_planar_edge_paint.mjs` | 30 baseline traces and immutable-input checks passed |
| `node tools/test_spatial_playback.mjs` | Route readiness, timing, reverse transfer, reuse, reduced motion, completion and disposal passed |
| `node tools/test_semantic_focus.mjs` | Focus and transfer metadata after control rebuild passed in both display modes |
| `node tools/test_spatial_interaction_bounds.mjs` | Visible bounds, group anchors and caption pointer ownership passed |
| Python AST comparison with `fcf4b4f9` | Both extracted query functions equal |

Python commands used the repository `.venv/Scripts/python.exe` with `-B -X utf8`.
These checks are also registered in the normal verification path where applicable.
The new transfer-metadata assertion exercises the actual failure boundary:
replace the controls during the same event, retain its payload, then seek and
clear that payload. It does not replace existing focus assertions.

## Evidence clarification

An initial independent comparison of the planar fixture's source SHA-256 with
the Git blob failed. Investigation found a line-ending distinction: the fixture
recorded the original Windows CRLF checkout, while Git stores the LF blob.
Converting that exact Git blob to CRLF reproduces the recorded digest.

- LF Git blob: `135103a2e293d1f99222a32e4bb63226caeb030514bd56c50387c90640fbba9a`.
- CRLF checkout: `d384bbc275a74bca155d072f078092282f53cffad480d4c595cf5bfc5661bf5a`.

The frontend author clarified both representations in
[fixture metadata](../../../tests/fixtures/planar-edge-paint.json). Golden cases
and their expected command hashes were unchanged. This was a provenance-description
issue; it did not reveal a rendering difference.

## Coverage boundary

MongoDB checks use real SDK event types as callback inputs; they are not a new
live-server acceptance run. Playback tests allocate Three.js objects without a
browser WebGL context. The [frontend report](frontend.md) records browser
interactions separately. This independent review did not run another large-graph
stress test, database-container trial or user dialogue. Full repository,
managed-example and clean-export results belong to release verification.
