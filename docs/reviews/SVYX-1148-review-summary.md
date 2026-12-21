# SVYX-1148 Review Summary: Add check selection on TreeView component

**Risk: MODERATE.** The four branch ports are separate implementations. The 2026.6 port (probably also 2024.3 and 2025.3) appears to lose checked nodes on `refresh()`, while master keeps them. The AngularJS client was never run in a browser.

**Scope reviewed:** `servoy-extra-components`, all by Gabi Boros, subject `SVYX-1148 Add check selection on TreeView component [ai]`: `5750b6d` (2024.3), `30d3196` (2025.3), `a55a6cc` (2026.6), `a77cd44` (master, adds `treeview.spec.ts`).

**Release-target check: INDETERMINATE.** Fix Version `2024.3.13 LTS` is a core Jira version. This is an extension package, and the only Jira comment (Gabor Boros, 11/06/2026) names commit `5750b6d` on 2024.3 without an extension version. The 2024.3 and 2025.3 branches have no `META-INF/MANIFEST.MF` at the newer path, so `Bundle-Version` could not be read. The fix is on origin/2024.3 (`v2024.3.3`), 2025.3 (`v2025.3.2`), 2026.6 (`v2026.6.1`) and master (`v2026.9.1`).

## Manual test plan

**Verifying the fix**
1. Enable `showCheckboxes` on a TreeView with 3 levels. Check a leaf: the parent shows partial and `onNodeChecked(id, true, event)` fires.
2. Check a parent with `checkboxAutoselectsChildren=true`: all descendants are checked. Uncheck one child: the parent becomes partial.
3. Set `checkboxAutoselectsChildren=false`: checks are independent.
4. Click a checkbox: `onNodeClicked`, `onNodeDoubleClicked` and the selected node must not change.
5. Call `getCheckedNodes()`, `setCheckedNodes([ids], true/false)` with numeric and string ids and an unknown id, and `clearCheckedNodes()`. The API calls must not fire `onNodeChecked`.
6. Change `showCheckboxes` at runtime: checks are cleared.
7. Repeat steps 1 to 6 in the legacy AngularJS client.

**Regression checks**
1. With `showCheckboxes=false` (default), no checkbox renders, and click, double-click and select behave as before, in both clients.
2. Check some nodes, call `refresh()`, then `getCheckedNodes()`, on every branch you will ship.
3. Call `addOrUpdateRowData` for an existing checked node: the check is kept.
4. Load a data set of 10k or more rows with checkboxes off and compare timing with the parent commit.
5. Select a node, call `setDataSet`, click the same node. Note whether `onNodeSelected` fires.
6. Apply a filter, then call `getCheckedNodes()`. Rows hidden by the filter should still be returned.

Automated: `cd components; npx ng test @servoy/servoyextracomponents --no-watch --include "projects/servoyextracomponents/src/treeview/treeview.spec.ts"` (master only), then `npm run build` and `npx ng lint`.

## Possible improvements / follow-ups
- Decide whether checks must survive `refresh()` on every branch (master keeps them, 2026.6 appears to drop them).
- On master, `applyCheckedKeys` runs without a `showCheckboxes` guard, so large flat trees pay the cost even with checkboxes off (calculated, not measured).
- On the release branches, `checkboxAutoselectsChildren` has no `v ?? default` transform, so an `undefined` from the server turns autoselect off (known AGENTS.md gotcha).
- `updateTreeGridData` now resets `lastSelectedNode`, so `onNodeSelected` may fire again for the already selected node after a data rebuild.
- AngularJS `getSelectedNode()` was not adapted to checkbox mode (only `getSeletedNode` was); verify in a browser.
- On 2024.3, `getCheckedNodes()` reads `getProcessedData()`, so rows hidden by a filter may be missing.
- AGENTS.md names `@ali-hm/angular-tree-component` as the tree library, but treeview imports `@servoy/angular-tree-grid`. AGENTS.md may be out of date for treeview.
