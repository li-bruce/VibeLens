# Source guide

[中文](source-guide.zh-CN.md) · [Usage](usage.en.md) · [Architecture](refactor-multilanguage.md)

Read this guide when you want to change the Skill, inspect a recorded value, or find the code behind a graph interaction. The maintained implementation lives in [skills/vibelens](../skills/vibelens/). Example projects contain installed copies to test real project integration.

The [behavior-contract plan](development/behavior-contracts/README.md) and its
[phase ledger](development/behavior-contracts/progress.json) record implementation
status, regressions and independent trials. The main ownership boundaries are:

| Responsibility | Source and guide |
|---|---|
| Versioned definitions and typed expressions | `protocol.py`, `behavior/`; [contracts and migration](development/behavior-contracts/p1-contracts.md) |
| Model inventory, questions and scoped agreement | `concepts/`, `workflow/question_routing.py`; [model construction](development/behavior-contracts/p2-guided-construction.md) |
| Source bindings and independent native witnesses | `behavior/bindings.py`, `behavior/native_runtime.py`; [native bindings](development/behavior-contracts/p3-native-bindings.md) |
| Per-iteration obligations and evidence expiry | `workflow/behavior_iteration.py`, `behavior/{coverage,evidence,dependencies}.py`; [iteration evidence](development/behavior-contracts/p4-iteration-evidence.md) |
| Pinned graph details and recorded definition context | `behavior-details.js`, `logical-trace.js`; [inspection](development/behavior-contracts/p5-inspection.md) |
| Optional finite-model checking | `analysis/`, `analysis/tla/`, `workflow/analysis_cli.py`; [analysis architecture](architecture/behavior-analysis.md) |

The existing iteration coordinator owns acceptance. Analysis reads selected
definitions and executes a bounded, optional TLC process; it does not replace
native state execution, runtime capture or independent business checks.

## Start with the change you need

| Change | Start here | Keep this boundary |
|---|---|---|
| Agent guidance or modeling questions | [SKILL.md](../skills/vibelens/SKILL.md), then its required phase references | Preserve explicit activation, model agreement and per-iteration acceptance |
| A state, rule or its implementation binding | `concepts/`, `behavior/`, `policy/` | Native execution and independent verification remain separate |
| Missing source nodes or relationships | `source_scope.py`, `code_graph/`, `graph/` | Scan owned project code; distinguish declarations, bindings and observed calls |
| Missing runtime facts or wrong event ownership | `adapters/`, `observation/`, `data/runtime.py` | Preserve original results, event identities and producer provenance |
| Layout, labels, routes or playback | `assets/stategraph-viewer/`; see the renderer boundaries below | Share graph semantics and coordinates; keep renderer resources local |
| Installation or a release | `delivery/`, `tools/build_distribution.py`, release checks below | Synchronize canonical bytes and retain strict frozen acceptance |

The [architecture overview](refactor-multilanguage.md) describes application,
framework and viewer ownership. Paths without a repository prefix in this guide
are relative to `skills/vibelens/scripts/bo_observer/`; viewer filenames are
relative to `skills/vibelens/assets/stategraph-viewer/`.

## Repository map

| Location | What to read or change here |
|---|---|
| [SKILL.md](../skills/vibelens/SKILL.md) | The conversation and iteration workflow followed by the coding agent. |
| [scripts/bo_observer/control](../skills/vibelens/scripts/bo_observer/control/) | Explicit conversation/project scope, validated view/replay plans and the control CLI. |
| [scripts/bo_observer/policy](../skills/vibelens/scripts/bo_observer/policy/) | Shared rule declarations, projection into the main graph, native evaluations and source/event verification. |
| [graph/relations](../skills/vibelens/scripts/bo_observer/graph/relations/) | Construction-time edge registration: strict meanings/context, duplicate definitions, typed summary proofs, restoration and atomic JSON updates. |
| [scripts/bo.py](../skills/vibelens/scripts/bo.py) | Entry point for serving, validating, inspecting, and exporting a native project. |
| [scripts/bo_stategraph.py](../skills/vibelens/scripts/bo_stategraph.py) | Independent state declaration, observed instances, and complete graph export. |
| [scripts/bo_contracts.py](../skills/vibelens/scripts/bo_contracts.py) | Value types, state hierarchy, active-state calculation, and strict declaration checks. |
| [scripts/execution_contract.py](../skills/vibelens/scripts/execution_contract.py) | Activity, join, resource, and runtime-configuration constraints. |
| [scripts/bo_observer](../skills/vibelens/scripts/bo_observer/) | Shared services, language adapters, development checks, and Web support. |
| [source_scope.py](../skills/vibelens/scripts/bo_observer/source_scope.py) | Shared source ownership, dependency/output boundaries and validation for scans, executable bindings and the project tree. |
| [assets/stategraph-viewer](../skills/vibelens/assets/stategraph-viewer/) | The real project's interactive graph, layout, recording, and replay UI. |
| [schemas](../skills/vibelens/scripts/bo_observer/schemas/) | Versioned JSON contracts used at language and service boundaries. |
| [examples](../examples/) | Executable applications with their own business rules and acceptance contracts. |
| [tools](../tools/) and [tests](../tests/) | Installation, managed-copy synchronization, and repository acceptance checks. |
| [docs/site](site/) | The bilingual product page and its separate browser-only sample walkthrough. |
| [docs/review](review/) | Recorded acceptance evidence. Prior records remain unchanged. |

The default product walkthrough has a separate presentation boundary:
`tools/forest_preview.mjs` extracts small views from accepted recording epochs;
`tools/export_forest_demo.mjs` saves those views and lossless recording archives.
`forest-story.mjs` owns the conversation and replay controls, while
`case-prepared-graph.mjs` shares geometry and activity with its 3D renderer.
`forest-viewer.mjs` supplies a read-only archive transport to the canonical viewer.
The story never runs a replacement business engine. Qualified model/node IDs,
actual event times and archive hashes remain intact; only layout and captions
are presentation choices. The previous teaching fixture is retained through
`demo.html?story=legacy` and its original assertions still run.

First-design presentation uses `web/design_preview.py` and
`workflow/construction_review.py`. Both resolve semantic captions through
`web/semantic_names.py` without changing focus identities or confirmation scope.
The viewer's `view-selection.js` supplies a readable first concern for a new
design; `viewer.js` restores existing personal selections before using that default.
`tools/test_design_entry_browser.py` checks this boundary with the actual server,
both locales, 2D/3D controls and a saved-view reload.

