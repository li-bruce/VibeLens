# VibeLens v0.16.0 code organization and release

Base branch: `feat/setcola-group-layout`, `fcf4b4f9`.
Main before this work: `106fddb3`; published package version: `0.15.0`.

## Ordered work

1. Audit all maintained source families, public entrypoints, native/observer
   boundaries, generated copies, documentation and release commands.
2. Extract mixed frontend paint/playback responsibilities and backend query/
   driver-listener responsibilities. Preserve public imports and protocols.
3. Clarify Skill reading paths and the source ownership map. Repair historical
   local-only link markup without rewriting the recorded findings.
4. Add the recent viewer regressions to the normal verification path. Update
   versioned installation instructions and build all release packages.
5. Synchronize managed runtime/viewer copies and check source, package,
   integration, observation, layout and actual browser behavior. Retain failures
   and repairs; no new dialogue trial is needed for this organization pass.
6. Commit the reviewed changes on the feature branch, merge main, publish
   `v0.16.0`, and verify GitHub release assets and Pages deployment.

## Invariants

- The user's application owns business execution and native state transitions.
- The independent observer owns capture, graph maintenance and inspection.
- IDs, JSON protocols, confirmed meaning, source bindings, graph geometry and
  personal layouts retain their existing contracts.
- Existing strict checks remain in force. Refactoring must not turn missing
  evidence into a successful result.
- Canonical source is edited once. Shipped examples are synchronized from it;
  frozen review artifacts and vendor distributions are not source-cleanup targets.

## Evidence

Component audits and concrete changes are recorded in `frontend.md`,
`backend.md`, and `skill-docs.md`. Final command results and release status are
recorded in the release review after the corresponding actions complete.

## Completed local work

Steps 1–5 are complete. Query parsing/listeners and paint/visibility/playback
have independent owners; required Skill instructions remain intact. Source,
database, browser, package and independent business-core checks passed.

Two complete local verification attempts exposed stale managed-file acceptance
and a missing archive architecture command. Both failures remain recorded.
The repaired archive's full verification, acceptance, independent validation and
observer-free core export passed. The remaining publication gate is the fresh
GitHub full matrix, followed by main merge, tag and asset/deployment checks.

The fresh GitHub gate subsequently passed all ten jobs at `f0ce173f`, including
the repaired interaction tests. See [the final receipt](../release-v0.16.0/ci-final.json).
The release proceeds from that tested implementation; only the acceptance receipt
is added before the main merge and annotated `v0.16.0` tag.
