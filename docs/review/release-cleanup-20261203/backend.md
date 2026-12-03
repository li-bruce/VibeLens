# Backend structure and regression review

The backend already separates project execution, model construction, source analysis,
observation, and presentation. This pass preserves those boundaries and extracts a
concrete mixed responsibility from database capture. It does not replace the native
state engine or weaken model, source, observation, or business checks.

## Responsibilities and dependencies

| Area | Responsibility | Boundary |
| --- | --- | --- |
| `bo_stategraph`, `bo_contracts`, `bo_models`, `execution_contract` | Native state declarations, identity, execution and validation | Project state remains independent of the external Web observer |
| `bo_observer/concepts`, `behavior`, `policy` | Business, state and rule definitions; confirmation; implementation bindings | Concept identity and confirmed meaning remain explicit |
| `bo_observer/workflow` | Source inventory, iteration recall, review, test execution and acceptance | Every accepted candidate requires current evidence |
| `analysis`, `code_graph`, `graph` | Source parsing, physical declarations, semantic links and view projections | Static relationships do not become invented runtime events |
| `observation` | Event admission, context, state frames, recordings and replay | Observes native execution; does not authorize business actions |
| `data` | Storage catalogs, query observations and data evidence | Application owns queries, result consumption and transactions |
| `web`, `control`, `explanations` | Local transport, allowed viewer operations and explanation requests | Web transport stays outside native project execution |
| `delivery`, public entrypoints | Installation, managed synchronization and compatibility imports | Existing imports and CLI commands remain supported |

Public entrypoints are intentional compatibility boundaries. They are not duplicate
implementations to delete. The delivery integration declares the small native files
separately from the external observer; the new data helpers belong only to the observer.

## Refactor

`data/runtime.py` previously combined query parsing, optional driver registration,
operation identity, capture selection and event emission. Its 846 lines are now 602:

- `query_shapes.py` owns bounded SQL/Cypher redaction and supported SQL target analysis.
  It reads statement text without loading the observer runtime, driver or Web service.
- `driver_listeners.py` owns official SQLAlchemy and PyMongo callback registration.
  It receives the existing runtime and operation context rather than creating its own.
- `runtime.py` retains capture policy, provenance, lifecycle, transforms and transaction
  observations. Public listener methods delegate without changing signatures.

Optional libraries remain lazy imports. Unsupported syntax still produces an unknown
query shape; private values do not become a fallback. Listener callbacks retain exact
connection exclusions and runtime ownership, and do not fetch cursors or commit work.

The extracted four functions have equivalent functional ASTs against `fcf4b4f9`, after
normalizing only docstring indentation, explicit receiver/context names, and the former
Mongo `runtime = self` binding. See [audit](backend/audit.json).

The largest remaining coordinator is `observation/recording_session.py` (805 lines).
Its admission, drain and recording ownership share locks and lifecycle ordering.
Splitting it solely to reduce line count would move that coupling rather than remove
it; this release keeps the tested coordinator intact.

## Validation and evidence

| Check | Result |
| --- | --- |
| Existing runtime tests before refactor | 25 passed |
| Existing native integration boundary baseline | 18 passed |
| Existing runtime tests after refactor | 25 passed |
| New import and driver ownership boundaries | 5 passed |
| Database suite | 107 Python tests plus its JS and dialogue-fixture checks passed |
| Function extraction equivalence | Four checks passed |
| Maintained concept fixture evidence adapter | 3 passed |
| Concept fixture acceptance | Mapping, state rules, project, business and concepts passed; 30 intermediate snapshots accepted |
| Real concept browser regression | 7 checks passed in headless Microsoft Edge; 34 concept nodes and 14 mappings |

The first full database run failed in the pre-existing atomic SQLite snapshot tests:
the Windows sandbox denied same-volume temporary hard-link operations. The host retry
passed with the checks unchanged. Both [failure](backend/database-suite.log) and
[retest](backend/database-suite-host.log) are retained. The new PyMongo tests feed
official SDK callback objects into actual listeners; they do not claim a live MongoDB
server test. This pass did not request the optional external database server suite.