[bo_models.py](../skills/vibelens/scripts/bo_models.py) owns model identities,
registries, per-model validation views and subnet memberships. Execution and
observation use the same definitions. `concepts/networks.py` publishes confirmed
business/state/rule memberships; `model-networks.js` supplies their shared
2D/3D/Timeline identity lookups. `workflow/iteration_recall.py` restores the current
and previous inventories before coding. The layer does not select an executor.

Application/framework ownership starts in
[delivery/integration.py](../skills/vibelens/scripts/bo_observer/delivery/integration.py).
It installs the native dependency set and compares its bytes with installed Skill
sources. `bo_integrate.py` is its CLI. `workflow/bo_sync.py` excludes only verified
framework copies from business coverage and carries integrity errors into the gate.
[observation/capture_bridge.py](../skills/vibelens/scripts/bo_observer/observation/capture_bridge.py)
coordinates remote recording scope and queue flushes; native `bo_capture` clients
only acknowledge those operations. Business state transitions remain native.

`observation/session.py` separates recording identity lookups from full graph
contexts. `json_values.py` detaches validated JSON documents and bulk event
lists at display boundaries. It does not copy arbitrary native Python objects.
`graph/source_files.py` rereads source bytes; its Windows adapter verifies the
opened file handle against the project directory in the same NT namespace.
Directory replacement and same-size edits remain covered by source regressions.

During Stop, `observation/recording_session.py` yields display reads and periodic
saves to the fixed-prefix drain. Event admission and the final runtime checkpoint
continue; a failed drain remains visible. The native adapters recover failed event
groups in ordered halves while preserving IDs and snapshot barriers.
`BOWeb.structure_context()` shares one fresh source inspection between project and
API projections. `web/semantic_names.py` caches validation by exact content bytes,
with detached results; neither path relies on file timestamps for correctness.

[observation/recording_evidence.py](../skills/vibelens/scripts/bo_observer/observation/recording_evidence.py)
exports strict native envelopes from settled recordings. `session.py` retains
original snapshots with their own receipt order; `runtime_frames.py` carries them
beside display projections. `bo_trace.py evidence` restores producer sequences
without weakening wire validation. Remote health retains each producer's tracing
backend. Exported facts still require the existing complete verification gates.

Conceptual flow geometry is in
[concept-flow-layout.js](../skills/vibelens/assets/stategraph-viewer/concept-flow-layout.js).
It selects typed ordering constraints for ELK, then feeds compound packing in
`layout.js`. `concepts/presentation.py` validates optional route memberships against
existing IDs and confirmed source references. Layout never modifies graph facts.

Concept-first work starts in [concepts/](../skills/vibelens/scripts/bo_observer/concepts/).
`model.py` assembles source-free peer models, `state.py` validates their state
semantics, and `semantics.py` records scoped confirmations and changes. `binding.py`
and `anchors.py` compare those declarations with native state/rule/source bindings
and independent assertions. `projection.py` adds explicit implementation links
to Web metadata. These modules never execute the application's transitions.
`associations.py` checks native rule targets and transition-effect completion
contracts. `runtime.py` indexes original invocation IDs and causal references.
`effect_evidence.py` checks exact transaction identities and completion values,
separating committed effects from observed aborted attempts. Missing or
contradictory terminal observations remain explicit failures.
[bo_concepts.py](../skills/vibelens/scripts/bo_concepts.py) is the public CLI;
[concept-models.md](../skills/vibelens/references/concept-models.md) describes its workflow.

The semantic concerns are business, state, rules, implementation and data.
The viewer displays implementation at three reading scales: **Entry points**,
**Project structure**, and **Code execution**. `implementation-planes.js` owns this
display mapping. Endpoints, files and functions keep their original IDs; observed
calls, values and data access remain with code execution. Default views still
start with the three concept models. Existing facet exclusions survive migration.
[classification.py](../skills/vibelens/scripts/bo_observer/graph/classification.py)
and `graph-classification.js` share this vocabulary, with parity tests. Unknown
types remain diagnostic entries. Source references point to one canonical
declaration through `graph/source_identity.py`; capture/invocation IDs remain
independent. `hidden-paths.js` computes bounded, typed paths for the current view
without inserting them into the stored model or runtime evidence.

[observation/concept_context.py](../skills/vibelens/scripts/bo_observer/observation/concept_context.py)
validates and pins conceptual metadata when a bound session starts. Changes to
its input bytes or configured paths mark the session stale. Recording checkpoints
retain their own conceptual context. `workflow/concept_review.py` restores the
confirmation, dependencies and pending work before the next coding batch.

[graph/observation_scope.py](../skills/vibelens/scripts/bo_observer/graph/observation_scope.py)
resolves displayed concepts and declarations to their verified capture owners.
The control API carries the same static inventory; it does not send runtime
history to construct a view. `concept-bindings.js` qualifies those links in the
viewer, and `concept-observation.js` projects each owner's actual interval without
merging several calls into an invented concept lifetime. `concept-details.js`
shows the complete typed definition on demand.
`concept-containment.js` turns unambiguous typed containment into display regions;
canonical relations and native ownership remain intact.

The product story is separate from the runtime. [export_file_case.py](../tools/export_file_case.py) validates immutable trial recordings, sources and screenshots before producing static case data. [case-viewer.mjs](site/case-viewer.mjs) serves those exports to the unchanged canonical viewer; [case-scene-player.mjs](site/case-scene-player.mjs) selects native views and replay positions. [case-copy.mjs](site/case-copy.mjs) removes known authoring boilerplate in display-only clones while preserving archived facts. [case-companion.mjs](site/case-companion.mjs) keeps development dialogue and event-bound application screenshots separate. [export_trial_dialogue.py](../tools/export_trial_dialogue.py) exports visible dialogue and named-turn usage counters for review.

[build_case_preview.py](../tools/build_case_preview.py) derives a small conversation
summary and lossless, deduplicated transports from the archived case. The parent
page loads the summary; the embedded viewer loads one complete build on demand.
[case-data.mjs](site/case-data.mjs) restores independent copies before the native
viewer reads them. `node tools/test_case_transport.mjs` verifies exact equality
with both archives after `python tools/build_site_viewer.py`.

