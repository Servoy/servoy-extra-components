# AGENTS.md — Servoy Extra Components

## Project overview

This repository contains the **Servoy Extra Components** package — a set of specialized
Angular UI components for the Servoy NGClient runtime. Components are built as an
Angular library and deployed as a Servoy web package (`.zip`).

**Repository:** https://github.com/Servoy/servoy-extra-components
**Package name:** `@servoy/servoyextracomponents`
**Current version:** 2026.6.0

## Technology stack

| Aspect | Value |
|--------|-------|
| Angular | 22.0.8 |
| TypeScript | 6.0.3 |
| Build system | Angular CLI + ng-packagr 22.1.0 |
| Test framework | Vitest (via @angular/build:unit-test) |
| Linting | ESLint 10.x (@angular-eslint + @typescript-eslint) |
| Node package manager | npm |
| Servoy framework | @servoy/public 2026.3.0 |

## Working directory

All npm/ng commands must be run from the `components/` directory:
```
cd components
```

## Build commands

| Command | Purpose |
|---------|---------|
| `npm run build` | Production build (`ng build --configuration production @servoy/servoyextracomponents`) |
| `npm run build_debug` | Build with file watching |
| `npm run build_debug_nowatch` | Build without watch (useful for one-shot verification) |
| `npm run make_release` | Production build + package into `servoyextra.zip` |

## Lint & typecheck

```bash
npx ng lint
```

This runs ESLint with the Angular and TypeScript plugins. All rules emit warnings
(via `eslint-plugin-only-warn`), but warnings should still be addressed.

The build (`npm run build`) performs full TypeScript type checking via ng-packagr.
A successful build confirms type correctness.

## Testing

