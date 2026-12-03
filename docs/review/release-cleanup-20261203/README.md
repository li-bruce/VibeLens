# Code organization and release review

Request: organize the complete Skill project, clarify module ownership and
readability, commit the feature branch, merge main and publish a new version.

## Source review

- [Backend](backend.md): query parsing/redaction, driver subscriptions and event
  collection are separate; native execution remains owned by the application.
- [Frontend](frontend.md): reusable edge painting, visibility and GPU playback
  are separate from scene controllers. Graph identities and manual geometry
  remain stable.
- [Skill and documentation](skill-docs.md): required implementation and acceptance
  instructions remain intact in smaller reading paths.
- [Independent review](independent-review.md): a second source review and targeted
  checks of the cleanup, with explicit scope limits.

The bilingual source guides now identify the canonical owners, installed copies,
public facades, and the entrypoint to inspect for each development task.

## Release failures found during this pass

| Finding | Cause | Resolution |
| --- | --- | --- |
| The preceding commit's clean-export job failed. | Frozen delivery/archive acceptance was behind managed source changes. | Review changed inputs, rerun the existing gates, then freeze the accepted candidate. Old receipts remain historical evidence. |
| An archived demo browser check waited forever. | It opened the new forest story while waiting for a legacy story element. | Select the explicit legacy fixture; keep its complete inventory/source/replay checks, and add the current forest browser suite to CI. |
| Browser geometry/color checks could not see cross-layer paths. | Their setup assumed paths were visible by default. | Enable persistent paths for those assertions; retain independent default-hidden and activity-reveal checks. |
| Replay edge metadata disappeared after controls were rebuilt. | Transfer payloads were written before the rebuild. | Pass current transfers into the shared semantic renderer; retain failing and passing regression receipts. |
| Historical assessment links failed a clean checkout. | Absolute local project paths had been used as Markdown links. | Preserve the original bytes and cite unavailable local paths as literals. The link checker is unchanged. |
| Complete verification reached the final archive check and rejected six managed files. | Archive acceptance did not run the architecture guard that its independent validation already required. | Add the unchanged strict command to acceptance, explicitly review and seal canonical changes, and preserve a separate accepted follow-up. A regression now rejects actual managed-source tampering. |
| The legacy overview stalled after rebuilding the current viewer. | The demo expanded 197 nodes before filtering its small overview. | Apply its business/state type scope before layout, then select the exact 12 overview identities. Both languages reach capture readiness in about four seconds locally. |

Prior CI logs and local demo failure/retest receipts are retained in
[release-checks](release-checks/). Final acceptance and publication status are in
[the version review](../release-v0.16.0/README.md).

## Dependency boundary

The pinned Harness compatibility test passes against the packaged Skill. During
installation, npm reported one Zod advisory propagated through 13 entries in
the pinned Harness test/host dependency tree. The exact advisory and dependency
chains are retained in
[the audit receipt](release-checks/harness-dependency-audit.json).
This cleanup does not change the supported Harness host version or bundle those
host dependencies into VibeLens. Host-version upgrades need their own
compatibility validation; the report is not a claim of a vulnerability-free
dependency inventory.

## Scope

This is a source organization and release pass with executable regression and
browser checks. It reuses the accepted recordings and applications. No new
dialogue trial was started, and no application requirements were rewritten to
make a check pass. Large orchestration modules are documented as such; they
have not all been rewritten simply to reduce line counts.