Most Python files directly under scripts are small import/CLI entry points retained for installed projects. Follow their imports into bo_observer to edit the implementation. The independent state module and its two contract files are deliberately kept importable without the observer service.

## Three paths through the implementation

For a rule change, start with [policy/definition.py](../skills/vibelens/scripts/bo_observer/policy/definition.py). [projection.py](../skills/vibelens/scripts/bo_observer/policy/projection.py) creates rule nodes and source links in the main graph; [runtime.py](../skills/vibelens/scripts/bo_observer/policy/runtime.py) is the optional Python evaluator. [bindings.py](../skills/vibelens/scripts/bo_observer/policy/bindings.py) checks the loaded callable against its source without executing the file. [evidence.py](../skills/vibelens/scripts/bo_observer/policy/evidence.py) checks actual paths and original graph events. [sync.py](../skills/vibelens/scripts/bo_observer/policy/sync.py) joins the existing coding maintenance cycle. See the [shared-rule workflow](../skills/vibelens/references/shared-policy.md) and [executable example](../examples/policy-network/).

The viewer's [controls.js](../skills/vibelens/assets/stategraph-viewer/controls.js) owns
SVG icons and context-menu keyboard behavior. [i18n.js](../skills/vibelens/assets/stategraph-viewer/i18n.js)
resolves URL, personal and conversation language. The conversation setting is validated
by [interface_language.py](../skills/vibelens/scripts/bo_observer/web/interface_language.py);
it never changes graph identities or business data. Recording deletion stays in the
recording service and removes one stopped interval after version and identity checks.

Layer-aware names are maintained through [bo_names.py](../skills/vibelens/scripts/bo_names.py).
[semantic_names.py](../skills/vibelens/scripts/bo_observer/web/semantic_names.py) inventories
current identities and validates AI-authored language maps and meaning fingerprints.
Its project-owned JSON overlays display names only. The iteration scan and verification
gate report missing or stale entries. [graph-names.js](../skills/vibelens/assets/stategraph-viewer/graph-names.js)
selects the active interface locale without renaming source or recorded facts.

[curve-bundling.js](../skills/vibelens/assets/stategraph-viewer/curve-bundling.js) groups compatible
directed curves using D3 splines; [routing-engine.js](../skills/vibelens/assets/stategraph-viewer/routing-engine.js)
checks them against obstacles and shares the same routes with both renderers.
[viewport-scale.js](../skills/vibelens/assets/stategraph-viewer/viewport-scale.js) owns the
geometry-dependent fit/zoom range and wheel-unit conversion. Three.js draws node bodies
in a second depth pass, keeping them legible above connections without moving their layers.

### 1. A coding iteration changes the graph

`workflow/implementation_coverage.py` checks business and technical feature
coverage. Both retain source, parameters and runtime evidence; only business
features require a business projection. `graph/code_structure.py` uses that
explicit ownership for source enrichment. `workflow/review_validation.py` checks
shared review field shapes before the state, behavior and coverage guards read
them. Those guards still decide whether a change is authorized and verified.

1. [workflow/bo_sync.py](../skills/vibelens/scripts/bo_observer/workflow/bo_sync.py): source_inventory enumerates the declared project scope independently of existing graph nodes. maintenance_task compares that inventory with the last accepted baseline.
2. [sources.py](../skills/vibelens/scripts/bo_observer/sources.py): scan dispatches Python and JavaScript-family analysis. It caches only matching source/parser versions and retains unresolved calls.
3. [graph/code_structure.py](../skills/vibelens/scripts/bo_observer/graph/code_structure.py): parse_unit extracts Python declarations; enrich combines the authored abstraction with local source nodes.
4. [development.py](../skills/vibelens/scripts/bo_observer/development.py): questions separates business questions for the user from unresolved implementation questions for the coding agent.
5. [workflow/change_sync.py](../skills/vibelens/scripts/bo_observer/workflow/change_sync.py): inspect compares the candidate with its baseline and checks the review. Acceptance requires the exact candidate's successful verification receipt.
6. [workflow/sync_verify.py](../skills/vibelens/scripts/bo_observer/workflow/sync_verify.py): verify runs the configured observations and tests, then reports mapping, state constraints, business assertions, and project checks separately.

An inspection does not advance the accepted baseline. Acceptance is the explicit boundary after all configured checks succeed.

For authored relations, [contract.py](../skills/vibelens/scripts/bo_observer/graph/relations/contract.py) validates meanings and exact contexts; [paths.py](../skills/vibelens/scripts/bo_observer/graph/relations/paths.py) performs bounded typed searches; [index.py](../skills/vibelens/scripts/bo_observer/graph/relations/index.py) commits insertion decisions and retains all raw IDs. [model.py](../skills/vibelens/scripts/bo_observer/graph/relations/model.py) connects design/model construction and strict revalidation; [bo_relations.py](../skills/vibelens/scripts/bo_relations.py) exposes atomic file mutations. Read the [decision criteria](../skills/vibelens/references/relation-insertion.md) before adding composition rules. Physical execution facts remain direct.

[workflow/iteration_recall.py](../skills/vibelens/scripts/bo_observer/workflow/iteration_recall.py) restores the current contracts, observation ownership and affected layers before a coding turn. [observation_requirements.py](../skills/vibelens/scripts/bo_observer/workflow/observation_requirements.py) derives layer obligations, recognizes configured probe APIs, checks deferred results and audits actual invocation closure. Both use the existing implementation inventory rather than a separate authored graph.

[observation/lifecycle.py](../skills/vibelens/scripts/bo_observer/observation/lifecycle.py) registers native data-operation boundaries and resolves lifecycle bindings for verification. The generated model JSON supplies the same declarations to graph activation and Timeline; explicit function returns remain distinct from transaction commits.

[observation/ownership.py](../skills/vibelens/scripts/bo_observer/observation/ownership.py)
validates invocation-entry references separately from file identities. Strict
closure also requires internal point facts to have an actual owner. Python
ContextVar and Node AsyncLocalStorage carry that context through native calls;
browser producers can pass explicit entry references. Declared external point
roots stay in the existing model. The viewer's `trace-evidence.js` and
`trace-executions.js` use the same identities without guessing from timestamps.

