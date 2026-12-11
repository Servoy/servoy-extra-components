# Spec: SVY-21385 — Errors at runtime when showing form containing slider component

## 1. Goal
Remove the repeating NG0100 (`ExpressionChangedAfterItHasBeenChecked`) console errors raised from `SliderComponent_HostBindings` of `@angular-slider/ngx-slider` when the Servoy slider is shown in the TiNG client. The approved approach is to fork `@angular-slider/ngx-slider`, apply upstream PR #447 (https://github.com/angular-slider/ngx-slider/pull/447), publish the fork as a Servoy-scoped package, and consume it from this repo. This fixes the root cause in the library instead of working around it in the wrapper.

## 2. Background

### 2.1 Root cause (from docs/SVY-21385-triage.md)
- `@angular-slider/ngx-slider` is `22.0.0` in `components/package.json` (`^22` in `projects/servoyextracomponents/package.json`).
- Two host bindings change from the library's own `setTimeout`s and pointer handlers without notifying Angular:
  - `SliderComponent`: `class.animate` -> `sliderElementAnimateClass`.
  - `SliderHandleDirective`: `class.ngx-slider-active` -> `active`.
- The library never calls `markForCheck()` for them. Under zoneless change detection nothing re-renders them, so the dev-mode no-changes check throws NG0100 (reported about every 500 ms in the attached `servoy_log.txt`).
- Upstream PR #447 turns both fields into getter/setter pairs that call `markForCheck()`. It is open and unreviewed. The Jira comment (Cristian Pecican, 2026-10-23) reports no feedback from the maintainers and proposes forking and fixing.

### 2.2 Existing workaround in this repo (SVY-21678)
- Commit `45ef6dc` added to `slider.ts`:
  ```ts
  ngAfterViewInit() {
      super.ngAfterViewInit();
      setTimeout(() => this.cdRef.markForCheck());
  }
  ```
  with an explanatory comment (lines ~85-93). It only covers the `animate` binding, at init, and depends on the library's `setTimeout` being queued first.
- The same commit guarded `formatValue` against a non-string `numberFormat.display`. That guard is unrelated to the library bug and must stay.
- The `ngx-slider-active` binding (drag time) has no mitigation in this repo.

