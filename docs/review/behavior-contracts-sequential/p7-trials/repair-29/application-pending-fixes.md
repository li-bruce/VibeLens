# Pending fixes — read-only provider and documentation closeout

Publication note (2026-12-03): original local source locations are retained as literal citations because the trial working directory is not part of the published repository. The observations below are unchanged. The [byte-exact original](../../../release-cleanup-20261203/application-pending-fixes.original.txt) and [conversion receipt](../../../release-cleanup-20261203/historical-link-repair.json) preserve the original link syntax and provenance.

Checked at **2026-11-22T05:26:51.770473+08:00 (Asia/Singapore)**. Project: `C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app`.

**No fix was applied.** This task performed static source/AST reading, file hashing, three GETs of observer-only browser assets, and read-only process/listener inspection. No business tests, six-command verify, browser build, business operation, recording, provider CLI, database connection/migration, source edit, service restart or accept was executed. This new checklist is the only output file written.

“Current provider” below means the still-installed `../context-closure-skills/vibelens`, previously handed off at commit `66efb5e24ae4b702bfa8f0515c90a3f2c2e637c4`. The main-repository receiver optimization has **not** been delivered here; its future bytes are not assessed. “Old” means `../node-migration-final-skills/vibelens`. The ordered-evidence and fixed historical batch-candidate references are listed separately.

The handed-off C is `4697073ae0da8a50bec7c4541e5ea35c327c0224e1694b681d0aa99c7f96fab3`; B is `df85427462bd8faf293b740102d40e8be57960a40214efe22894a6d504ec6f55`. All 51 watched file hashes still match that sealed source snapshot; this is a read-only consistency comparison, not a new canonical acceptance.

## Pending-fix checklist

- [ ] **D1 — Correct the current README's preparation promise.** `README.md:33` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/README.md:33`)–36 still says “An already accepted task still prepares”. This is too broad: an accepted but still queued task is reauthorized immediately before preparation, and can terminate cancelled. Keep the atomic submission authorization/requester commitment, current-start authorization, already-started/ready completion and original-requester repeat collection distinct. The current authoritative requirement is `intent.json:28` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/intent.json:28`); native current-start authorization is at `src/service.mjs:271` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/src/service.mjs:271`), with cancellation before artifact copying at lines 283–284. `public/index.html:27` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/public/index.html:27`) and `public/app.js:167` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/public/app.js:167`) already describe the current rule correctly and need no semantic rollback. The eventual documentation should also retain cancelled-task no-revival, a newly authorized request after re-share, and a queued task allowed if sharing is restored before its start. Do not rewrite original U5/U7 evidence, confirmation history or protected assertion IDs to erase the earlier design.

- [ ] **P1 — Align the operational provider selection contract when the new provider is delivered.** The maintained source has 28 provider selection/fixed-reference points (complete inventory below). Most optional selectors still default to node-migration-final-skills; two default to ordered-evidence-skills. The current review launcher explicitly sets both provider environment variables to context-closure-skills, so the recent run and present services are not evidence that the old default was actually selected. However, a fresh default invocation does not reproduce the currently handed-off provider. Update the normal entry points, README launch instructions and delivery receipts coherently; preserve native SDK ownership and all six commands/fields/limits.

- [ ] **P2 — Resolve the two-variable precedence mismatch.** `tooling/unified_browser_run.py:19` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/unified_browser_run.py:19`) chooses **BO_DIAGNOSTIC_SKILL**, defaulting to the old package; line 82 writes that result into the children's **VIBELENS_SKILL**. Setting VIBELENS_SKILL alone therefore does not select the same provider for this wrapper. Ordinary launchers and native helpers use VIBELENS_SKILL directly. Treat a deliberately selected comparison provider as a distinct recorded run; do not let these variables silently disagree. Current review helpers explicitly set both equal, which is why this issue does not itself establish mixed providers in the failed repaired batch.

- [ ] **B1 — Make the browser bundle's provider input explicit.** `integrations/bo_client.mjs:4` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/integrations/bo_client.mjs:4`) really imports bo_otel.mjs from node-migration-final-skills. `package.json:15` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/package.json:15`) invokes esbuild on that file and does not resolve that static import from VIBELENS_SKILL. Merely changing the runtime environment will not redirect it. Include this build input and its dependency provenance in the eventual coordinated provider change and resulting asset receipt. The existing asset visibly embeds the old path, while its two external native SDK modules are served from the project's managed current files. This is an inconsistent selection mechanism, but **not a proven byte mismatch in today's tracing helper**: bo_otel and all 29 visible provider-source markers in the current bundle have identical old/current file hashes. Do not attribute dropped 421 to the old path on that basis.

- [ ] **B2 — Review the fixed TypeScript documentation-tool dependency.** `tooling/document_callbacks.cjs:4` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/document_callbacks.cjs:4`) requires TypeScript from the old provider directory, with no environment selector. Its package.json and lib/typescript.js are byte-identical between the old/current packages now; retain that qualification. It is a source-documentation tool, not a runtime or browser entry. Align its dependency provenance when updating the provider; no documentation regeneration was run here.

