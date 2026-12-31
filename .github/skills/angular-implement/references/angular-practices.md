# Angular practices (fallback)

Use this only when the Angular CLI MCP server and the `angular-developer` skill are both unavailable. When `get_best_practices` is available, it is the source of truth and wins over this page. Check the project's Angular version before applying anything here.

## Habits

- Analyze the project's Angular version first: best practices and available features differ a lot between versions.
- Scaffold with `ng generate` only when its target and generated files are confirmed to belong to the Angular application; build the selected Angular project, not the whole monorepo. Never let generators or fix commands write outside Angular-owned files.
- Follow the project's existing form strategy. Signal Forms are for new forms only when the version supports them (the official `angular-developer` skill says stable from v22). Older code and existing forms keep reactive or template-driven forms.
- Follow the project's naming. For new code on recent versions, the official guidance is an "intent over role" style for file and class names (its `naming-conventions.md` reference has the details).

## Defaults for modern code

- Standalone components. Signal-based `input()`, `output()`, and `model()`.
- Built-in control flow (`@if`, `@for` with a `track` expression, `@switch`) instead of the older structural directives.
- `ChangeDetectionStrategy.OnPush`.
- `inject()` rather than constructor injection when the project already does so. Services provided in root unless a narrower scope is needed.
- Functional guards and resolvers, and lazy-loaded routes (`loadComponent`).
- `signal` for state, `computed` for derived state, `effect` only for side effects, `linkedSignal` for writable state that follows another signal. For async data, `resource` and `httpResource` exist, but check the docs for their stability in the project's version before using them.
- Prefer pipes in templates for formatting. Typed reactive forms.

## Anti-patterns

- Expensive work in a template (building arrays or objects, filtering, sorting): it re-runs on every change detection pass. Derive it with `computed()`, a pure pipe, or a child component. Reading a signal or making a cheap call is fine.
- `effect()` for something that is derived state: that belongs in `computed()`.
- `inject()` outside an injection context.
- `$parent.$index` in nested `@for`: Angular has no `$parent`. Write `let outerIdx = $index` in the outer loop and use it in the inner one.

For anything not covered here, search angular.dev instead of guessing.
