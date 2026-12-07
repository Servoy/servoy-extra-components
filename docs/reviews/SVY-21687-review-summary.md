# SVY-21687 review summary: keep component placeholders in the getFormLayout sample-data render

**Risk: MODERATE at review, both findings fixed afterwards.** The review found two problems. Gabor fixed both on 7 Dec, and the case was resolved without a live retest of the fixes.

**Scope reviewed:**
- aggridcomponents `7db4164`
- bootstrapcomponents `92c3fa4`
- servoy-extra-components `f2abb80` and `f8da965` (line endings only)

Follow-up fixes, also on `master`:
- servoy-extra-components `202164d` (imagelabel)
- aggridcomponents `5362b52` (aggrid hint)

**What changed:** each repo gets a package-local helper, `isInDesignerOrSampleData(api)` in `src/sampledata.ts`. It returns true in the form editor, or when the core 2026.12 `ServoyApi.isInSampleDataMode()` exists and returns true. It looks the method up before calling it, so on a 2026.9 `@servoy/public` it behaves like `isInDesigner()`. The helper replaces `isInDesigner()` in these placeholder branches:
- extra: treeview, dbtreeview, youtubevideoembedder, imagelabel
- bootstrap: imagemedia, tablesspanel, accordion
- aggrid: `DataGrid.showEditorHint()` (later reverted, see below)

The treeview placeholder also renders for real now. Before, it never set `isTreeReady`, so it never showed.

**Release target: INDETERMINATE.** The Fix Version 2026.12 is a core version, and no comment names a package release. Package versions on master at review time:
- aggridcomponents `2026.9.3-pre`
- bootstrapcomponents `2026.9.2-pre`
- servoy-extra-components `2026.9.2-pre`

Confirm which package releases ship this alongside the 2026.12 core.

## Findings and outcome
1. **imagelabel showed `label.png` instead of a configured `media` in the sample-data render.** Confirmed live on 2026.12. With `sampleData=false` the real image showed. Fixed in `202164d`: the placeholder is used only when no `media` is set, like bootstrap imagemedia. Not retested live.
2. **The aggrid "drop columns here" change had no effect.** `showEditorHint()` is only called by the legacy AngularJS templates, and the Angular `datagrid.html` never renders the hint. Confirmed live. Fixed in `5362b52` by reverting `showEditorHint()` to `isInDesigner()` and removing the helper and its tests there, so the case's "drop columns here" item no longer applies to the Angular grid.

## Live check on 2026.12 (before the fixes)
Run with `getFormLayout` on a test form, with the packages loaded from source:
- **dbtreeview:** node1..node3 rendered.
- **treeview:** two root rows (Main group, Second group). The tree is collapsed, so Subgroup, Mark and George show only when expanded.
- **youtube:** placeholder icon and no request to youtube.com.
- **imagemedia:** `media.png`.
- **accordion:** an empty accordion kept a 430×170 box.
- **tablesspanel:** not rendered at all, with sample data on or off. This is the core template render, not this change, so its "Select contained form" text rests on unit tests. The component is deprecated in favour of `servoycore-formcontainer`.
- **Nested form:** the same placeholders appeared inside a tabpanel.
- **`sampleData=false`:** YouTube emits the real iframe and its youtube.com request. This predates the change and needs a decision in the core render.

## Manual test plan (still open)
1. **imagelabel after `202164d`:** run `getFormLayout` on a form with an imagelabel that has `media` set. Expect the configured image, and `label.png` when no media is set. Open the same form in the classic form editor. The fix also changes the editor, and Gabor did not verify how `media` resolves at design time, so look for a broken image.
2. **Form editor, treeview:** open forms with a treeview in absolute and responsive layout, on 2026.12 and 2026.9. The placeholder tree now renders, so check its size, selection, drag and resize. Then set a real dataset and confirm it replaces the placeholder.
3. **Runtime NG client:** run a solution using treeview (load a dataset, then clear it to empty), dbtreeview, imagelabel with media, youtube, imagemedia, accordion and a datagrid. Behaviour must match the previous package build.
4. **2026.9 core with the new packages:** the form editor preview and the `/formtemplate` render look as before, and choicegroup still shows Item1..3.

**Automated:** all three suites passed on master at review time, before the fixes (extra 630, bootstrap 315, aggrid 794). Gabor could not run the aggrid specs or the build for `5362b52`, because his local `@angular/build` (22.1.6) is older than `package.json` (22.3.0). Run `npm run test` in `servoy-extra-components/components`, `bootstrapcomponents/components` and `aggridcomponents/aggrid`.

## Possible improvements / follow-ups
- **API direction:** Johan's 9 Nov comment (keep sample mode hidden from components) has no recorded reply after Gabor's 18 Nov answer.
- **youtube with `sampleData=false`:** both flags are false, so the real iframe loads. Fixing it needs a core-side "design-time render" signal.
- **dbtreeview:** `initTree()` returns the placeholder nodes in sample mode whatever `foundsettree` holds. If the core ever supplies `foundsettree` sample data, the placeholder would hide it. Not checked: what the core generates for `foundsettree` and for imagemedia's dataprovider.
- **Cleanup:** the `sampledata.ts` copies in bootstrap and extra can become a direct `isInSampleDataMode()` call once 2026.12 is the minimum `@servoy/public`.