## Strict fixture acceptance repair

The old browser fixture submitted state snapshots to the live observer but omitted
them from its verification payload. Its exported events also came from enriched
viewer history rather than the original protocol envelopes. The strict gate exposed
both problems: [missing snapshots](backend/concept-missing-snapshots.json), then
[extra history fields](backend/concept-enriched-events.json).

`tools/concept_browser_fixture.py` verifies the frozen historical source hashes,
copies that project into an isolated directory, and applies two explicit evidence
export edits. It retains raw events and snapshots before admission, including
rejected submissions, and forwards them in producer order. No final state is used
to manufacture intermediate frames. Business source and prior assertions remain
unchanged. The ordinary inspect/review/verify/accept/check workflow is exercised.

The [final acceptance](backend/concept-verification.json) validates all 30 intermediate
snapshots. The [browser result](backend/concept-browser.json) uses the accepted project,
real Flask requests and maintained assets. Microsoft Edge was the actual executable
after the first attempt found no cached Playwright Chromium. This was a local replay
of retained synthetic dialogue source, not a new user conversation or field study.

## Frozen example acceptance recovery

Both shipped examples had stale frozen approvals. Local delivery still pointed at
repair 11, while frozen release history pointed at repair 29. Starting a new change
with current unreviewed inputs would conceal that drift, and the normal `begin`
guard correctly forbids it.

Recovery created `release-cleanup-20261203` with an exact byte copy of the preserved
repair-29 baseline. It retained every old release folder and old pointer/receipt
in the review evidence. All configured business `code_files` were byte-identical
to that baseline; no requirements or executable business symbols changed.

Each new change then underwent inspection, explicit review, actual verification
and acceptance. The first verification exposed missing parser dependencies in
legacy copied adapters. The rerun selected the installed canonical parser through
process-local `BO_ADAPTER_HOME`, matching the clean-export check. Delivery also
required an explicit architecture seal of 39 reviewed managed runtime/viewer files;
the pre-seal failure is retained. No dependency check or managed hash check was
disabled.

Both examples passed mapping, state rules, project tests and business assertions.
Only after acceptance were the new change directory, active pointer, current
source baseline, maintenance record and manifest frozen for release:

- [Delivery evidence](backend/frozen/delivery/accepted-summary.json)
- [Team archive evidence](backend/frozen/team-archive/accepted-summary.json)

The parent release gate still checks the staged clean Git export independently;
these working-tree receipts do not replace that release check.

### Archive gate gap found by complete verification

The second complete repository run found a further gap at archive `validate.py`:
six changed managed files were not sealed. The first recovered acceptance could
pass because archive `sync.json` did not include `architecture_guard.py check`
among its project test commands; `validate.py` ran that check only afterwards.
The four passed reports and clean-export synchronization check therefore did not
establish archive architecture integrity. Their original receipts are retained.

The fix adds the same strict architecture command to archive acceptance, reviews
and explicitly seals the six canonical runtime/version files, and creates the
separate `release-cleanup-architecture-20261203` change through the ordinary
`begin` guard against the previously accepted candidate. Only `sync.json` and
`ownership.json` change in that follow-up; business source and native models do not.
The original frozen `release-cleanup-20261203` folder remains unchanged.

`tests/test_example_architecture_gate.py` checks both example configurations and
executes the archive's actual configured command against a small managed-source
fixture. It verifies pass → tamper rejection → restored-byte pass, with no reseal
or manifest mutation. Both regressions passed. Full archive verification passed
all six configured commands, then acceptance and `archive_demo.py --verify`
including final `validate.py` passed. Only then was the new change frozen. See
[final archive receipt](backend/frozen/team-archive/architecture-accepted-summary.json)
and [complete archive gate result](backend/frozen/team-archive/archive-final-verify.log).
