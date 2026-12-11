# Review Summary - SVY-21635: Sidenav keeps only one group open (accordion), no option to allow several

**Risk: LOW** - the new `allowMultipleExpanded` flag (default false) leaves the flag-off code path and data shape unchanged, and only Low findings remain. This rating assumes NG1 is no longer supported on master (stated by the reviewer, not verifiable from the repo: `sidenav.spec` still declares `sidenav.js` and `AGENTS.md` still says the legacy files are in use). If NG1 is still shipped, the rating is MODERATE (see Follow-ups).

Reviewed: `servoy-extra-components`, commit `aff2812` (master, already on origin/master). Reviewer's own check of the sidenav Vitest spec: 110 tests passed at the current checkout (includes later commits).

## Manual test plan

**Verifying the fix** (NG client)
1. Flag off (default): on a form with groups Sales (open), Catalog, People, Reference, click Catalog. Expected: Sales collapses, Catalog opens, as before.
2. Set `allowMultipleExpanded = true`. Click Catalog, then People. Expected: Sales, Catalog and People are all open.
3. Click the caret of Catalog. Expected: only Catalog closes.
4. Open a sub-group in Catalog and one in People, then collapse Catalog. Expected: People's sub-group stays open.
5. In `onLoad`, call `setMenuItemExpanded(id, true)` for four sibling groups. Expected: all four open with the flag on, only the last open with the flag off.
6. Call `isMenuItemExpanded` on each group. Expected: true for the open ones.

**Regression checks**
1. Flag off: select a leaf under a group. Expected: ancestors expand, `expandedIndex` keeps the old shape `{"1":"catalog"}`.
2. Heading items stay expanded with the flag on and off.
3. Set the selected item from script after load, flag on (SVY-21634/21654 scenario). Expected: groups stay open, no loop, no expression-changed error.
4. Flip the flag from on to off at runtime with two groups open, then click an open group. Note the result.

Automated, from `components/`: `npx ng test @servoy/servoyextracomponents --no-watch --include "projects/servoyextracomponents/src/sidenav/sidenav.spec.ts"`, `npx ng lint`, `npm run build`.

## Possible improvements / follow-ups

- Legacy AngularJS `sidenav.js`/`sidenav.html` ignore the flag and compare `levels[level] == nodeId`, so list-shaped `expandedIndex` values render collapsed there. Only relevant if NG1 is still shipped; otherwise state "NG client only" in the property doc and update the stale `AGENTS.md` note.
- `sidenav_server.js` mixes loose `==` (`isExpandedAt`, `addToLevel`, `removeFromLevel` scalar paths) with strict `indexOf`/`!==`/`===` on the array paths. A number-vs-string id could add but fail to remove or prune. Pick one rule.
- With the flag switched off at runtime while a list is stored, the "click the open group to collapse it" toggle is lost for that level.
- A client-pushed `expandedIndex` list makes the server prune cost grow with its length (flag on only, bounded by message size). Acceptable; optionally cap it.
- Two rapid clicks with an async `onMenuItemExpanded`/`onMenuItemCollapsed` handler start from the same state snapshot. Not analysed.
- No tests cover `sidenav_server.js`.
- Documentation drift: `.opencode/sdd/project-context.md` says Cypress tests, the repo uses Vitest. The committed spec doc `docs/SVY-21635-allow-multiple-expanded-groups.spec.md` still lists open questions and its pseudocode differs from the implementation.

## Release target

`INDETERMINATE`: Fix Version `2026.12` (unreleased). This is an extension package and no issue comment names an extension version, so it is not compared with `Bundle-Version` `2026.9.2-pre` on master. The case was reported on 2026.9, so confirm whether it should also ship in a 2026.9.x release.
