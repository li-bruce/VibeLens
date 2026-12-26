"""Run the release checks, including real effects and the observer-free package."""

import json
import argparse
from pathlib import Path
import subprocess
import sys
import tempfile
import uuid
import zipfile
from demo import EXAMPLE, ROOT, prepare
from setup_adapters import configure
from setup_viewer import setup


def run(cwd, *args):
    """Stop at the first failed check and preserve its actual exit status."""
    subprocess.run([sys.executable, "-B", "-X", "utf8", *map(str, args)], cwd=cwd, check=True)


def main():
    """Check source bindings, live integration and observer-free exports in order."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--database",
        action="store_true",
        help="Include optional database-adapter checks",
    )
    args = parser.parse_args()
    setup()
    configure()
    (ROOT / ".validation").mkdir(exist_ok=True)
    run(ROOT, "tools/check_behavior_plan.py")
    run(ROOT, "tests/test_behavior_plan.py")
    run(ROOT, "tests/test_behavior_baseline.py")
    run(ROOT, "tests/test_behavior_contract.py")
    run(ROOT, "tests/test_behavior_domains.py")
    run(ROOT, "tests/test_behavior_boundaries.py")
    run(ROOT, "tests/test_native_behavior_bindings.py")
    run(ROOT, "tests/test_native_behavior_values.py")
    run(ROOT, "tests/test_native_behavior_runtime.py")
    run(ROOT, "tests/test_native_behavior_interactions.py")
    run(ROOT, "tests/test_native_behavior_node.py")
    run(ROOT, "tests/test_native_behavior_handoff.py")
    run(ROOT, "tests/test_native_behavior_integration.py")
    run(ROOT, "tests/test_behavior_evidence.py")
    run(ROOT, "tests/test_behavior_iteration.py")
    run(ROOT, "tests/test_review_shapes.py")
    run(ROOT, "tests/test_behavior_coverage.py")
    run(ROOT, "tests/test_behavior_workflow.py")
    run(ROOT, "tests/test_behavior_presentation.py")
    run(ROOT, "tests/test_analysis_trace.py")
    subprocess.run(["node", "tools/test_behavior_details.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tests/test_analysis_admission.py")
    run(ROOT, "tests/test_analysis_collections.py")
    run(ROOT, "tests/test_tla_export.py")
    run(ROOT, "tests/test_tlc_runtime.py")
    run(ROOT, "tests/test_construction_contract.py")
    run(ROOT, "tests/test_guided_construction.py")
    run(ROOT, "tests/test_project_artifact_migration.py")
    run(ROOT, "tools/check_package.py")
    run(ROOT, "tests/test_document_links.py")
    run(ROOT, "tests/test_conversation_controls.py")
    run(ROOT, "tests/test_distribution.py")
    run(ROOT, "tests/test_viewer_dependencies.py")
    run(ROOT, "tests/test_integration_boundary.py")
    run(ROOT, "tests/test_project_lifecycle.py")
    run(ROOT, "tests/test_capture_bridge.py")
    run(ROOT, "tests/test_recording_evidence.py")
    run(ROOT, "tests/test_concept_routes.py")
    run(ROOT, "tests/test_node_explanations.py")
    run(ROOT, "tests/test_semantic_names.py")
    subprocess.run(["node", "tools/test_viewer_readability.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_node_meaning.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_concept_flow_layout.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_transfer_glyph.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_edge_colors.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_relation_strokes.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_conversation_controls.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_control_projection.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_detail_panel.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_semantic_focus.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tests/test_database_guidance.py")
    run(ROOT, "tests/test_database_module_boundaries.py")
    run(ROOT, "tests/test_example_architecture_gate.py")
    run(ROOT, "tests/test_code_graph.py")
    run(ROOT, "tests/test_layer_source_identity.py")
    run(ROOT, "tests/test_source_documentation.py")
    run(ROOT, "tests/test_api_snapshot.py")
    run(ROOT, "tests/test_api_observation_projection.py")
    subprocess.run(["node", "tools/test_source_documentation.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_api_observation.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tests/test_projection_read_cache.py")
    run(ROOT, "tests/test_viewer_transport.py")
    run(ROOT, "tests/test_engineering_structure.py")
    run(ROOT, "tests/test_state_projection.py")
    run(ROOT, "tests/test_snapshot_identity.py")
    run(ROOT, "tests/test_snapshot_reads.py")
    run(ROOT, "tests/test_snapshot_evidence.py")
    run(ROOT, "tests/test_model_networks.py")
    subprocess.run(["node", "tools/test_model_networks.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tests/test_snapshot_scope.py")
    subprocess.run(["node", "tools/test_runtime_instances.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tests/test_lifecycle_definitions.py")
    run(ROOT, "tests/test_source_files.py")
    run(ROOT, "tests/test_source_inventory_walk.py")
    run(ROOT, "tests/test_project_identity.py")
    run(ROOT, "tests/test_capture_settlement.py")
    run(ROOT, "tests/test_observation_display_work.py")
    run(ROOT, "tests/test_capture_context.py")
    run(ROOT, "tests/test_recording_context_window.py")
    run(ROOT, "tests/test_event_batch.py")
    run(ROOT, "tests/test_remote_event_batch.py")
    run(ROOT, "tests/test_http_close.py")
    run(ROOT, "tests/test_protocol_reuse.py")
    run(ROOT, "tests/test_canonical_digest.py")
    run(ROOT, "tests/test_event_schema_engine.py")
    run(ROOT, "tests/test_history_batch.py")
    run(ROOT, "tests/test_probe_health.py")
    run(ROOT, "tests/test_probe_receipts.py")
    run(ROOT, "tests/test_observation_continuity.py")
    run(ROOT, "tests/test_telemetry.py")
    run(ROOT, "tests/test_context_mapping.py")
    subprocess.run(["node", "tools/test_telemetry_node.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_http_boundary_node.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_telemetry_view.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_capture_scope.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_lifecycle_definitions.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_code_view.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_engineering_view.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_layered_view.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_concern_projection.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_implementation_planes.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_confirmation_story.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_concept_view.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_state_model_groups.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_expansion_relations.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_concept_observation.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_containment_bounds.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_view_selection.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_spatial_interaction_bounds.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_viewer_semantics.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_spatial_workspace.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_spatial_planes.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_shared_layout.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_set_layout.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_band_layout.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_cross_layer_layout.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_proximity_layout.mjs"], cwd=ROOT, check=True)
    # Layout, rendering and replay retain separate behavior contracts.
    subprocess.run(["node", "tools/test_layout_evidence.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_label_placement.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_label_fixtures.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_routing_channels.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_routing_labels.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_region_style.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_region_emphasis.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_spatial_playback.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_planar_edge_paint.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_replay_owners.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_ruler_controls.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_layer_order.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_graph_usability.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_recording_timeline.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_graph_names.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_trace_lifecycles.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_context_snapshot.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_trace_context.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_trace_executions.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_trace_delivery_clocks.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_edge_centres.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_caption_layout.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tools/test_trace_lifecycle.py")
    run(ROOT, "tests/test_recording_atomicity.py")
    if args.database:
        run(ROOT, "tools/verify_databases.py")
        run(
            ROOT,
            "tools/test_layered_project.py",
            "--out",
            ".validation/layered-project-" + uuid.uuid4().hex[:8],
        )
    run(ROOT, "tests/test_ast_fingerprint.py")
    run(ROOT, "tests/test_requirements_dialogue.py")
    run(ROOT, "tests/test_concept_models.py")
    run(ROOT, "tests/test_effect_attempts.py")
    run(ROOT, "tests/test_concept_workflow.py")
    run(ROOT, "tests/test_concept_projection.py")
    run(ROOT, "tests/test_effect_projection.py")
    run(ROOT, "tests/test_design_preview.py")
    run(ROOT, "tests/test_design_polling.py")
    run(ROOT, "tests/test_concept_capture.py")
    run(ROOT, "tests/test_concept_browser_fixture.py")
    run(ROOT, "tests/test_iteration_dialogue.py")
    run(ROOT, "tests/test_relation_insertion.py")
    run(ROOT, "tests/test_relation_integration.py")
    run(ROOT, "tests/test_clarification_gate.py")
    run(ROOT, "tests/test_whitebox.py")
    run(ROOT, "tests/test_policy_network.py")
    subprocess.run(["node", "tools/test_policy_view.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tests/test_focus_bundle.py")
    run(ROOT, "tools/test_stategraph_module.py")
    run(ROOT, "tools/test_recording.py")
    run(ROOT, "tests/test_recording_retention.py")
    run(ROOT, "tools/test_refactor.py")
    run(ROOT, "tools/test_implementation_coverage.py")
    run(ROOT, "tests/test_technical_feature_coverage.py")
    run(ROOT, "tools/test_observer_noise.py")
    subprocess.run(["node", "tools/test_source_pipe.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tools/test_multilanguage.py")
    run(ROOT, "tools/verify_multilanguage.py")
    run(ROOT, "tools/test_demo_launcher.py")
    run(ROOT, "tools/test_assessment_fixes.py")
    run(ROOT, "tools/test_web_continuity.py")
    run(ROOT, "tests/test_interface_language.py")
    run(ROOT, "tools/test_workflow_migration.py")
    run(ROOT, "tests/test_upgrade_atomicity.py")
    run(ROOT, "tools/test_archive_service_migration.py")
    run(ROOT, "examples/python-modes/test_modes.py")
    subprocess.run(["node", "tools/test_i18n.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_conversation_focus.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_refactor_view.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_view_coverage.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_view_continuity.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_recorded_views.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_web_colors.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_routing_controls.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_spatial_objects.mjs"], cwd=ROOT, check=True)
    # Prepared demo exports are generated files, absent in a fresh checkout.
    # Build them before the product assertions; no browser or vendor download is needed here.
    subprocess.run(["node", "tools/build_demo_scenes.mjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "tools/test_product_demo.mjs"], cwd=ROOT, check=True)
    run(ROOT, "tests/test_trial_dialogue_export.py")
    run(ROOT, "tests/test_trial_dialogue_links.py")
    run(ROOT, "tools/test_file_example.py")
    prepare()  # Refuse stale source/review before any re-verification.
    run(EXAMPLE, "tooling/dev.py", "verify")
    run(EXAMPLE, "tooling/dev.py", "accept")
    run(EXAMPLE, "tooling/dev.py", "check")
    package = "dist/core-" + uuid.uuid4().hex[:8] + ".zip"
    run(EXAMPLE, "tooling/dev.py", "core", "--out", package)
    with tempfile.TemporaryDirectory(dir=ROOT / ".validation") as folder:
        with zipfile.ZipFile(EXAMPLE / package) as archive:
            assert not any(
                n.startswith(("observer_generated/", "integrations/")) for n in archive.namelist()
            )
            archive.extractall(folder)
        result = subprocess.run(
            [sys.executable, "-B", "-X", "utf8", "main.py"],
            cwd=folder,
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        assert json.loads(result.stdout) == {
            "state": "completed",
            "effects": 1,
        }, result.stdout
    run(ROOT, "tests/test_installation.py")
    run(ROOT, "tests/test_runtime_http.py")
    run(ROOT, "tools/archive_demo.py", "--verify")
    archive_example = ROOT / "examples/team-archive"
    archive_package = "dist/core-" + uuid.uuid4().hex[:8] + ".zip"
    run(
        archive_example,
        "observer_runtime/architecture_guard.py",
        "package",
        "--root",
        ".",
        "--out",
        archive_package,
    )
    with tempfile.TemporaryDirectory(dir=ROOT / ".validation") as folder:
        with zipfile.ZipFile(archive_example / archive_package) as archive:
            assert not any(
                n.startswith(("observer_runtime/", "integrations/")) for n in archive.namelist()
            )
            archive.extractall(folder)
        # This recorded independent smoke test imports only the extracted business core.
        subprocess.run(
            [
                sys.executable,
                "-I",
                "-B",
                "-X",
                "utf8",
                str(archive_example / "review/round-04/core_export_smoke.py"),
                folder,
            ],
            cwd=folder,
            check=True,
        )
    print(
        "PASS: clarification, code/graph sync, business scenarios, graph history, HTTP runtime, installation, core package and independent archive example."
    )


if __name__ == "__main__":
    main()