[adapters/python/bo_otel.py](../skills/vibelens/scripts/bo_observer/adapters/python/bo_otel.py)
and [adapters/javascript/bo_otel.mjs](../skills/vibelens/scripts/bo_observer/adapters/javascript/bo_otel.mjs)
optionally replace ambient invocation context with OpenTelemetry context and W3C
propagation. [observation/telemetry.py](../skills/vibelens/scripts/bo_observer/observation/telemetry.py)
checks source-bound technical registrations; [provenance.py](../skills/vibelens/scripts/bo_observer/observation/provenance.py)
validates trace identity and qualified business/object references. They supplement
existing events without changing state declarations or native execution. See the
[integration contract](../skills/vibelens/references/telemetry.md).

The Python adapter's `bo_instrument_flask` installs the upstream request boundary
before native guards. This small framework integration preserves early rejected
responses without creating a business call. `tests/test_telemetry.py` checks real
guard/parser responses, closure, unchanged guard order and duplicate installation.
The [P7 regression record](review/behavior-contracts-sequential/p7-trials/http-boundary-review.md)
retains the original missed 403 and the repaired result.

The Node adapter [bo_http.mjs](../skills/vibelens/scripts/bo_observer/adapters/javascript/bo_http.mjs)
wraps a native request listener before guards and parsing. Source-bound routing
stays in the application. Its callback scope ends on the real response boundary;
`runUntilEnd` in `BOProbe` preserves asynchronous child ownership without changing
native returns or throws. `tools/test_http_boundary_node.mjs` checks concurrent
requests, early exits, disconnects, exceptions, SDK/native context and disabled or
failed observation. The [Node repair record](review/behavior-contracts-sequential/p7-trials/repair-03/README.md)
separates the actual trial failure from the reusable adapter regression.

[observation/capture_context.py](../skills/vibelens/scripts/bo_observer/observation/capture_context.py)
projects actual invocation boundaries to value-free headers and extracts the
ancestors required by focused facts. `session.py` retains bounded open-call
context independently of ordinary history expiry; batch preflight copies that
cache. `recording_session.py` keeps selected values plus those original boundaries.
Its recent-value window is distinct from the ancestry needed to explain those
values. `recording_context` retains witnessed entry/exit metadata for older
ancestors; recording-local boundary candidates also support later asynchronous
children. Full and focused recording use the same closure algorithm, with stable
event IDs and scoped invocation ownership. `context_selection` describes omitted
older values; missing required boundaries still appear in `ownership_gaps`.
Python/Node probes skip unselected builders. `replay-steps.js` excludes headers
from normal playback steps while Timeline retains their actual intervals.

The physical **Project structure** layer is available independently of optional
code symbols. Its live file/import projection is captured when recording starts. [filesystem.py](../skills/vibelens/scripts/bo_observer/code_graph/filesystem.py)
scans directories/files; [manifests.py](../skills/vibelens/scripts/bo_observer/code_graph/manifests.py)
reads declared package dependencies. [structure.py](../skills/vibelens/scripts/bo_observer/code_graph/structure.py)
attaches containment and computes file dependency counts/cycles.
[index.py](../skills/vibelens/scripts/bo_observer/code_graph/index.py) joins these
facts to parser declarations; [query.py](../skills/vibelens/scripts/bo_observer/code_graph/query.py)
returns bounded engineering or code neighborhoods. The shared
[service.py](../skills/vibelens/scripts/bo_observer/code_graph/service.py) handles
refresh, revision-bound source reading and independent saved-index checks.
See [the interface and supported relationships](../skills/vibelens/references/code-structure.md).

### 2. A program operation appears in the graph

1. The application makes its business decision and calls its native adapter's BOProbe.record with selected values: [Python](../skills/vibelens/scripts/bo_observer/adapters/python/bo_probe.py) or [JavaScript](../skills/vibelens/scripts/bo_observer/adapters/javascript/bo_runtime.mjs).
2. The adapter filters fields, suppresses observation of its own work, and queues delivery. Transport failures are counted separately from the business result.
3. [protocol.py](../skills/vibelens/scripts/bo_observer/protocol.py) checks project/build identity, field types, and envelope limits.
4. [observation/session.py](../skills/vibelens/scripts/bo_observer/observation/session.py): GraphSession.event retains producer identity, ordering, and dependencies. snapshot attaches the application's state to the corresponding event.
5. [bo_stategraph.py](../skills/vibelens/scripts/bo_stategraph.py): bo_observe checks the actual state/revision against the declaration. It records a mismatch as evidence instead of replacing the reported state with an expected state.
6. [observation/recording_session.py](../skills/vibelens/scripts/bo_observer/observation/recording_session.py) saves bounded recording intervals and explicit gaps. view/export serve the declared graph and retained evidence.

In drive mode, the application's native BOExecutor.step also reads the agreed definition. In observe mode, the application implements the decisions itself. Both paths use the same observation contract.

[session_lifecycle.py](../skills/vibelens/scripts/bo_observer/session_lifecycle.py)
pins one graph session for each request and retires replaced sessions after their
last request. The short host lock protects ownership only. Parsing source and
writing an HTTP response do not hold it, so a slow code view can coexist with
event ingestion and a build reload.

`web/http_assets.py` shares the design/runtime viewer's connection policy.
Successful bodyless asset GETs reuse HTTP/1.1 connections with a five-second idle
limit. JSON, controls, ingestion and rejected requests close the connection as
before; model admission and recording deadlines are unchanged. The transport
tests check nested imports on one socket and keep rejected bodies isolated.

The HTTP adapter in `service.py` handles request authorization, routes and session borrowing. `observation/session.py` admits events and provides consistent state frames. Existing imports of `service.GraphSession` remain supported. Database shape comparison lives in [data/schema_compare.py](../skills/vibelens/scripts/bo_observer/data/schema_compare.py); `data/projection.py` assembles the graph and reexports the comparator.

The recorder separates current version metadata (`control_context`), runtime
checkpoints (`recording_view`) and initial source context (`view`).
Record list/get/clear queries do not scan source or assemble runtime history.
The file tree remains in the recording; live graph views still check source.
`event_batch.py` preflights each event and both source-byte boundaries, then
publishes its detached cursor. `bo_retention.py` delivers each event to listeners
and writes bounded groups with the same per-line log rotation. The recorder's
stream lock is independent of JSON serialization; public views are detached.