- [ ] **D2 — Refresh the current-status pointers without rewriting historical notes.** `README.md:18` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/README.md:18`)–21 describes the old default provider; `findings.md:6` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/findings.md:6`) names node-retest-skills and a four-level relative Python path, while the actual dev launcher uses the supplied three-level path. `task_plan.md:1` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/task_plan.md:1`) still identifies the preparation-start iteration as current; line 5 names ordered-evidence and revision 168; line 18 calls the older queue-start evidence directory current. `progress.md:331` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/progress.md:331`) ends with a dated static handoff claiming ports free, native/migration/recording still pending and revision 168. These snapshots are historically scoped and should remain as historical evidence, but they are unsuitable as the current operational summary. Add a clearly dated current pointer to the announcement/bootstrap repaired-batch handoff, its failed ordinary result and the forthcoming provider delivery. At this read, personal preferences are revision **538**, after the main session's independent UI work; 405 is the earlier frozen trial snapshot, not a value to restore. No blanket admission-time promise was found in the current public download UI; it already explains the start check.

- [ ] **A1 — Keep acceptance scopes explicit in the next batch.** The current original ordinary run exited 1 and its second record remains interrupted with native queue drops 421; its later six-command post-verify exited 0. Preserve both results, the first jsonRequest failure batch, all 39 raw records, 647 nodes / 666 field definitions, native8192/browser4096 budgets, original batch/deadline limits, source/SQL and saved views. Do not present post-verify alone or a healthy newly started producer as complete ordinary acceptance. Main session will supply the new provider and consolidated repair instructions before any next batch.

## Actual provider-selection and packaging inventory

The scan covered maintained `src/`, `public/`, `integrations/`, `tooling/`, `tests/`, package scripts and current managed adapter references. Dependency/cache trees and frozen `initial-node-app`, prior change baselines, migrations and historical review source copies are not additional current launch entry points. A fixed historical analysis script is included but is explicitly not a runtime selection.

| Project location | Selection / reference |
|---|---|
| `integrations/bo_client.mjs:4` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/integrations/bo_client.mjs:4`) | Static node-migration-final-skills; environment does not select this import |
| `integrations/bo_data_wiring.mjs:7` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/integrations/bo_data_wiring.mjs:7`) | VIBELENS_SKILL → node-migration-final-skills |
| `integrations/bo_export_schema.py:10` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/integrations/bo_export_schema.py:10`) | VIBELENS_SKILL → node-migration-final-skills |
| `integrations/bo_observe.mjs:67` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/integrations/bo_observe.mjs:67`) | VIBELENS_SKILL → node-migration-final-skills |
| `integrations/bo_order_witness.mjs:12` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/integrations/bo_order_witness.mjs:12`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/bind_behavior.py:9` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/bind_behavior.py:9`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/bind_concepts.py:9` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/bind_concepts.py:9`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/browser_evidence.mjs:15` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/browser_evidence.mjs:15`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/browser_trials.mjs:14` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/browser_trials.mjs:14`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/build_model.py:11` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/build_model.py:11`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/configure_database.py:8` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/configure_database.py:8`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/dev.mjs:8` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/dev.mjs:8`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/document_callbacks.cjs:4` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/document_callbacks.cjs:4`) | Static node-migration-final-skills; environment does not select this import |
| `tooling/inventory.py:7` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/inventory.py:7`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/observe.py:10` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/observe.py:10`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/project_checks.py:12` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/project_checks.py:12`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/record_admission_confirmation.py:9` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/record_admission_confirmation.py:9`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/review_candidate.py:7` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/review_candidate.py:7`) | VIBELENS_SKILL → node-migration-final-skills |
| `tooling/sync_preparation_start.py:11` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/sync_preparation_start.py:11`) | VIBELENS_SKILL → ordered-evidence-skills |
| `tooling/unified_browser_run.py:19` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/unified_browser_run.py:19`) | BO_DIAGNOSTIC_SKILL → node-migration-final-skills |
| `tooling/viewer_profile.py:14` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/viewer_profile.py:14`) | Required VIBELENS_SKILL; no fallback |
| `tooling/viewer_stack.py:11` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/viewer_stack.py:11`) | Required VIBELENS_SKILL; no fallback |
| `tooling/viewer_timing.py:177` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/viewer_timing.py:177`) | Required VIBELENS_SKILL; no fallback |
| `tests/concurrency.test.mjs:15` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tests/concurrency.test.mjs:15`) | VIBELENS_SKILL → node-migration-final-skills |
| `tests/native_reader.mjs:9` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tests/native_reader.mjs:9`) | VIBELENS_SKILL → node-migration-final-skills |
| `tests/queue_start_scenario.mjs:13` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tests/queue_start_scenario.mjs:13`) | VIBELENS_SKILL → ordered-evidence-skills |
| `tooling/record_confirmation.py:8` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/record_confirmation.py:8`) | Required provider path in argv[1] |
| `tooling/analyze_batch_run.py:15` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/tooling/analyze_batch_run.py:15`) | Fixed historical node-batch-candidate-skills; report-only |

Important branch details:

- `tooling/build_model.py` selects an old default, then delegates the later-stage path to `tooling/sync_preparation_start.py`; that helper's own absent-environment fallback is ordered-evidence. `tooling/observe.py` chooses its Python import root without exporting its fallback into a previously absent child VIBELENS_SKILL; the Node helpers have their own defaults. Explicit provider inheritance is therefore material, even where a currently imported low-level file happens to be identical.
- The three optional viewer profiling wrappers require VIBELENS_SKILL; they have no silent fallback. They were not run for this audit.
- `tooling/record_confirmation.py:8` requires argv[1] and invokes the selected bo_concepts CLI. It is a historical/manual confirmation helper; this audit did not execute it or create confirmations.
- `tooling/analyze_batch_run.py:14–15` is bound to historical run `unified-1795147982` and node-batch-candidate-skills. Preserve its historic pairing; do not silently replace it with the current provider and reinterpret old evidence.
- `OLD_PACK = ...recording-copy-skills/vibelens` remains a declared but unused legacy variable in the current review helper. It is not the provider selected by this batch's CLI defaults or live launcher.

The six package-script entry points are:

| package.json script | Actual path / boundary |
|---|---|
| `start` | `node src/server.mjs`; observer starts only when VIBELENS_ENABLED=1, then follows bo_observe's selector and the local managed adapters. |
| `test` | Native `tests/business.test.mjs`; not a complete browser/recording acceptance. |
| `observe` | Direct `tests/observe.mjs`; reaches native observer helpers and controlled-case helpers with the selections listed above. |
| `model` | `python tooling/build_model.py`; the executable is ambient Python, not automatically VIBELENS_PYTHON. The script selects/imports its provider as listed above. |
| `dev` | `tooling/dev.mjs`; VIBELENS_SKILL → old fallback; VIBELENS_PYTHON → supplied `../../../.venv/Scripts/python.exe`; starts bo.py from its selected provider and the native app. |
| `build:observer` | `esbuild integrations/bo_client.mjs --bundle --format=esm --platform=browser --external:/api/bo/* --outfile=bo_stategraph/config/assets/client.mjs`; static old bo_otel input. No other active esbuild/browser-bundle command was found. |

Current same-chat review/runtime selection is explicit, not the fallback:

- `review/runtime/announcement-module-bootstrap-repaired-20261122/change_tools.py:12` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/review/runtime/announcement-module-bootstrap-repaired-20261122/change_tools.py:12`): `PACK = APP.parent / "context-closure-skills/vibelens"`
- `review/runtime/announcement-module-bootstrap-repaired-20261122/change_tools.py:16` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/review/runtime/announcement-module-bootstrap-repaired-20261122/change_tools.py:16`): `ENV = dict(os.environ, VIBELENS_SKILL=str(PACK), BO_DIAGNOSTIC_SKILL=str(PACK), VIBELENS_PYTHON=str(PY),`
- `review/runtime/announcement-module-bootstrap-repaired-20261122/change_tools.py:49` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/review/runtime/announcement-module-bootstrap-repaired-20261122/change_tools.py:49`): `env = dict(ENV, VIBELENS_SKILL=str(provider), BO_DIAGNOSTIC_SKILL=str(provider))`
- `review/runtime/announcement-module-bootstrap-repaired-20261122/start_live_services.py:15` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/review/runtime/announcement-module-bootstrap-repaired-20261122/start_live_services.py:15`): `PACK = APP.parent / "context-closure-skills/vibelens"`
- `review/runtime/announcement-module-bootstrap-repaired-20261122/start_live_services.py:34` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/review/runtime/announcement-module-bootstrap-repaired-20261122/start_live_services.py:34`): `env = dict(os.environ, VIBELENS_SKILL=str(PACK), BO_DIAGNOSTIC_SKILL=str(PACK), VIBELENS_PYTHON=sys.executable, PYTHONDONTWRITEBYTECODE="1", PYTHONUTF8="1", PYTHONIOENCODING="utf-8", TEAM_FILES_SQLITE_URL="sqlite:///var/db/application.sqlite", APP_DATA_ROOT=str(APP / "var"), PORT="8925", VIBELENS_PORT="8926", VIBELENS_ENABLED="1")`

`runtime_tools.py` reexports change_tools; the ordinary wrapper consumes that environment. The existing service-start receipt and actual Python listener command both identify context-closure-skills. Node's live process environment was not invasively re-read; the retained launcher source/receipt specifies its environment, and the live served SDK bytes were independently checked below.

The served asset chain is `public/app.js:3` → `/api/bo/client.mjs` → `bo_stategraph/config/assets/client.mjs`; bo_web_routes serves the external native runtime/capture imports from `bo_stategraph/` (lines 8–11, 23–31). If no observer is attached, the client route supplies a no-op module. `bo_stategraph/integration.json` owns the three managed SDK hashes; collector.json supplies endpoint/build/token, not a provider directory. No collector token is included in this report.

| Read-only GET | Local served file | Bytes | Response SHA-256 | Equal to disk |
|---|---|---:|---|---|
| `/api/bo/client.mjs` | `bo_stategraph/config/assets/client.mjs` | 115226 | `46dbca7febbd21679ea26e18f4325d769ac34e8cebd1b463a9a8e74fa88eb88a` | yes |
| `/api/bo/native-runtime.mjs` | `bo_stategraph/bo_runtime.mjs` | 30898 | `564074344add655b3b7715e0819fcd7b50c7b13f1511053cf4f8b64c225a4a94` | yes |
| `/api/bo/native-capture.mjs` | `bo_stategraph/bo_capture.mjs` | 3147 | `364ca104520019ba1b0d2418327c873666eab77e0fee33400774141426f5f657` | yes |

## Full SHA-256 comparison of referenced provider files

These 43 comparisons cover direct Python/JavaScript/CLI references, public-facade implementation pointers and the actual collector batch/session chain used by the current service. They are file-byte comparisons, not claims of behavioral equivalence or a complete recursive Python/npm dependency proof. Missing means absent in that provider. Old/current: **28 identical, 15 different**; the old package lacks the current event-batch schema.

Paths are relative to each provider root.

| Referenced file | Old node-migration SHA-256 | Current context-closure SHA-256 | Result |
|---|---|---|---|
| `scripts/behavior_model.py` | `91bd0baa9227e19f51c8195989c0fc4eab4945fdaa752050232b30d319998470` | `91bd0baa9227e19f51c8195989c0fc4eab4945fdaa752050232b30d319998470` | identical |
| `scripts/bo.py` | `820cf57fbeaec91cdf25492ce809e2323febb5c7eb09489868b4b598d2815411` | `820cf57fbeaec91cdf25492ce809e2323febb5c7eb09489868b4b598d2815411` | identical |
| `scripts/bo_code.py` | `27baf69e469d52eec5be82ee7cf6eaac55b2057f56b0d5493dc9184456795aa4` | `27baf69e469d52eec5be82ee7cf6eaac55b2057f56b0d5493dc9184456795aa4` | identical |
| `scripts/bo_concepts.py` | `35e809fe06aeaf239d70edb33b6760e9905216ea39fbb1eab1e515bb2e65532d` | `35e809fe06aeaf239d70edb33b6760e9905216ea39fbb1eab1e515bb2e65532d` | identical |
| `scripts/bo_db.py` | `89bc39d28f4622e84b175c3d444bd2e1a3469a9a77d4da30b87609804aca3b97` | `89bc39d28f4622e84b175c3d444bd2e1a3469a9a77d4da30b87609804aca3b97` | identical |
| `scripts/bo_integrate.py` | `5e513a722eaebdf55ec6b912c8d8acafb61edce3a72fd889829ad3f1735baadf` | `5e513a722eaebdf55ec6b912c8d8acafb61edce3a72fd889829ad3f1735baadf` | identical |
| `scripts/bo_observer/__init__.py` | `13155505111c5fdb9661c500bb3367aa73b93ad49d3535d6e49164c433f1b18c` | `13155505111c5fdb9661c500bb3367aa73b93ad49d3535d6e49164c433f1b18c` | identical |
| `scripts/bo_observer/adapters/javascript/bo_capture.mjs` | `364ca104520019ba1b0d2418327c873666eab77e0fee33400774141426f5f657` | `364ca104520019ba1b0d2418327c873666eab77e0fee33400774141426f5f657` | identical |
| `scripts/bo_observer/adapters/javascript/bo_data.mjs` | `bfdf840ab81f1819a2a3b283b63c29ed4af6ce2996e53b115f538783d21193c3` | `bfdf840ab81f1819a2a3b283b63c29ed4af6ce2996e53b115f538783d21193c3` | identical |
| `scripts/bo_observer/adapters/javascript/bo_http.mjs` | `91ff72f050d12d2f8183f7fa3b07072e9158b6f68bcaca351df55ad77dcae172` | `91ff72f050d12d2f8183f7fa3b07072e9158b6f68bcaca351df55ad77dcae172` | identical |
| `scripts/bo_observer/adapters/javascript/bo_otel.mjs` | `5a9c49a5efec73c50a276284da49f244b315328aeb73966ec3c96ddc96da2200` | `5a9c49a5efec73c50a276284da49f244b315328aeb73966ec3c96ddc96da2200` | identical |
| `scripts/bo_observer/adapters/javascript/bo_runtime.mjs` | `98b01fb931ebd6d2e165db47a2b70b1d5d45fab18ba877f9d69e1f34e64654e9` | `564074344add655b3b7715e0819fcd7b50c7b13f1511053cf4f8b64c225a4a94` | DIFFERENT |
| `scripts/bo_observer/adapters/javascript/node_modules/typescript/lib/typescript.js` | `3ae902c92cc44dace175c0e69e13a4b0899f6983c6121d76b9ab8dd5795e7675` | `3ae902c92cc44dace175c0e69e13a4b0899f6983c6121d76b9ab8dd5795e7675` | identical |
| `scripts/bo_observer/adapters/javascript/node_modules/typescript/package.json` | `822ef7ca6452205657b6288b066481ecf508bfbf43455d715cf7d3ec457561e6` | `822ef7ca6452205657b6288b066481ecf508bfbf43455d715cf7d3ec457561e6` | identical |
| `scripts/bo_observer/behavior/contract.py` | `41659976909459c41969b1881762347ab59843c1c13a073f29ff6a85902ec46c` | `41659976909459c41969b1881762347ab59843c1c13a073f29ff6a85902ec46c` | identical |
| `scripts/bo_observer/behavior/native_runtime.py` | `ed84e6fdb41ab7f932b8064a85755d2495632346c819a522e79fbf85aee64b12` | `ed84e6fdb41ab7f932b8064a85755d2495632346c819a522e79fbf85aee64b12` | identical |
| `scripts/bo_observer/code_graph/service.py` | `ccc35aa349956b177b2e13af9549c6ad4047879f2edee46d4603fee991ea3c1b` | `4eb794e271531fb38eef647f1890e6123434ee5223ce00b2ee04e6bf1a864b11` | DIFFERENT |
| `scripts/bo_observer/concepts/anchors.py` | `4809412b07ccde3fb8b61223f416a616636a2b82b934fe24e8ba3c5ff5e7cbcc` | `4809412b07ccde3fb8b61223f416a616636a2b82b934fe24e8ba3c5ff5e7cbcc` | identical |
| `scripts/bo_observer/concepts/common.py` | `65f0c58bd5ea8df3223d9bbf1518dbaca97e9f1341143c9a7b99ff8fee64d051` | `65f0c58bd5ea8df3223d9bbf1518dbaca97e9f1341143c9a7b99ff8fee64d051` | identical |
| `scripts/bo_observer/concepts/model.py` | `f5505604be460888e5362e264f8df60f2eb6e4e49d5e1b3d781bd2d9e3737180` | `f5505604be460888e5362e264f8df60f2eb6e4e49d5e1b3d781bd2d9e3737180` | identical |
| `scripts/bo_observer/concepts/semantics.py` | `240c6aa87f084d64feb9b4aa5391ac1bb3ca18ea8a2faaeaf1e5cf92c09a3c85` | `240c6aa87f084d64feb9b4aa5391ac1bb3ca18ea8a2faaeaf1e5cf92c09a3c85` | identical |
| `scripts/bo_observer/data/catalog.py` | `584160c51ae7eae4d132d8abace12376c21c4766b291beb680725e4d6f993032` | `f2c917e4dbdac016af16ab611758609e305dd02f2e6c69f031984078782617e4` | DIFFERENT |
| `scripts/bo_observer/data/sync.py` | `adbb7def7a90f1c9d7fba00d64b111ebd9229be4ef0b2e4244834969547943bb` | `ce211cdad1ec486168cc956f14ba1deb541213dc4014c292b79007acdf1276cb` | DIFFERENT |
| `scripts/bo_observer/data/watcher.py` | `688c5decd1aeeb8fcfe28f69a73d791f3fec2337b8411dd882048b15cb8096bd` | `630301644b0ff23040a4e1f5238f040a57b9e0387cd05aca323a8b91a9dab125` | DIFFERENT |
| `scripts/bo_observer/graph/code_structure.py` | `04dea344a96aad452935d06221b3a023fb552bd24205ca7c04a35517f605f0dd` | `b7638a15326f8b9a8b8ccb6247d8d7d4fc7e56e94b15e11d45deda37b13f2440` | DIFFERENT |
| `scripts/bo_observer/graph/source_documentation.py` | `3ec095ab2bc120a04ede572a225a5460e40f50809ef1e362e8e2bfe370b891dc` | `3ec095ab2bc120a04ede572a225a5460e40f50809ef1e362e8e2bfe370b891dc` | identical |
| `scripts/bo_observer/model_io.py` | `7b375f3cf4500e62d22a74e7653c851d3582031f2cdd72e3c4cd6eaba5a5ccb0` | `7b375f3cf4500e62d22a74e7653c851d3582031f2cdd72e3c4cd6eaba5a5ccb0` | identical |
| `scripts/bo_observer/observation/behavior_context.py` | `13ba7c1caf718b46f6be592de2f965deb6bdbaba39e4045d437541b6fdfddf28` | `e5a6deccae0228dd156ee681956b68ee01c382e9040aba0999710a1f90a57eef` | DIFFERENT |
| `scripts/bo_observer/observation/event_batch.py` | `fa18d0cf77bb6e2887b4641148250cff9b9e5cdfba842ddc31cc30371d1cc4a7` | `26080ac3f5d2a7f15fc10111345b184ace9b152cf08197f44826f2f4c3525bc4` | DIFFERENT |
| `scripts/bo_observer/observation/session.py` | `8b3b246aeb1a81f73a1586929d30845197ed9c60c299dc39b1356c2c3704b511` | `a05ce72e85971a263a02a11948615b14b91473e0b301bf3d8cc094cc1e949dd1` | DIFFERENT |
| `scripts/bo_observer/policy/definition.py` | `cdcdb5c1963ebc10ed2080ad85ad96649a05d1c2ac322d106059a2ed4d5e294e` | `cdcdb5c1963ebc10ed2080ad85ad96649a05d1c2ac322d106059a2ed4d5e294e` | identical |
| `scripts/bo_observer/policy/projection.py` | `3c1a9fbc75a205ed96976dba3bde799fe840e8dea28d96b9459c9d6470d25e28` | `3c1a9fbc75a205ed96976dba3bde799fe840e8dea28d96b9459c9d6470d25e28` | identical |
| `scripts/bo_observer/schemas/event-batch.schema.json` | MISSING | `8c55fc23cd576a5124e99a6f8a13b6b3fecc58e4c09e279f58886087e1f6131f` | DIFFERENT |
| `scripts/bo_observer/service.py` | `8109047e389cb897131409541dd81c52f368a8d635cd51963f95370cfe6d0d3a` | `ec32a8f74bf1b91b8dfb0f8eaa8f464f90092a4a2d7b6cc2be40e697d86d006f` | DIFFERENT |
| `scripts/bo_observer/sources.py` | `1825132f71cabf6cb1704bce0310274a41edd83f6947e3f57f93c93dbff13ddb` | `1825132f71cabf6cb1704bce0310274a41edd83f6947e3f57f93c93dbff13ddb` | identical |
| `scripts/bo_observer/web/__init__.py` | `e30010b1ba3b74b5561b63146649ccaa753c929169ceacd13fca74f2062ae84b` | `e30010b1ba3b74b5561b63146649ccaa753c929169ceacd13fca74f2062ae84b` | identical |
| `scripts/bo_observer/workflow/change_sync.py` | `0936e5bae769c92235af3360d69dca0fedff21dcf4b6a3a0b895ba306ae27d58` | `525f52d05ca07259d1765fbda0e72881eb7db7ec89d496d3c2cc6e85b47ca4ab` | DIFFERENT |
| `scripts/bo_observer/workflow/sync_config.py` | `d2fc18a046aafeb2f90e022e6da541a66d8a77f3eb5b0e800358e22c90cfe397` | `d2fc18a046aafeb2f90e022e6da541a66d8a77f3eb5b0e800358e22c90cfe397` | identical |
| `scripts/bo_policy.py` | `90237349c2ac7e907f396b5d9883e817ecdd0b7005a22577b0ae13b2b5e9dc0a` | `7fef5dc34a1731013d38966853cb5c679be2139940d8071c09cb252f7d22cd1a` | DIFFERENT |
| `scripts/bo_stategraph.py` | `da9d927d959a3f28fd03010bf568507e48f616b6965c37d4ff8335155cad5d6b` | `907b2409cf836c764ac42b13f0bebae729e171d3c36eafb6aa13f69ddfe0d68f` | DIFFERENT |
| `scripts/bo_trace.py` | `4146897f4a646cee203dee7c9e126cae272dfaca3bfa151e3b20df99b3df567b` | `cc316c1fd17476a676911476bdf67fcd00fd84d926d83bdaba0e1ecbd673a6cb` | DIFFERENT |
| `scripts/code_structure.py` | `a3fc5ea54f613a6e97595e0fc51c61fb3526bb2c50eff49bf16be02b029b4530` | `a3fc5ea54f613a6e97595e0fc51c61fb3526bb2c50eff49bf16be02b029b4530` | identical |
| `scripts/implementation_coverage.py` | `903a70c9b48d7423a5bd08d055ebed77d948a61027914af4a42d56070cdd5a8e` | `903a70c9b48d7423a5bd08d055ebed77d948a61027914af4a42d56070cdd5a8e` | identical |

The project's three currently managed files have these actual bytes:

| Project file | SHA-256 | Equal to current package | Equal to old package |
|---|---|---|---|
| `bo_stategraph/bo_runtime.mjs` | `564074344add655b3b7715e0819fcd7b50c7b13f1511053cf4f8b64c225a4a94` | yes | no |
| `bo_stategraph/bo_capture.mjs` | `364ca104520019ba1b0d2418327c873666eab77e0fee33400774141426f5f657` | yes | yes |
| `bo_stategraph/bo_http.mjs` | `91ff72f050d12d2f8183f7fa3b07072e9158b6f68bcaca351df55ad77dcae172` | yes | yes |

For the ordered-evidence fallback, 39 of the same 43 referenced files equal current. The four differing files are below. The directly used bo_data.mjs is identical; the complete package is not thereby identical.

| File | Ordered-evidence SHA-256 | Current SHA-256 |
|---|---|---|
| `scripts/bo_observer/adapters/javascript/bo_runtime.mjs` | `f641ca01de63c973c8aa5554e56190060cca858d7939761a866df223d87910c0` | `564074344add655b3b7715e0819fcd7b50c7b13f1511053cf4f8b64c225a4a94` |
| `scripts/bo_observer/code_graph/service.py` | `848aa6607b2a71dccb8896cc0d772d313a9d27e8726908d8422916ca37148152` | `4eb794e271531fb38eef647f1890e6123434ee5223ce00b2ee04e6bf1a864b11` |
| `scripts/bo_observer/observation/behavior_context.py` | `13ba7c1caf718b46f6be592de2f965deb6bdbaba39e4045d437541b6fdfddf28` | `e5a6deccae0228dd156ee681956b68ee01c382e9040aba0999710a1f90a57eef` |
| `scripts/bo_observer/observation/session.py` | `cb36c81a7778c4f97d48cc2424a417c2b996bf035bcf25c56a461632637839e8` | `a05ce72e85971a263a02a11948615b14b91473e0b301bf3d8cc094cc1e949dd1` |

The fixed historical analysis script reads the following node-batch-candidate files:

| File | Historical node-batch SHA-256 | Current SHA-256 | Result |
|---|---|---|---|
| `scripts/bo_observer/adapters/javascript/bo_runtime.mjs` | `d7a046bfe761f92ad5a35abdf4fb823c41cb08d1c918983e48091eb0e3f17b20` | `564074344add655b3b7715e0819fcd7b50c7b13f1511053cf4f8b64c225a4a94` | DIFFERENT |
| `scripts/bo_observer/adapters/javascript/bo_capture.mjs` | `364ca104520019ba1b0d2418327c873666eab77e0fee33400774141426f5f657` | `364ca104520019ba1b0d2418327c873666eab77e0fee33400774141426f5f657` | identical |
| `scripts/bo_observer/adapters/javascript/bo_http.mjs` | `91ff72f050d12d2f8183f7fa3b07072e9158b6f68bcaca351df55ad77dcae172` | `91ff72f050d12d2f8183f7fa3b07072e9158b6f68bcaca351df55ad77dcae172` | identical |
| `scripts/bo_observer/schemas/event-batch.schema.json` | `8c55fc23cd576a5124e99a6f8a13b6b3fecc58e4c09e279f58886087e1f6131f` | `8c55fc23cd576a5124e99a6f8a13b6b3fecc58e4c09e279f58886087e1f6131f` | identical |

## Existing browser-bundle provider inputs

The live/disk client is **115226 bytes**, SHA-256 `46dbca7febbd21679ea26e18f4325d769ac34e8cebd1b463a9a8e74fa88eb88a`. It has 86 visible esbuild source-marker comments, including 29 from node-migration-final-skills. All 29 have the same file bytes in the installed current package. Source-marker comments establish the visible provenance in this unminified asset; no build was rerun and no missing build metafile was invented.

The two external imports remain `/api/bo/native-runtime.mjs` and `/api/bo/native-capture.mjs`, whose current served hashes are listed above. Thus the static old bo_otel path and the served current native runtime are separate mechanisms.

The following paths are relative to `scripts/bo_observer/adapters/javascript/` in both provider roots. One hash is shown because old and current are equal.

| Visible old-provider source in bundle | Old = current SHA-256 | Result |
|---|---|---|
| `node_modules/@opentelemetry/api/build/esm/platform/browser/globalThis.js` | `4331331856963955351f7898b9b026f007f8de8f4e4e122e82d9f36161fb20f7` | identical |
| `node_modules/@opentelemetry/api/build/esm/version.js` | `357182c62aa4d3dbb27b3c6c990eab6fd8995b623e9d073f218a502f6559b72f` | identical |
| `node_modules/@opentelemetry/api/build/esm/internal/semver.js` | `eaecf7120a7b9be0dec2e45c8263e045382e240e56a9d35f373a1f498b9f6105` | identical |
| `node_modules/@opentelemetry/api/build/esm/internal/global-utils.js` | `05f101daf300d3273bc67b8956ad13dd7fa949a4101e17f487d9f0c81d5f5f91` | identical |
| `node_modules/@opentelemetry/api/build/esm/diag/ComponentLogger.js` | `204246fa354e3fdf0943b91eb7af08d0afb0fa4f14e01ce21b8b270c46afcbb4` | identical |
| `node_modules/@opentelemetry/api/build/esm/diag/types.js` | `b0fa07b774602b020c46d2cefad9883fbcda6586e6b4a625e6fd85e61694f85a` | identical |
| `node_modules/@opentelemetry/api/build/esm/diag/internal/logLevelLogger.js` | `d6fbfb24cd7c2f3b7586188a35b1238fac74ee8b12483f201e1876e1a6af77b2` | identical |
| `node_modules/@opentelemetry/api/build/esm/api/diag.js` | `4ef7e828ab781beeddc2a1105ce24602ea8928cb7cd4c190ae2ebfa44de10edb` | identical |
| `node_modules/@opentelemetry/api/build/esm/context/context.js` | `5f9bfac959cdc05f99268ec18b69908e2e53fe8b91242b7bda55890b82f3f154` | identical |
| `node_modules/@opentelemetry/api/build/esm/context/NoopContextManager.js` | `e56511984637e699cd953e1fece4c5b068465d29e18dac6952b5add1fa2938a8` | identical |
| `node_modules/@opentelemetry/api/build/esm/api/context.js` | `9ee263a9341ba9fe56a7a5eef20ea84a3dfa735ca5932bdf5167ce8c3211d5d7` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/trace_flags.js` | `16f1dac75d404f90d5b8ae7636c50bdf4adc52ee251b11211197f1d275605ca5` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/invalid-span-constants.js` | `087fdeb366e4d0aab0494883604d845e72741958c8502bffb949edd1ef6d417f` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/NonRecordingSpan.js` | `07b4807b331a7987eeac3da0e793f42219402b8167c7b3fe2546da5d19434347` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/context-utils.js` | `043336e921d7bef27a00f3522729a96f2d58a67d7c5cbdc9a84bbd5db49c4b9c` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/spancontext-utils.js` | `cb55af41c044e226e0a3fbe2098946e29315c9773f7b55c136abce0445667c62` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/NoopTracer.js` | `acfcee66c376e19265b490de8b83d858f577d7cde6b6ea4806cb7fcea9f03750` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/ProxyTracer.js` | `0fc47b17289d37ef1db28e096ba2462a1dedcbe5273312770363fb625fe7cd5e` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/NoopTracerProvider.js` | `4cda8cb44ae55f9bf92f7b48b57ab5968ff9511016ce06c0788546d4478807ba` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/ProxyTracerProvider.js` | `e0a6fdee077b66f17acda3d81ce689f9843d5ba7febcc240ed3a1bd6a5ddbb6e` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace/status.js` | `c371b220c3eea0025d36ae781612c25b80bed537d1931ddc5588479b7e260bd3` | identical |
| `node_modules/@opentelemetry/api/build/esm/context-api.js` | `cded91b718f148a6f465649512b03bf736a8b366452277bc2995a95cec774f98` | identical |
| `node_modules/@opentelemetry/api/build/esm/api/trace.js` | `24ba0c66d6e1547253a703d0f0b49eaa07df10f876de08b30e5347b9ac09cc97` | identical |
| `node_modules/@opentelemetry/api/build/esm/trace-api.js` | `5a13fbf3bec87e70143129a2373b5ff6503f7984a5aed0713a55bec4c56b20e7` | identical |
| `node_modules/@opentelemetry/core/build/esm/trace/suppress-tracing.js` | `d4ef23952e96ff63fb482adb92c148f50796d0bbfec7d3e623af6b57aebc8210` | identical |
| `node_modules/@opentelemetry/core/build/esm/internal/validators.js` | `93fb11b408c2b61827d827d093a2451c73b2b4ab9ba9f8cd7287dd50ec115fde` | identical |
| `node_modules/@opentelemetry/core/build/esm/trace/TraceState.js` | `04094b37b95a2d4c83b5c6215748bdc4a85b1301dc8e847e73394f599ee7e9a8` | identical |
| `node_modules/@opentelemetry/core/build/esm/trace/W3CTraceContextPropagator.js` | `7193bb2ca489baba5b1cb8893a2116197e140ee9dc78ae9ad7eb2277d8a3f191` | identical |
| `bo_otel.mjs` | `5a9c49a5efec73c50a276284da49f244b315328aeb73966ec3c96ddc96da2200` | identical |

## Preservation and current services

- Watched current-source comparison: **51 files, no hash changes** versus the repaired-batch sealed source. Current graph has **647 nodes / 666 field definitions**.
- Raw recording comparison: **39 files, no hash changes** versus the failed repaired-batch seal. The second record `1a56737f20d34900bbecd418eb18836b` remains interrupted; no recording was added, resumed, cleared or rewritten.
- Installed context-closure provider comparison: **2781 files, no hash changes** versus its existing full-file baseline. No new provider has been installed.
- The live database was only read for hashing, not opened through SQLite or written. SHA-256 at the read: `7cf9d6c275719d67d237375be1a17991aa248da99505baf35d284bd755411203`; it equals the failed-batch frozen image: **yes**.
- Preferences were only read; revision at the read was **538**. The main-session UI is active, so that point-in-time revision may advance. This audit did not restore, backfill or modify it.
- Existing app listener remains **13280 / 8925**. Existing viewer listener remains **47540 / 8926**, launcher **54968**; its current command line still invokes `context-closure-skills/vibelens/scripts/bo.py serve`. Services were not stopped or restarted.
- Current endpoints remain [app](http://127.0.0.1:8925/) and [graph](http://127.0.0.1:8926/graph) for the main session's independent checks. No business interaction or new recording was performed here.

The six configured test arrays were read and preserved, not executed:

`["node","--test","tests/business.test.mjs"]`

`["node","tests/http-boundary.mjs","after"]`

`["{python}","-B","tooling/project_checks.py"]`

`["node","--test","tests/concurrency.test.mjs"]`

`["node","--test","tests/queue-start.test.mjs"]`

`["{python}","-B","tooling/frontend_session_checks.py"]`

The existing full failed-batch handoff remains `review/runtime/announcement-module-bootstrap-repaired-20261122/HANDOFF.md` (`C:/Users/Lvi_P/Documents/Work/CF/平台软著/SoftwareStatusObserverSkill/.validation/p7-trials/node-retest-app/review/runtime/announcement-module-bootstrap-repaired-20261122/HANDOFF.md`). The pending collection-channel diagnosis remains in that same directory's FLOW_DIAGNOSIS.md. Both retain the distinction between successful business/targeted checks, post-verify success and incomplete recording acceptance. This checklist adds only the documentation/provider-selection findings for the upcoming consolidated delivery; it does not authorize or begin that delivery or another acceptance round.