### 2.3 How this repo consumes the library
- `components/package.json`: `"@angular-slider/ngx-slider": "22.0.0"` (exact pin). Package manager is pnpm (`"packageManager": "pnpm@12.26.0"`). `pnpm-lock.yaml` is tracked. `package-lock.json` exists on disk but is not tracked by git.
- `components/projects/servoyextracomponents/package.json`: `"@angular-slider/ngx-slider": "^22"` (range, in the library's dependency/peer section). The two files are not in sync as to pinning. The new entry must be an exact pin in both files (see 3.3).
- `slider.ts` imports `PointerType`, `ChangeContext`, `LabelType`, `Options` and `NgxSliderModule` from `'@angular-slider/ngx-slider'` (two import statements, lines 1 and 3). `slider.html` uses `<ngx-slider>` with `[value]`, `[highValue]`, `[options]`, `[manualRefresh]`, `(userChangeStart)`, `(userChangeEnd)`, `(userChange)`, `(valueChange)`, `(highValueChange)`.
- The slider component itself is standalone and OnPush and imports `NgxSliderModule`.

### 2.4 Prior art for Servoy forks
- The `@servoy/` scope on npm already holds forks published by Servoy:
  - `@servoy/canvas-gauges` 2.1.8, repository url `Mikhus/canvas-gauges` (upstream url kept in metadata). Pinned `2.1.8` in `components/package.json`, `<3` in the project package.json.
  - `@servoy/ngx-lightbox` 4.0.1, repository url `themyth92/ngx-lightbox`. Pinned `4.0.1` in `components/package.json`, `^4.0.1` in the project package.json.
- Observed pattern: a same-named package under the `@servoy` scope, with the version tracking the upstream line (npm metadata still points at the upstream repo). I confirmed with `npm view` (2026-12-10) that:
  - `@servoy/ngx-slider` does NOT exist on the npm registry (404).
  - `@angular-slider/ngx-slider` latest is `22.0.0`.
- I could not verify whether a Servoy GitHub fork repo of ngx-slider exists. The unauthenticated GitHub org listing returned nothing usable. This is recorded as an open question.

## 3. Design

### 3.1 Fork content
Fork `angular-slider/ngx-slider` at the tag matching `22.0.0` and apply the PR #447 change:
- `SliderHandleDirective`: replace the `active` field bound by `[class.ngx-slider-active]` with a getter/setter pair. The setter stores the value and calls `markForCheck()` through an injected `ChangeDetectorRef`.
- `SliderComponent`: same for the field behind `[class.animate]` (`sliderElementAnimateClass`).
- No other behaviour change and no public API change, so the fork stays a drop-in replacement for the same `NgxSliderModule`, `Options`, `ChangeContext`, `LabelType`, `PointerType` exports.
- Keep the upstream MIT licence file and attribution. Record in the fork README that it carries PR #447 only and should be dropped once upstream releases the fix.

### 3.2 Package identity and publishing
Follow the `@servoy/canvas-gauges` / `@servoy/ngx-lightbox` pattern:
- Package name: `@servoy/ngx-slider` (proposal, not confirmed). Not available on npm yet.
- Version: needs a decision. Options: `22.0.0` (the same as upstream, follows the lightbox/gauges pattern) or a suffixed version such as `22.0.0-servoy.1` to make clear it is not the upstream release. Not decided, see open questions.
- Publishing is done by whoever owns the `@servoy` npm scope. This is unknown to me and is a prerequisite for the repo change.
- Fallback if publishing is not possible in time: depend on the fork by git URL or tarball (`pnpm` supports `github:Servoy/<repo>#<tag>`). Not recommended because the library build output (ng-packagr `dist`) would have to be committed or built on install.

### 3.3 Consuming the fork
- Two options exist for the dependency entry. Option A (recommended): replace the dependency with `"@servoy/ngx-slider": "<exact version>"` in both package.json files and change the imports. Option B: keep the import path `@angular-slider/ngx-slider` and alias the dependency with pnpm/npm alias syntax (`"@angular-slider/ngx-slider": "npm:@servoy/ngx-slider@<exact version>"`). B needs no source changes, but it hides the fork, and it is unclear how ng-packagr and the generated library peer dependency handle an alias. A is consistent with the other Servoy forks.
- Both package.json files must carry the same exact version (no `^`). In `projects/servoyextracomponents/package.json` the existing entry `"^22"` must become the same exact pin, per the instruction to keep dependencies pinned and the two files in sync.
- `pnpm-lock.yaml` must be regenerated (`pnpm install` in `components/`) and committed. `package-lock.json` is untracked and must not be committed.
- Check `ng-package.json` (`allowedNonPeerDependencies` or similar) and any `angular.json` `styles`/`assets` entry for references to the old package name (for example the library CSS). The slider CSS in `components/slider/` (legacy layer) may reference class names only, which are unchanged.

### 3.4 Removing the SVY-21678 workaround
- After the fork is in use, the `ngAfterViewInit` override and its comment in `slider.ts` become redundant for the `animate` binding, because the fork calls `markForCheck()` itself. Remove it, and with it the `ngAfterViewInit` method completely (it only calls `super.ngAfterViewInit()` plus the timeout). Do this only after verifying with the sample in dev mode that no NG0100 appears with the override removed.
- Keep the `formatValue` guard from SVY-21678.
- Follow the repo rule: no code comments in new code.

### 3.5 Git history
From the triage report: `45ef6dc` (SVY-21678, 2026-11-16) is the only relevant change (workaround plus `formatValue` guard). The zoneless-era commits `ed387c9`, `f108647` and `8e2e88c` exposed the library issue. No dependency bump caused it. Re-confirm `git blame` on the `ngAfterViewInit` lines before removing them.

## 4. Implementation plan
1. Prerequisite (outside this repo): create the fork (Servoy GitHub org), apply PR #447 on the `22.0.0` tag, build with ng-packagr, and publish to npm as `@servoy/ngx-slider` (name and version per section 3.2). Record the result in the open questions.
2. In `components/package.json` replace `"@angular-slider/ngx-slider": "22.0.0"` with `"@servoy/ngx-slider": "<exact version>"` (keep alphabetical placement within the `@servoy/*` group).
3. In `components/projects/servoyextracomponents/package.json` make the same replacement with the same exact version.
4. Run `pnpm install` in `components/` and commit the updated `pnpm-lock.yaml`.
5. In `slider.ts` change both imports to `'@servoy/ngx-slider'` (merge them into one import statement if lint allows). Grep the whole repo (`slider.spec.ts`, `testingutils.ts`, `public-api.ts`, `ng-package.json`, `angular.json`, docs) for `@angular-slider` and update every hit.
6. Remove the `ngAfterViewInit` workaround (and its comment) from `slider.ts`, after confirming the dev-mode sample is clean without it.
7. Update `slider.spec.ts`: adjust imports; keep the existing tests; add a regression test that fails against the old library behaviour if feasible, for example: render the slider zoneless, advance timers, run `fixture.detectChanges()` with the dev-mode no-changes check, and assert no NG0100 is thrown for `class.animate`; and for the handle `ngx-slider-active` after simulating pointer down on a handle. If the NG0100 check cannot be reproduced in jsdom, document that and assert at least that the class `animate` appears on the slider element after the library timeout without a manual `markForCheck()` from the wrapper.
8. Verify, from `components/`: `npm run build`, `npx ng lint`, `npx ng test @servoy/servoyextracomponents --no-watch --include "projects/servoyextracomponents/src/slider/slider.spec.ts"`, then `npm run test` for the full suite. Manually run the attached `tst_Slider.servoy` sample in dev mode: open the form, drag handles, and confirm the console shows no NG0100.
9. If `webpackage.json` or the release docs list dependencies, update them. Check whether the repo `README`/docs mention the library.
10. Commit message: `SVY-21385 use forked ngx-slider with markForCheck fix (upstream PR #447) [ai]`.

## 5. Acceptance criteria
- [ ] `@servoy/ngx-slider` (or the agreed name) is published and contains the PR #447 change (getter/setter with `markForCheck()` for `active` and `animate`).
- [ ] Both package.json files reference the fork with the same exact version (no range) and no longer reference `@angular-slider/ngx-slider` (unless Option B is chosen).
- [ ] `pnpm-lock.yaml` is updated; `package-lock.json` is not committed.
- [ ] `slider.ts` no longer contains the SVY-21678 `ngAfterViewInit` workaround; the `formatValue` guard stays.
- [ ] Showing the sample form in dev mode, and dragging both handles, produces no NG0100 / `SliderComponent_HostBindings` errors in the browser console.
- [ ] Slider behaviour is unchanged: options, events (`onSlideStart`, `onTick`, `onSlideEnd`, `onDataChange`), formatting, the `refresh()` API.
- [ ] `npm run build`, `npx ng lint` and the slider tests (and the full suite) pass.

## 6. Out of scope
- Waiting for or contributing to the upstream merge of PR #447 beyond referencing it (may be tracked separately).
- Any wrapper-side workaround around `userChange*` events (approach 1 in the triage); superseded by the fork.
- Other slider features, behaviour or spec (`components/slider/slider.spec`) changes; the legacy AngularJS files.
- Upgrading ngx-slider beyond the `22.0.0` base.

## 7. Open questions
| Question | Owner | Status |
|----------|-------|--------|
| Does a Servoy fork repo of `angular-slider/ngx-slider` already exist on GitHub? I could not verify it; its location (org/repo name) is unknown. | Cristian Pecican | open |
| Published package name: `@servoy/ngx-slider` is proposed (it does not exist on npm as of 2026-12-10). Confirm. | Cristian Pecican | open |
| Published version: same as upstream (`22.0.0`) like the other `@servoy` forks, or a suffixed version (for example `22.0.0-servoy.1`)? | Cristian Pecican | open |
| Who publishes to the `@servoy` npm scope, and through which pipeline or credentials? | Servoy release owner | open |
| Option A (new import path `@servoy/ngx-slider`) or Option B (npm alias keeping the old import path)? A is recommended. | Cristian Pecican | open |
| Is the upstream PR #447 diff complete for both bindings and does it apply cleanly to the `22.0.0` tag? Not verified by me. | Implementer of the fork | open |
| Does the NG0100 still reproduce on current master with the SVY-21678 workaround, and is SVY-21385 therefore partly a duplicate of SVY-21678? The triage did not run the sample. | Implementer | open |
| Can the NG0100 dev-mode check be reproduced reliably in a Vitest/jsdom test, or must the regression be verified manually? | Implementer | open |

## 8. Resolved decisions (recorded after spec approval)
- Fork: `Servoy/ngx-slider`, branch `@servoy` (based on upstream v22 plus PR #447, renamed to `@servoy/ngx-slider`, tests moved to Vitest, dependencies refreshed).
- Published package: `@servoy/ngx-slider` version `22.3.0` (not 22.0.0). Both package.json files pin `22.3.0` exactly. Option A was chosen: imports use `@servoy/ngx-slider`.
- `@servoy/ngx-slider` is listed in `allowedNonPeerDependencies` in `components/angular.json` (the old `@angular-slider/ngx-slider` entry was replaced).
- The SVY-21678 `ngAfterViewInit` workaround and its spec test were removed. The `formatValue` guard stays.
- Verified manually in dev mode (zoneless client) on the testSlider sample: no NG0100 with the fork and without the workaround; the latest release (with the workaround) still threw NG0100 on `animate`.
- No new wrapper-side regression test: the fix and its tests live in the fork.