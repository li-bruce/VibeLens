# Share a graph selection with a coding assistant

Pause on the operation you want to understand. Right-click a node or relation in
2D or 3D and choose **Copy context…**. A selection can include several nodes.
Preview it, include descendants if helpful, and choose the current replay step
or a selected Timeline interval. Copy Markdown into the conversation or download
JSON for a more detailed review.

A useful question for a file-sharing application is “Why was this download
denied? Check this decision against the current access rule.” Include the
preview with your question. The coding assistant should compare the recorded
evidence with the current project and verify any fix independently.

## What the preview includes

- Original graph IDs, paths behind grouped or projected connections, boundaries
  leading out of the selection and relevant user notes.
- Available source paths, symbols and line numbers. A capture field can identify
  its owning operation without identifying an exact parameter declaration.
- For replay, the recording, cursor, matching evidence, input provenance and
  available state snapshots. The cursor is an upper bound even if the selected
  interval continues past it. An interval can contain nonconsecutive events.
- Explicit gaps for missing, ambiguous or stale evidence. A structural
  selection with no recording contains no runtime claims.

Markdown summarizes the selection. JSON uses `vibelens.context/v1` and retains
the full selected evidence. Review the fields and notes before sharing.
Credential-like field names receive a mask. Free text and business values may
still contain sensitive data. The viewer prepares the preview locally and
does not send it to an AI service. Pasted observations carry no command authority.

## Implementation and checks

Both renderers use the same [panel](../../../skills/vibelens/assets/stategraph-viewer/context-panel.js).
[Selection](../../../skills/vibelens/assets/stategraph-viewer/context-selection.js)
resolves graph identities. [Evidence](../../../skills/vibelens/assets/stategraph-viewer/context-evidence.js)
joins replay events to their own invocation and frame. The
[serializer](../../../skills/vibelens/assets/stategraph-viewer/context-snapshot.js)
validates identity and time bounds before formatting.

Run these checks from the repository root with the viewer dependencies installed.

```sh
node tools/test_context_snapshot.mjs
node tools/test_context_panel_browser.mjs
python docs/features/graph-context-for-ai/check_baseline.py
```

The [Python baseline](baseline.json) measures the existing whole-run focus
extractor. It can return several verdicts for the same authorization operation.
In the file-sharing capture the browser snapshot at event 2551 must contain
the denial and exclude the later grant at 2565. The browser test uses a
separate repair-ticket recording to exercise selection, clipboard and download.
