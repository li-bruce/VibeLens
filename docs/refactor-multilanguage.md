# Shared graph architecture

Python supplies shared graph, validation, recording, querying, and presentation. Each application keeps native business execution and authoritative state. Versioned JSON carries declarations, source facts, and runtime evidence.

Use the [source guide](source-guide.en.md) to find a module and its tests. The
[development ledger](development/behavior-contracts/progress.json) records phase
status and evidence. Earlier [multilingual refactor](review/multilanguage-refactor/README.md)
and [gallery trial](review/english-gallery/README.md) reports remain historical evidence.

## Ownership

| Owner | Contents | Boundary |
|---|---|---|
| Application project | Confirmed business, state and rule models; native business implementation; bindings; independent cases | Executes permissions, transitions and side effects in its own process |
| Installed native adapter | Framework-managed probes, transport and supported executor components | Reads and emits evidence; framework bytes are checked separately from application code |
| VibeLens Python service | Protocol validation, source inventory, graph assembly, recording and inspection | Observes the application through declared interfaces; it is not a second business executor |
| Viewer | Personal views, layout, graph rendering, playback and Timeline | Projects existing identities and evidence; presentation changes do not rewrite definitions |
| Coding workflow | Clarification, scope recall, source synchronization and acceptance | Checks the implementation against confirmed definitions and independent expectations |

Each layer may contain several independent or connected model networks. Network
membership, source containment, semantic equivalence and runtime causality are
different relations. An object can have distinct business, state and source
nodes connected by explicit mappings; its display name is not its identity.

## Responsibilities

| Module under scripts/bo_observer/ | Responsibility |
|---|---|
| `protocol.py`, `schemas/` | Versioned JSON, identities and wire validation |
| `concepts/`, `behavior/`, `policy/` | Business/state/rule definitions, bindings, agreement and validation |
| `source_scope.py`, `sources.py`, `code_graph/` | Owned source boundaries, language facts, files, symbols and API registrations |
| `data/` | Declared storage structure, query observations and database evidence |
| `graph/` | Typed relations, containment, projections, source navigation and focused extraction |
| `workflow/` | Recall, change inventory, source synchronization and separate acceptance results |
| `observation/` | Event admission, provenance, retention, recording and historical frames |
| `web/`, `service.py` | HTTP access, graph queries, details and preferences |
| `control/` | Explicit conversation/project scope and permitted view/replay operations |
| `analysis/` | Optional bounded model analysis; separate from native execution |
| `delivery/` | Managed-file ownership, installation, migration and export |
| `adapters/` | Native Python/JavaScript probes, transport and supported executors |

Top-level scripts retain thin compatibility entrypoints. Target-project bo_stategraph/ contains declarations, bindings, and required native components; it does not duplicate application business logic in the Python service. The canonical full viewer is assets/stategraph-viewer/.

```mermaid
flowchart LR
  C[Confirmed dialogue] --> D[JSON business, state and rule networks]
  D --> P[Python graph service]
  D --> E[Native executor in drive mode]
  L[Application logic in observe mode] --> A[Native capture adapter]
  E --> A
  A -->|JSON events and snapshots| P
  S[Project source] --> F[Language parser]
  F -->|JSON source facts| P
  P --> V[Graph, replay, export]
  D --> Q[Iteration verification]
  F --> Q
  A -->|Native evidence| Q
  T[Independent cases and expectations] --> Q
```

Confirmed business grouping, source facts, and actual observations share stable node identities but cannot stand in for one another. Ordinary relation edges are not executable transitions. Filtering does not change the full model.

## Dependency rules

1. Pure protocol, geometry and query helpers operate on explicit values. They do
   not import an HTTP server, native business service or rendering coordinator.
2. Coordinators own mutable lifetimes: the observer session admits records; the
   native runtime owns execution; each renderer owns its scene and interaction.
   Helpers receive the specific values or callbacks needed for their task.
3. Database and telemetry integrations import optional drivers only when used.
   Native capture preserves the application's return values and exceptions.
4. The viewer shares identity, layout and routing inputs between 2D and 3D.
   Renderer-specific painting and GPU resources stay behind the renderer boundary.
5. Installed examples are integration fixtures. Change canonical Skill sources
   first, then synchronize managed copies and rerun their original acceptance gates.

The [module boundary regressions](../tests/test_database_module_boundaries.py)
check the database split. Frontend painting, lifecycle and browser regressions
check the renderer split; the source guide lists their entry points.

## Migration and verification

Preserve earlier checks and active change baselines. Separate common services and language adapters, retire unchanged obsolete managed files, and report conflicts for modified files. Preserve project declarations, private layout settings, and historical evidence.

Drive/observe is an explicit user choice. Both require independent source inventory, capture, and final verification. Business ambiguity goes to the user; implementation ambiguity is reconciled against current source and actual cases.

Reports separate mapping fidelity, state constraints, business expectations, and project checks. Static calls remain candidates; dynamic targets, permissions, and values need runtime evidence. Scripted dialogues are development tests, not human-usability studies. Never remove or weaken earlier assertions to obtain a pass.
