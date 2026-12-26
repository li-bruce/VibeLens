# Project export and provider upgrades

Branch: `feat/project-export-upgrade`.

The user selected **explain the release, then ask before upgrading**. A project may
keep its current provider. Artifact migration needs a separate, explicit decision.

## Implementation order

- [x] Build a reviewed, hash-bound clean-export recipe. Copy into a new directory,
   remove observation wiring, retain native execution and run business checks.
- [x] Check official releases on explicit Skill startup. Persist project selection;
   download and verify a candidate without replacing the active provider.
- [x] Plan managed adapter changes and existing artifact migrations. Apply only a
   confirmed plan, preserve the old acceptance baseline, and journal rollback.
- [x] Add scoped management commands, concise Skill guidance and usage examples.
- [x] Test Python and JavaScript exports, stale plans, residual instrumentation,
   download integrity, keep-version behavior and migration/upgrade failures.
   Preserve failures, fixes and final regression results before committing.

Implementation and targeted regressions are complete. The [review record](../../review/project-lifecycle-20261207/README.md)
indexes failures, repairs, live release checks and the two example acceptances.
The [v0.17.0 release notes](../../releases/v0.17.0.md) cover integration with the viewer and the distributed Skill.

## Boundaries

- Export modifies a new copy, never the original project. Observation removal
  does not remove business state declarations, guards or native execution.
- Existing project tests remain independent of observation. A failed export is
  retained for diagnosis and is not reported as a runnable delivery.
- Upgrades select a version per project. Other chats and shared installations
  are untouched. A provider update does not automatically accept project changes.
- Viewer controls retain their existing permissions. Lifecycle commands have a
  separate entry point and require the actual prefixed request.
