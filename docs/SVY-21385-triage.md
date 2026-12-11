# Triage Report — SVY-21385

**Subject:** Errors at runtime when showing form containing slider component

**Verdict:** PROCEED

## Reported problem
Running the attached sample (`tst_Slider.servoy`) in the Titanium (TiNG) client floods the developer console with errors. The ticket has no repro steps and no proposed solution. The attached `servoy_log.txt` (2026-08-27) shows one repeating browser-console error, roughly every 500 ms:

```
RuntimeError ... throwErrorIfNoChangesMode ... SliderComponent_HostBindings
```

This is Angular's dev-mode `checkNoChanges` pass (NG0100 ExpressionChanged...). It is raised from the **host bindings of ngx-slider's own `SliderComponent`**, not from this repo's `slider.html` template.

## Root-cause assessment
- The error comes from the third-party library `@angular-slider/ngx-slider` (22.0.0 in `components/package.json`, 22.0.1 compiled output in `node_modules`). Its `SliderComponent` has the host binding `class.animate` -> `sliderElementAnimateClass`. Its `SliderHandleDirective` has `class.ngx-slider-active` -> `active`.
- The library mutates both values from its own `setTimeout`s and pointer handlers without telling Angular. The library is `ChangeDetectionStrategy.Eager` and calls no `markForCheck()` for these two bindings. Under zoneless change detection nothing re-renders them, so the dev-mode no-changes check throws NG0100.
- The Jira comment (Cristian Pecican, 2026-10-23) says the library maintainers have not responded and proposes forking and fixing it. That refers to upstream PR https://github.com/angular-slider/ngx-slider/pull/447, which is still open and unreviewed. The PR turns the `active` and `animate` bindings into getter/setter pairs that call `markForCheck()`.
- **Already mitigated in this repo (not verified against the attached sample):** commit `45ef6dc` "SVY-21678 fix slider console errors (TypeError + NG0100 animate) [ai]", 2026-11-16, i.e. after the log. In `slider.ts` it adds `ngAfterViewInit() { super.ngAfterViewInit(); setTimeout(() => this.cdRef.markForCheck()); }`. This re-renders the animate class after the library's own timeout. It also guards `formatValue` against a non-string `numberFormat.display`.
- That fix covers only the **animate** binding, at init. The **`ngx-slider-active`** binding is still unhandled. The PR describes it as throwing NG0100 while dragging, and no code in this repo schedules change detection for it.
- I did not reproduce this: I did not run the sample, and I did not inspect the attachment contents beyond the log.

## Ticket premise check
The ticket proposes no solution. Its premise (errors at runtime in the console) is real, but the defect is in the third-party library under zoneless change detection, not in `slider.html` or the component inputs. The log symptom (init-time animate NG0100) appears to be addressed by SVY-21678. The ticket is probably partly or fully a duplicate of SVY-21678, and a remaining drag-time `active` error may still exist.

## Approaches considered
1. Verify against the attached sample on current master, then add a wrapper-side workaround for `ngx-slider-active`. Wrap `(userChangeStart)`, `(userChangeEnd)` and `(userChange)` so they also call `cdRef.markForCheck()`, ideally with a deferred markForCheck as SVY-21678 does for animate. Pros: small, in this repo, no fork. Cons: it is a workaround that depends on library timing, and it is dev-mode-only noise.
2. Fork `@angular-slider/ngx-slider` with the PR #447 fix (the Jira comment's proposal). Pros: fixes the root cause for both bindings. Cons: a maintenance burden, a new dependency source and publishing pipeline, and it needs a licence and ownership decision. Wait for upstream merge first.
3. Wait for upstream PR #447 and bump the dependency. Pros: no code in this repo. Cons: no maintainer response so far, and the timing is unknown.
4. No code change needed. Pros: the init-time animate error is already fixed by 45ef6dc and this is dev-mode-only. Cons: the drag-time `active` error probably remains, and the ticket is targeted at 2026.12.

## Recommendation
PROCEED with approach 1 as the recommended path, in this order:
1. Run the attached sample (`tst_Slider.servoy`) on current master in dev mode. Check whether the init-time NG0100 is gone after SVY-21678, and whether dragging a handle still logs an NG0100 on `ngx-slider-active`.
2. If errors remain, add `markForCheck()` handling around the slider's user-change events (including a deferred one, as for animate) in `slider.ts`, with a Vitest regression test in `slider.spec.ts`.
3. If SVY-21678 already fixes everything the sample shows, close SVY-21385 as a duplicate of SVY-21678.

Fork the library (approach 2) only if upstream stays unresponsive and the wrapper workaround proves insufficient.

## Git history findings
- `45ef6dc` (2026-11-16, SVY-21678): the `setTimeout` + `markForCheck` workaround for `class.animate`, plus the `formatValue` guard. It is the most relevant change.
- `ed387c9` (SVY-21889) converted template-bound properties to signals, `f108647` (SVY-19023) moved to the signal-based `@servoy/public` base class, and `8e2e88c` made all components standalone. These are the zoneless-era changes that exposed the library's missing change-detection notifications.
- `6587613` (2026-11-30) upgraded to Angular 22.3 and other libraries. `3ee7f95` (2026-12-04) moved to pnpm and Node 26.
- No dependency bump of `@angular-slider/ngx-slider` explains the error. It is a library limitation under zoneless change detection, not a regression introduced by this repo.