#### Capture and refresh boundaries

`observation/session.py` copies immutable build declarations outside the runtime
admission lock. The lock protects mutable event/state cursors. Database watching
uses `data/projection_validation.py` to remember one successfully validated JSON
candidate; every tick still reads source bytes and collects current metadata.
Independent and forced checks always run the original validators.

`graph/source_files.py` checks current bytes and physical containment in the
calling thread. Admission does not delegate small file reads to a worker pool,
which competes with active viewer computations. It retains no content or file
attribute cache. `observation/event_batch.py` applies the unchanged pre/post source
checks around a group; state snapshots remain separately validated barriers.

`service.py` prepares design metadata before opening the HTTP listener and before
publishing a replacement session. `web/bo_design.py` checks current document
bytes on each poll and reuses the validated revision; full-document callers
receive detached copies. This avoids repeating design work during capture while
preserving edit detection. `tests/test_design_polling.py` covers startup, reload,
concurrent reads, same-size edits and invalid drafts. The [repair receipt](review/behavior-contracts-sequential/p7-trials/repair-23/README.md)
separates regression results from the remaining native trial acceptance.

`observation/snapshot_reads.py` recognizes an exact read of the current validated
native version. `GraphSession.snapshot` checks source and evidence ownership first,
retains a distinct replay frame, and leaves the state engine unchanged. Python
and JavaScript probes validate application-level acceptance receipts after HTTP
delivery; recording settlement continues to report actual capture errors.

`observation/snapshot_admission.py` shares identity, ownership and version admission between the live collector and `workflow/snapshot_evidence.py`. Verification checks every submitted intermediate snapshot in order, and requires snapshots for canonical revision-bearing events when observation closure is enabled. Rejected capture and accepted but invalid native states remain separate results.

`web/http_close.py` handles rejected unread HTTP bodies with a bounded staged close. It sends the error first and never parses or admits the discarded bytes. Normal observation admission, authentication and size limits remain in `service.py`.

Event groups have a separate 256 KiB HTTP budget, with at most 64 original events.
Each event and snapshot still has its 24 KiB limit, checked by the shared protocol
validator, including events nested in a group. Source checks bracket the complete
atomic group; snapshot order, flush prefixes and HTTP deadlines are unchanged.

`web/bo_design.py` reuses successful document-only validation for identical input
bytes. Discussion polling still reads the current file and independently checks
focus and locale. Changed, missing or invalid inputs never reuse an old approval;
runtime source, transition and binding checks remain on their original paths.

### 3. A click changes the view

