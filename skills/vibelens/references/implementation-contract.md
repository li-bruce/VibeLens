# Implementation contract

Read before the first implementation batch and when an affected integration changes. This is the implementation detail for step 2 of [VibeLens](../SKILL.md). Apply the shared requirements in both drive and observe modes; read the linked telemetry, database, policy and behavior contracts when those features are in scope.

## Native and observer ownership

Read [multilanguage architecture and protocols](multilanguage.md). Python provides shared graph validation, source aggregation, recording, querying, export, and the complete viewer. The application keeps native execution and authoritative state; both sides exchange versioned JSON.

Follow [integration ownership](integration-boundary.md): new projects use the external installed observer plus managed native adapters. Keep project declarations and probe wiring editable; preserve installed framework code. Use its protocol/control interfaces across hosts, including acknowledged remote capture. Restore the framework integrity result during each coding batch; repair framework gaps in the framework repository.

## Technical capture and evidence

For standard tracing, follow [telemetry integration](telemetry.md). OpenTelemetry may replace task-context propagation and selected technical instrumentation behind existing probes. Preserve business/state declarations, drive/observe guidance, native execution and the independent observer. Keep HTTP request boundaries in the API layer; business nodes name user actions. Persist registrations and selected business/object references, then verify their actual runtime witnesses during every coding batch.

Observe HTTP boundaries before rejecting middleware and parsers. Test actual early
responses as well as handler results; a request rejected before business execution
must retain its API response evidence without inventing a business invocation.

When browser recordings supply acceptance evidence, use the canonical evidence
export and rerun the complete gate after capture. Preserve native snapshots,
per-producer tracing and current declaration identities as described in
[recording evidence](multilanguage.md#recording-evidence-for-the-coding-gate).

## Definitions and implementation bindings

Store the mode decision and complete model in `bo_stategraph/project.json`. Use `bo-project/v2` with pinned discovery and behavior artifacts for this modeling workflow; existing `bo-project/v1` projects retain their original checks until explicitly migrated. `model.machines` registers independent state declarations by stable model ID; drive mode binds each to its selected native executor. Snapshot v2 carries `state_model_id` alongside the actual instance identity. Legacy `model.machine` remains supported. Bind functions through stable source references; do not embed executable function code in JSON. Existing Python projects may retain a v3 graph and a shared `bo_stategraph/machine.json` consumed by their real executor and graph generator. Never edit generated copies independently.

Carry confirmed rule identities into `model.policy`, bind native predicate functions and parameters, and register independent operation cases. `bo_policy.py sync` generates their nodes, shared dependencies and business/source links in the same graph. Drive may use the native evaluator; observe captures the application's actual evaluation. Record each check separately and retain skipped, unknown and error evidence. See the rule reference for the JSON and probe interfaces.

Bind the confirmed definitions through `model.concepts`; compare the full state/rule semantics, object identity, typed links and expectation cases. Check rule applicability against native business targets. For every declared transition effect, bind the actual operation and its completion witness through `transition_effects`, including transaction identity when applicable. See [concept models](concept-models.md) for the contract. Adding source or changing labels does not authorize a different guard, transition or rule. Run `bo_concepts.py check --root PROJECT --model bo_stategraph/project.json --acceptance acceptance.json` with the existing declaration, source and runtime gates. Preserve confirmation history and reject pending or unsupported bindings.

## Execution capabilities and model inventory

Existing complete Python examples retain hierarchy validation, concurrent activities, waiting, resources, joins, and recovery. Native JS/Python `bo.fsm/1` executors support a strict flat subset. Complete instance queries must expose active activities and resources; advanced analysis can remain collapsed. See [independent module](independent-python.md), [model contract](behavior-model.md), and [integrated execution](integrated-execution.md).

During each iteration, restore the complete model/network inventory and the affected crosslinks. Check every registered model and require per-model independent mapping witnesses; a new model must not replace an existing registration.

For a pinned behavior contract, follow [native behavior bindings](native-behavior.md). Bind every variable, action parameter, completion/exit and cross-model boundary to documented source and independent native reads. Preserve model, instance, invocation, attempt and build identity; the existing inspection and verification gates check these alongside native semantics and business cases.

## Independent expectations and source documentation

Before implementation, define independent expectations for confirmed rules: success, rejection, boundaries, and applicable cancellation, recovery, or concurrency cases. Establish the [implementation inventory](implementation-coverage.md), [mapping contract](mapping-contract.md), and [whitebox expectations](validation-rules.md). Link each scenario to actual functions, parameters, reads, effects, and graph fields. Never copy graph values as independent expected results or weaken earlier checks to obtain a pass.

For data access, configure `bo_stategraph/databases.json`, a native ORM/ODM or explicit data model, its JSON exporter, and `BODataRuntime` wiring in an isolated `bo_` module. Map actual reads, writes, commits/rollbacks, and selected data transformations to source and required cases. Distinguish application model rules, database-enforced structure, and observed samples. The observer reads metadata; the application's migration workflow changes the database.

Write concise source docstrings/JSDoc for authored mapped API handlers, functions and important parameters as implementation begins. Extract explanations from verified source bindings and distinguish concrete routes from collection wrappers. Read [source documentation](source-documentation.md) for the format and strict check; the coding agent maintains these with the code.