| Command | Purpose |
|---------|---------|
| `npm run test` | Run all Vitest component tests (single run) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:ui` | Open Vitest UI for interactive test execution |

Run a specific component's tests:
```bash
npx ng test @servoy/servoyextracomponents --no-watch --include "projects/servoyextracomponents/src/<component>/<component>.spec.ts"
```

### Test conventions
- Framework: Vitest (via `@angular/build:unit-test`)
- Config: `angular.json` test target + `vitest-base.config.ts`
- Pattern: `**/*.spec.ts`
- Each component has a test file alongside its implementation
- Tests use direct `TestBed.createComponent(TheComponent)` pattern
- Use `fixture.componentRef.setInput('name', value)` for signal inputs
- Use `NO_ERRORS_SCHEMA` to suppress unknown directive warnings
- Import `ServoyPublicTestingModule` from `@servoy/public`
- DO NOT import `ServoyExtraComponentsModule` in tests (causes dependency issues)

### Notable tests

- **SVY-21433 textfieldgroup data-cy on focus element:** `projects/servoyextracomponents/src/textfieldgroup/textfieldgroup.spec.ts` (`describe('data-cy on the focus element (SVY-21433)')`) — tests `ServoyExtraTextfieldGroup.applyAttributesToFocusElement()`: no `data-cy` on the `<input>` when `servoyAttributes` is unset (testing mode off); `data-cy` copied onto the `<input>` with a `-input` suffix (`DATA_CY_INPUT_SUFFIX`) distinct from the wrapper's own `data-cy`, avoiding a Cypress "multiple elements matched" ambiguity error; non-`data-cy` `servoyAttributes` keys copied unchanged; no double-`setAttribute` call on initial mount (mutation-tested: fails if the `!change.firstChange` guard in `svyOnChanges()` is removed); and the input's copy stays in sync (added/removed) when `servoyAttributes` changes after init. See `docs/SVY-21433-triage.md` and `docs/SVY-21433-composite-component-data-cy.spec.md` for why a shared base-class fix in `servoy-eclipse`'s `ServoyBaseComponent` was considered and explicitly not taken in favor of this single-component fix.

### Critical: Global Mocking Rules

- **NEVER** use `vi.stubGlobal('document', ...)` or `vi.stubGlobal('window', ...)` — this replaces the entire jsdom DOM and breaks ALL subsequent tests in the same fork/thread. The error manifests as `this.doc.querySelector is not a function` in Angular's renderer.
- Instead, mock individual methods and restore them:
  ```typescript
  let originalMethod: typeof document.elementFromPoint;
  beforeEach(() => {
    originalMethod = document.elementFromPoint;
    document.elementFromPoint = vi.fn() as any;
  });
  afterEach(() => {
    document.elementFromPoint = originalMethod;
  });
  ```
- Similarly, never replace `window.location`, `window.navigator` etc. via `stubGlobal` — use `vi.spyOn` or direct property assignment with restore.

### Debugging: Log First, Fix Later

When facing unclear test failures (locally or on CI), **do NOT spend multiple rounds guessing root causes**. Instead:

1. **Add diagnostic logging immediately** — log the state of the failing object (e.g. `typeof`, `constructor.name`, `Object.keys()`, `JSON.stringify`) at the point of failure
2. **Run (or push and let CI run)** — get real data from the actual environment
3. **Fix based on evidence** — one log statement that shows actual state is worth more than three speculative fixes

## Architecture

### Dual-layer component structure

Each component exists in **two layers** that must stay in sync:

**Layer 1 — Servoy Spec** (`components/<name>/`):
- `<name>.spec` — JSON file defining the Servoy component contract (model properties,
  handlers, API methods, custom types). This is NOT a test file.
- `<name>.js` / `<name>.html` / `<name>.css` — Legacy AngularJS implementation
- `<name>_server.js` — Optional server-side scripting
- Icons (`.png`, `@2x.png` variants)

**Layer 2 — Angular Implementation** (`components/projects/servoyextracomponents/src/<name>/`):
- `<name>.ts` — Angular component class
- `<name>.html` — Angular template
- `<name>.spec.ts` — Vitest component test

### Components

collapse, dbtreeview, fileupload, gauge, htmlarea, imagelabel, lightboxgallery,
multifileupload, select2tokenizer, sidenav, slider, spinner, splitpane, table,
textfieldgroup, treeview, youtubevideoembedder

### Angular component conventions

- **Signal-based inputs:** `myProp = input<string>()` — NOT `@Input()`
- **Signal-based outputs:** `onAction = output<Event>()` — NOT `@Output()`
- **Change detection:** `ChangeDetectionStrategy.OnPush` on every component
- **Base class:** Extend `ServoyBaseComponent<HTMLDivElement>` from `@servoy/public`
- **Standalone:** `false` — all components declared in `ServoyExtraComponentsModule`
- **Selector prefix:** `servoyextra-` (kebab-case, enforced by ESLint)
- **Directive selector prefix:** `servoyextra` (camelCase)

### Module registration

When adding a new component:
1. Declare in `servoyextra.module.ts`
2. Export in `public-api.ts`
3. Create Servoy `.spec` file in `components/<name>/`

## Code style

- Single quotes (enforced by `@stylistic/ts/quotes`)
- Max line length: 200 characters
- Brace style: 1TBS (`if (x) {`)
- Static readonly properties: UPPER_CASE
- No component class suffix required (`@angular-eslint/component-class-suffix: off`)
- No console.log in production code
- Use `@servoy/public` utilities and `lodash-es` — don't reinvent

## Key dependencies

| Package | Purpose |
|---------|---------|
| `@servoy/public` | Servoy framework base classes, utilities, API types |
| `@ng-bootstrap/ng-bootstrap` | Bootstrap widgets for Angular |
| `@angular/cdk` | Angular CDK (drag-drop, overlay, etc.) |
| `@ali-hm/angular-tree-component` | Tree component (dbtreeview, treeview) |
| `@angular-slider/ngx-slider` | Slider component |
| `tinymce` / `@tinymce/tinymce-angular` | WYSIWYG editor (htmlarea); tinymce pinned to 6.x on purpose, see Gotchas |
| `@uppy/*` | File upload suite (multifileupload) |
| `@servoy/canvas-gauges` | Gauge rendering |
| `ng-select2-component` | Token/tag input (select2tokenizer) |
| `angular-resizable-element` | Resizable split panels (splitpane) |
| `@servoy/ngx-lightbox` | Image gallery (lightboxgallery) |

## Project structure

```
servoy-extra-components/
├── AGENTS.md                            # This file
├── README.md                            # Basic setup instructions
├── webpackage.json                      # Servoy package manifest & release history
├── components/                          # Main working directory
│   ├── opencode.json                    # opencode configuration
│   ├── angular.json                     # Angular workspace config
│   ├── package.json                     # npm dependencies & scripts
│   ├── tsconfig.json                    # Root TypeScript config (strict)
│   ├── .eslintrc.json                   # ESLint config
│   ├── vitest-base.config.ts            # Vitest configuration (deps.inline workarounds)
│   ├── scripts/build.js                 # Release packaging (creates .zip)
│   ├── projects/
│   │   ├── servoyextracomponents/       # Angular library
│   │   │   ├── ng-package.json          # ng-packagr config
│   │   │   ├── tsconfig.lib.json        # Library TS config
│   │   │   ├── tsconfig.lib.prod.json   # Production TS config
│   │   │   ├── tsconfig.spec.json       # Test TS config
│   │   │   └── src/
│   │   │       ├── public-api.ts        # Library exports
│   │   │       ├── servoyextra.module.ts # NgModule declarations
│   │   │       ├── testingutils.ts      # Test utilities
│   │   │       └── <component>/         # Angular component implementation
│   │   └── dummy/                       # Dummy app (dev/testing scaffold)
│   ├── <component>/                     # Servoy spec + legacy files (per component)
│   ├── dist/                            # Build output (gitignored)
│   └── node_modules/                    # Dependencies (gitignored)
├── servoyExtraComponentExample/         # Example Servoy solution
└── .opencode/                           # opencode skills & plugins
    ├── skills/sdd/                      # Spec-Driven Development pipeline
    └── plugins/commit-lint.ts           # Commit message validation
```

## Jira API

For anything Jira — reading, creating, updating, commenting on, linking, searching (JQL),
assigning or transitioning issues — load the **`servoy-jira`** skill (global opencode skill)
and follow its instructions. It holds the connection details (base URL, `ATLASSIAN_AUTH_BASIC`
auth), the per-OS command recipes and the ADF templates. Always load the skill first rather
than hand-rolling the REST calls.

## Workflow

### Post-edit checklist

After making code changes, always verify:
1. `npm run build` — must compile without errors
2. `npm run lint` — check for lint warnings
3. Run relevant tests: `npm run test` or target a specific component
4. If `package.json` dependencies were changed, verify distribution package is in sync:
   compare `components/package.json` dependencies with
   `components/projects/servoyextracomponents/package.json` peer/dependencies

### Commit message format

```
<JIRA_KEY> <short description> [ai]

- bullet points summarising changes

Co-Authored-By: opencode <noreply@opencode.ai>
```

Example: `SVY-21080 add sidenav collapse animation support [ai]`

### Adding a new component

1. Create the Servoy spec directory: `components/<name>/`
   - `<name>.spec` (JSON component contract)
   - `<name>.js`, `<name>.html`, `<name>.css` (legacy implementation)
   - Icon files (`.png`, `@2x.png`)
2. Create Angular implementation: `components/projects/servoyextracomponents/src/<name>/`
   - `<name>.ts` (component class)
   - `<name>.html` (template)
3. Register in `servoyextra.module.ts` (declarations + exports)
4. Export in `public-api.ts`
5. Create Vitest test: `<name>.spec.ts`
6. Build and verify: `npm run build`

### Modifying a component

When changing component properties, handlers, or API:
1. Update the `.spec` file (JSON contract) in `components/<name>/`
2. Update the Angular component in `projects/servoyextracomponents/src/<name>/`
3. Both layers must stay in sync

### Spec property tags: `serveronly`

- If a spec property is handled **only on the server** (not sent to the client, no `@Input` in Angular), add `"tags": { "serveronly": true }` to its definition.
- The `serveronly` tag prevents the property from being generated in the Angular template AND from being sent over the websocket.
- **Every spec model property MUST have a corresponding `@Input` (signal input) in the Angular component, unless it is tagged `serveronly`.**
- When adding or modifying spec properties, always verify this alignment.

## Gotchas

- **`.spec` files are NOT tests.** They're Servoy component specification JSON files.
- **Signal inputs, not decorators.** Use `input<T>()` / `output<T>()`, not `@Input()` / `@Output()`.
- **Signal inputs with defaults:** Servoy form templates bind ALL model properties (`[prop]="model.prop"`). If the server never sends a value, the expression evaluates to `undefined`, overriding `input(30)`. Use a transform to preserve defaults:
  ```typescript
  readonly pane1MinSize = input(30, { transform: (v: any) => v ?? 30 });
  ```
- **OnPush everywhere.** All components use `ChangeDetectionStrategy.OnPush`.
- **@servoy/public version coupling.** Must match the target Servoy runtime version.
- **Legacy files still active.** The AngularJS files in top-level dirs are still used by
  older Servoy runtimes. Don't delete them.
- **No standalone components.** All are `standalone: false`, declared in the shared module.
- **TinyMCE is deliberately pinned to 6.x (`"tinymce": "<7"`). Do NOT upgrade it.**
  TinyMCE 7 and later are licensed under GPL-2.0-or-later; 6.x is MIT. Servoy cannot ship a
  GPL-licensed editor inside this package, so `pnpm audit` / Dependabot / Snyk findings for
  `tinymce` (all fixed only in >=7.x) are known and accepted. Any change here needs a license
  decision first, not a version bump. `@tinymce/tinymce-angular` (MIT) may move freely, it
  supports TinyMCE 5-8.

## Cross-Session Knowledge

At the start of a new session, list stored memory keys (`memory_listMemories`) to discover reusable migration patterns, conventions, and lessons learned from previous sessions on Servoy Angular projects.