| Viewer module | Responsibility |
|---|---|
| [layer-style.js](../skills/vibelens/assets/stategraph-viewer/layer-style.js) | One layer order/palette shared by 2D, 3D, regions and controls; shapes identify types. |
| [edge-color.js](../skills/vibelens/assets/stategraph-viewer/edge-color.js) | Same-layer lines and moving arrows use the layer palette; cross-layer links use neutral gray. Shared by graph and Timeline. |
| [relation-appearance.js](../skills/vibelens/assets/stategraph-viewer/relation-appearance.js) | Compare visible node types: same type uses solid strokes, different types use dashes. Relationship families select line weight, subtle borders and arrowheads. |
| [relation-strokes.js](../skills/vibelens/assets/stategraph-viewer/relation-strokes.js) | One continuous centerline with shared border dimensions for 2D, 3D and the legend. [spatial-line-material.js](../skills/vibelens/assets/stategraph-viewer/spatial-line-material.js) renders these profiles in one screen-space GPU line batch. |
| [trace-tracks.js](../skills/vibelens/assets/stategraph-viewer/trace-tracks.js) | Pack simultaneous lifetimes into nonoverlapping tracks within one layer row. |
| [step-hierarchy.js](../skills/vibelens/assets/stategraph-viewer/step-hierarchy.js) | Derive recorded-step indentation from actual call references and apply layer colors. |
| [viewer.js](../skills/vibelens/assets/stategraph-viewer/viewer.js) | Connect controls, graph data, live updates, and recording selection. Start here for UI wiring. |
| [detail-panel.js](../skills/vibelens/assets/stategraph-viewer/detail-panel.js) | Show selected values and the complete revision-bound source file; discard obsolete asynchronous responses. |
| [edge-panel.js](../skills/vibelens/assets/stategraph-viewer/edge-panel.js) | Explain original relation members and delegate selection/hiding to the coordinator. |
| [change-panel.js](../skills/vibelens/assets/stategraph-viewer/change-panel.js) | Present actual before/after changes and locate their graph owner. |
| [graph-core.js](../skills/vibelens/assets/stategraph-viewer/graph-core.js) | Resolve node values, source bindings, event selection, and visible graph content. |
| [trace-lifecycles.js](../skills/vibelens/assets/stategraph-viewer/trace-lifecycles.js), [graph-activation.js](../skills/vibelens/assets/stategraph-viewer/graph-activation.js) | Share actual invocation lifetimes with persistent graph states and concurrent counts. |
| [trace-context.js](../skills/vibelens/assets/stategraph-viewer/trace-context.js) | Carry witnessed open operations across the observation boundary with their original entry IDs. |
| [node-lifecycle.js](../skills/vibelens/assets/stategraph-viewer/node-lifecycle.js) | Resolve registered phase/value meanings and neutral generic execution observations without classifying business outcomes. |
| [trace-bars.js](../skills/vibelens/assets/stategraph-viewer/trace-bars.js), [trace-routing.js](../skills/vibelens/assets/stategraph-viewer/trace-routing.js), [trace-tooltip.js](../skills/vibelens/assets/stategraph-viewer/trace-tooltip.js) | Draw lifetime segments, share directed route geometry with hits/animation, and describe actual evidence. |
| [trace-density.js](../skills/vibelens/assets/stategraph-viewer/trace-density.js) | Aggregate dense short intervals into screen-space counts while retaining exact selected and zoomed boundaries. |
| [trace-residencies.js](../skills/vibelens/assets/stategraph-viewer/trace-residencies.js), [trace-flows.js](../skills/vibelens/assets/stategraph-viewer/trace-flows.js) | Index native state/activity intervals and causal call/return geometry. |
| [trace-session.js](../skills/vibelens/assets/stategraph-viewer/trace-session.js), [recording-timeline.js](../skills/vibelens/assets/stategraph-viewer/recording-timeline.js) | Maintain bounded live inspection and the shared timeline's depth, range, zoom and cursor interaction. |
| [layout.js](../skills/vibelens/assets/stategraph-viewer/layout.js) | Expand/collapse regions, position groups, apply filters, and retain annotations. |
| [view-lifecycle.js](../skills/vibelens/assets/stategraph-viewer/view-lifecycle.js) | Keep project view identity stable across builds; compare recording and live graph versions. |
| [renderer.js](../skills/vibelens/assets/stategraph-viewer/renderer.js) | Draw nodes, regions, and edges in Pixi; maintain hit regions for interaction. |
| [region-style.js](../skills/vibelens/assets/stategraph-viewer/region-style.js) | Share shallow containment tints and focus borders across 2D/3D; bound nested transparency and keep context nodes readable. |
| [caption-layout.js](../skills/vibelens/assets/stategraph-viewer/caption-layout.js) | Fit display captions to measured width and readable height; preserve complete names and saved layout. |
| [caption-plan.js](../skills/vibelens/assets/stategraph-viewer/caption-plan.js), [label-placement.js](../skills/vibelens/assets/stategraph-viewer/label-placement.js) | Measure node/region names, cache placement by geometry, avoid nearby labels/glyphs, and pass the same text rectangles to routing. |
| [layout-evidence.js](../skills/vibelens/assets/stategraph-viewer/layout-evidence.js), [band-layout.js](../skills/vibelens/assets/stategraph-viewer/band-layout.js) | Order local call and parameter groups inside horizontal layers; preserve source identity, typed semantics and manual anchors. |
| [routing-channels.js](../skills/vibelens/assets/stategraph-viewer/routing-channels.js) | Allocate same-row interval tracks within the visible layer bounds; certify paths through the existing obstacle router. |
| [recording.js](../skills/vibelens/assets/stategraph-viewer/recording.js) | Construct replay frames and evidence-supported transfers. |
| [recording-timeline.js](../skills/vibelens/assets/stategraph-viewer/recording-timeline.js) | Timeline dock, pointer/keyboard gestures and requests to the shared replay cursor. |
| [trace-evidence.js](../skills/vibelens/assets/stategraph-viewer/trace-evidence.js) | Invocation scope and parent-call evidence shared with graph animation. |
| [trace-index.js](../skills/vibelens/assets/stategraph-viewer/trace-index.js) | Duration pairing, event/dependency indexes and explicit cross-layer projections. |
| [trace-clock.js](../skills/vibelens/assets/stategraph-viewer/trace-clock.js) | Validate source clocks separately from collector delivery order; preserve original replay IDs and timestamps. |
| [trace-executions.js](../skills/vibelens/assets/stategraph-viewer/trace-executions.js) | Group actual invocation roots into concurrent bands, reuse completed bands, and project one row per layer. |
| [trace-viewport.js](../skills/vibelens/assets/stategraph-viewer/trace-viewport.js) and [trace-paint.js](../skills/vibelens/assets/stategraph-viewer/trace-paint.js) | Pure window/search arithmetic and visible-range Canvas drawing. |
| [runtime-frames.js](../skills/vibelens/assets/stategraph-viewer/runtime-frames.js) | Locate exact snapshots and compare state/resource changes. |
| [replay-steps.js](../skills/vibelens/assets/stategraph-viewer/replay-steps.js) | Choose which recorded changes are meaningful at the current view level. |
| [preferences.js](../skills/vibelens/assets/stategraph-viewer/preferences.js) | Save personal view state through the project preference API. |
| [polling.js](../skills/vibelens/assets/stategraph-viewer/polling.js) | Serialize refresh tasks and control their lifecycle. |

The complete model, the selected view, and the captured evidence are separate values. Filtering a view must preserve the complete model. Moving a node or replaying a step must not execute a business command.

### True 3D and common layer assembly

[bound-relations.js](../skills/vibelens/assets/stategraph-viewer/bound-relations.js)
reconciles proven concept/native definition pairs for display while retaining both
original IDs. [graph-layers.js](../skills/vibelens/assets/stategraph-viewer/graph-layers.js)
checks original endpoints when filtering folded relations and supplies the visible-child counts
used by both renderers. Expansion preserves existing coordinates; fitted circle
centers are display geometry and never replace saved owner positions. The
[all-layer regression](../tools/test_expansion_relations_browser.mjs) exercises
expansion, dragging, relation details and camera continuity in 2D and 3D.

[graph-inventory.js](../skills/vibelens/assets/stategraph-viewer/graph-inventory.js) assembles all authored nodes, state transitions, captured fields and shared references before either renderer filters them. [graph-links.js](../skills/vibelens/assets/stategraph-viewer/graph-links.js) merges the optional source index and follows explicit handler/source bindings to recording owners. [graph-layers.js](../skills/vibelens/assets/stategraph-viewer/graph-layers.js) owns semantic layer classification. Display names never establish relationships.

[spatial-model.js](../skills/vibelens/assets/stategraph-viewer/spatial-model.js) describes 3D membership and containment projections. [spatial-layout.js](../skills/vibelens/assets/stategraph-viewer/spatial-layout.js) runs its constrained 3D force solver in a worker. [spatial-renderer.js](../skills/vibelens/assets/stategraph-viewer/spatial-renderer.js) owns the perspective camera, GPU resources and pointer interactions. [semantic-view.js](../skills/vibelens/assets/stategraph-viewer/semantic-view.js) maintains shared accessible controls with indexed, incremental attribute updates. [layer-ruler.js](../skills/vibelens/assets/stategraph-viewer/layer-ruler.js) draws the Canvas2D sorting/visibility navigator; [edge-routing.js](../skills/vibelens/assets/stategraph-viewer/edge-routing.js) shares path and boundary math. [replay-selection.js](../skills/vibelens/assets/stategraph-viewer/replay-selection.js) owns non-destructive playback inclusion and range rules. Read [spatial graph](../skills/vibelens/references/spatial-graph.md) for interaction and verification details.

[cluster-layout.js](../skills/vibelens/assets/stategraph-viewer/cluster-layout.js) and [cluster-worker.js](../skills/vibelens/assets/stategraph-viewer/cluster-worker.js) pack layer/type subtree clusters locally with D3; `layout.js` seeds coarse group positions with ELK crossing minimization. [route-shapes.js](../skills/vibelens/assets/stategraph-viewer/route-shapes.js) owns faithful straight/cubic shapes and continuous dash tessellation. [spatial-geometry.js](../skills/vibelens/assets/stategraph-viewer/spatial-geometry.js) merges semantic solid objects for instanced rendering and shared legend thumbnails.

## Database structure and operations

Start at [data/contract.py](../skills/vibelens/scripts/bo_observer/data/contract.py) for strict JSON and identity, then [catalog.py](../skills/vibelens/scripts/bo_observer/data/catalog.py) for native metadata, [projection.py](../skills/vibelens/scripts/bo_observer/data/projection.py) for graph nodes and relations, and [sync.py](../skills/vibelens/scripts/bo_observer/data/sync.py) for refresh and independent verification. [runtime.py](../skills/vibelens/scripts/bo_observer/data/runtime.py) and [bo_data.mjs](../skills/vibelens/scripts/bo_observer/adapters/javascript/bo_data.mjs) observe native calls. [watcher.py](../skills/vibelens/scripts/bo_observer/data/watcher.py) replaces the validated Web build; [data-layer.js](../skills/vibelens/assets/stategraph-viewer/data-layer.js) renders its provenance and values. These modules share the existing event, recording and preference services.

`data/sqlite_snapshot.py` handles explicitly declared immutable SQLite file
publishers. It pins one published image through a temporary Windows hard link,
releases file handles before SQLAlchemy reflection, and rejects WAL, unsupported
driver options and oversized images. `catalog.py` retains the normal read-only
transactional path; both paths use the same Inspector and catalog validation.

Native data adapters borrow the active same-probe invocation context. Python uses
ContextVar; Node registers AsyncLocalStorage through the probe's public context
interface. The adapter owns each native call interval, including transaction body
parentage, while the probe owns delivery. Explicit caller identities remain
authoritative. Finished or foreign contexts are never inherited. See
`tests/test_database_runtime.py` and `tools/test_data_context.mjs` for native
callback, concurrent-request and actual captured Timeline-index checks.

`graph/python_routes.py` extracts Python native route registrations as source
facts. `graph/code_structure.py` includes them in the cached unit; the adapter
fingerprint includes both files. `code_graph/index.py` links known registrations
to their actual local/imported handler symbols. The source factory location stays
separate from the handler definition. Unknown dispatch stays unresolved.

## Optional source structure

Database feature coverage and database-specific checks both use
[data/evidence.py](../skills/vibelens/scripts/bo_observer/data/evidence.py).
It requires fields according to the real outcome: an error type on failure,
row counts when known, and a committed/rolled-back result for transactions.
Configuration, generated capture and source identity must all match before this
specialized contract applies. Ordinary feature capture checks remain strict.

[code_graph/index.py](../skills/vibelens/scripts/bo_observer/code_graph/index.py)
turns parser facts into stable code nodes and typed relations. Its neighboring
[query.py](../skills/vibelens/scripts/bo_observer/code_graph/query.py)
extracts bounded regions and exact boundary endpoints.
[service.py](../skills/vibelens/scripts/bo_observer/code_graph/service.py)
owns source refresh, revision-bound file access and independent export checks.
[code-layer.js](../skills/vibelens/assets/stategraph-viewer/code-layer.js)
loads this optional projection without changing the authored model or claiming
runtime execution. Read [the design](development/code-vis.md) for scope and limits.

## Shared source and rendering boundaries

[graph/source_documentation.py](../skills/vibelens/scripts/bo_observer/graph/source_documentation.py)
extracts concise source explanations and checks documented mapped functions,
API handlers and important parameters. It shares actual handler resolution
with the code index. API endpoint registrations, source handlers and technical
capture anchors retain separate identities and explicit connections.

[code_graph/observation.py](../skills/vibelens/scripts/bo_observer/code_graph/observation.py)
qualifies API observation sources by handler, method and route;
[api-observation.js](../skills/vibelens/assets/stategraph-viewer/api-observation.js)
shares those exact sources across graph values, lifecycle display, replay and
Timeline. `GraphSession` retains a minimal API snapshot independently of the
optional full symbol cache. Recordings freeze it once at their start boundary.
Its revision covers endpoints, bindings, observation links and diagnostics;
unrelated project-tree changes do not expire the recording. Real API changes
and the independent source/model version checks still invalidate old recordings.

[containment-geometry.js](../skills/vibelens/assets/stategraph-viewer/containment-geometry.js)
fits visible labels, glyphs and nested disks with D3;
[containment-view.js](../skills/vibelens/assets/stategraph-viewer/containment-view.js)
rebuilds the visible hierarchy after filtering. The 3D renderer uses displayed
bodies for fitting, picking and projection guides. Hidden owner coordinates
remain saved without expanding visible bounds.
[proximity-layout.js](../skills/vibelens/assets/stategraph-viewer/proximity-layout.js)
supplies bounded source/identifier neighborhood hints to both layouts; it never
creates semantic edges or overrides saved positions.

The floating change panel separates observation rendering in
[change-panel.js](../skills/vibelens/assets/stategraph-viewer/change-panel.js)
from canvas-bound dragging in
[change-panel-position.js](../skills/vibelens/assets/stategraph-viewer/change-panel-position.js).
The compact preview and expanded list share the same recorded rows. Moving or
minimizing the panel has no effect on graph geometry or capture.

### Small rendering modules and their owners

| Module | Owns | Leaves to its caller |
|---|---|---|
| [planar-edge-paint.js](../skills/vibelens/assets/stategraph-viewer/planar-edge-paint.js) | Drawing a supplied route, stroke and arrow on a graphics surface | Graph lookup, route generation, display pools and DOM interaction |
| [spatial-visibility.js](../skills/vibelens/assets/stategraph-viewer/spatial-visibility.js) | Pure visible bounds, containment projections and guides | Node identities, source positions and camera changes |
| [spatial-playback.js](../skills/vibelens/assets/stategraph-viewer/spatial-playback.js) | Transient pulses, instanced transfer arrows, visual clock and GPU cleanup | Application state, selection and camera ownership |
| `renderer.js`, `spatial-renderer.js` | Renderer resources, picking, interaction and render coordination | Model validation and native execution |

`spatial-playback.js` reads a current model/position/route snapshot through an
explicit callback. Projection, scale and frame scheduling come from the renderer.
The 3D renderer retains its public exports and remains lazily loaded by `viewer.js`.

### Database capture modules and their owners

| Module | Responsibility |
|---|---|
| [data/runtime.py](../skills/vibelens/scripts/bo_observer/data/runtime.py) | Operation identities, provenance and transaction lifecycle |
| [data/query_shapes.py](../skills/vibelens/scripts/bo_observer/data/query_shapes.py) | Bounded SQL/Cypher shapes, redaction and explicit access targets; optional parsing loads on demand |
| [data/driver_listeners.py](../skills/vibelens/scripts/bo_observer/data/driver_listeners.py) | Official SQLAlchemy/PyMongo hooks attached to an explicitly supplied runtime and scope |

Query shaping has no runtime, probe, driver or Web dependency. Driver listeners
reuse the caller's operation identity; they do not create another capture owner.
The public `BODataRuntime.attach_sqlalchemy`, `pymongo_listener` and query-shaping
entry points remain available. [Boundary tests](../tests/test_database_module_boundaries.py)
cover these dependencies alongside the existing database regressions.

## Comment and formatting conventions

- Describe purpose at public function boundaries; explain ordering, ownership, and failure handling where they are less obvious.
- Use explicit blocks for validation and state changes. Keep each operation readable on its own line.
- Keep public identifiers, protocol fields, graph IDs, and protected expectations stable during readability work.
- Maintain English source comments. Conversation and page copy may follow the user's selected language.
- Edit the canonical runtime first. Use tools/sync_runtime.py to update installed examples; preserve their definitions and personal configuration.
- Leave third-party bundles and frozen acceptance records unchanged.

Pinned development tools are listed in [tools/formatting](../tools/formatting/). They are separate from runtime dependencies:

    python -m pip install -r tools/formatting/requirements.txt
    npm ci --prefix tools/formatting
    python tools/format_source.py
    python tools/check_source.py --format
    python tests/test_source_quality.py
    node tools/test_detail_panel.mjs

The shared [source scope](../tools/source-scope.json) selects owned Python modules, viewer JavaScript, native JavaScript adapters, and the product site. It excludes vendored Pixi/ELK/Three.js/d3 bundles, installed example copies, tests, and frozen records. Rebuild the pinned spatial bundles with `npm ci` and `npm run build` from tools/spatial; review their hashes and license notices before updating package checks.

`check_source.py` parses Python, checks undefined names and invalid control flow with Ruff, and checks JavaScript bindings, duplicate keys and syntax with ESLint. CI runs the same pinned checks on Windows and Linux. These checks detect source defects; runtime, business and mapping checks remain separate.

For a source-readability-only change, compare executable Python syntax with an explicit baseline:

    python tools/check_readability_equivalence.py --base <commit>
    node tools/check_js_readability_equivalence.mjs --base <commit>

The JavaScript comparison uses TypeScript from the native adapter's development dependencies. These comparisons ignore documentation and source positions. New or structurally changed modules are reported as changes; a relocation needs an explicit review and behavior tests rather than an equality claim. They supplement the actual behavior checks:

    python tools/check_package.py
    python tools/verify.py

When a managed runtime changes, use this order for the maintained examples:

1. Change the canonical source and synchronize its managed copies. Compare configured application sources with the reviewed baseline and installed assets with the canonical source before reviewing the ownership seal.
2. Rebuild affected source bindings, inspect the candidate, and run the unchanged verification and acceptance checks. Run the complete repository regression against these reviewed examples.
3. Freeze each accepted change into a new directory under `.release/stategraph/`. Verify that its candidate matches the current inputs and its accepted verification hash matches the actual verification record. Update the frozen active pointer and manifest; retain earlier records.
4. Stage the source, managed copies, and new frozen records together, then run the clean-export check below. The exporter restores those records; it does not approve them.

Synchronizing managed copies after their review, or exporting before freezing the new approval, correctly makes the candidate stale. Preserve that failed result and repeat the affected review and export steps.

## Routing and node icons

The shared viewer pipeline is `routing-scene.js` (renderer adapters), `routing-client.js` / `routing-worker.js` (epochs and lifecycle), `routing-engine.js` (routing and typed bundles), `routing-navigation.js` (reusable A* channels), and `routing-geometry.js` (R-tree checks and certified smoothing). `route-picking.js` resolves shared strokes to original edges. `node-icons.js` is generated from selected Tabler vectors; `glyphs.js` and `spatial-geometry.js` draw the same vocabulary in 2D and 3D. Rebuild pinned dependencies with `tools/routing/build.mjs` and icons with `tools/routing/build-icons.mjs`.

## Release from a clean checkout

Run `python tools/check_release_export.py --staged` after staging the reviewed candidate. CI uses `HEAD`. The command exports both examples to an isolated directory, restores only their frozen approvals, and requires the normal strict `check` to pass. It never regenerates a graph or approves changed inputs. This catches Git line-ending conversion and files omitted from the release, independently of a warm development checkout.

The HTTP waiting regression holds actual checking tasks at their existing test hook until an HTTP snapshot contains the real running/waiting pair. It then releases those tasks and verifies the normal SQLite effect. This avoids relying on polling speed or lengthening arbitrary demo delays.

The older delivery example’s [HTTP adapter](../examples/delivery/integrations/bo_server.py) enumerates its installed viewer assets, including module and WASM dependencies. `python tests/test_runtime_http.py` checks actual asset bytes/types and business execution. The optional `node tools/test_delivery_browser.mjs` checks the installed example in a real browser; it uses the same Playwright/browser setup as the other browser tools and keeps its temporary application isolated.

## Distribution adapters

The canonical Skill lives in `skills/vibelens/`. `plugins/deepseek-harness/` registers it with the pinned host and binds explicit invocation to the real conversation. `distributions/skillhub/` contains the local archive bootstrap for that catalog's file limit. `tools/build_distribution.py` packages the same canonical bytes and emits checksums. `tools/harness-tests/` tests the actual host registry and invocation pipeline; `tests/test_distribution.py` verifies archive parity, isolation and tamper rejection.
