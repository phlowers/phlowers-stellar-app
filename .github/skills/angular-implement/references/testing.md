# Testing recipes for Angular

Read this when implementing tests. Follow the project's configured framework, runner, package manager, and neighboring specs. Vitest, Jest, and Jasmine are all supported; never migrate or install a runner automatically.

## Detect the setup

Inspect `package.json`, `angular.json`, the existing `*.spec.ts` files, and runner config (`vitest.config.*`, `jest.config.*`, Karma/Jasmine config or project-specific tooling). Determine which framework and runner actually execute the current tests. Do not infer the runner from Angular version or one dependency alone. If there is no usable test setup, report the blocker and the coverage needed; do not install or scaffold one without authorization.

## Running

Use the target Angular application's existing package-manager scripts in non-watch/CI mode. In a monorepo, scope every command and any generated test artifacts to the Angular application; do not run unscoped repository-wide write or auto-fix scripts. Check the configured runner's help for supported arguments; do not assume one runner's `--include`, `--filter`, or coverage options work in another. Prefer affected specs during implementation and the full existing test command for final verification.

## Required coverage

- **Bug:** reproduce the symptom, add a regression test that fails for the reported behavior before the fix whenever technically feasible, fix the cause, then verify the test passes and remains in the suite. If no unit-level reproduction is possible, use the lowest suitable test level and report the limitation.
- **User Story:** automatically add or update unit tests for each meaningful business rule, including relevant boundaries and invalid/error cases. Reuse adequate existing tests. Multiple ACs may share one test or suite; trace every AC to its verification without imposing one test per AC.
- Use assertions, spies, mocks, fake timers, and asynchronous helpers that belong to the project's existing framework (for example `vi` for Vitest, `jest` for Jest, Jasmine spies for Jasmine).
- Tests must verify observable behavior rather than private implementation details. Do not weaken tests merely to make them pass.

## What to assert, and how to write it

- Assert public behavior: signal values, rendered DOM, emitted outputs. Never private fields.
- Prefer descriptive names; include the relevant AC identifier when it improves traceability, without requiring a distinct test for every AC.
- One behavior per test, no order dependence, no committed `.only` or `.skip`. Cover the nominal case and the boundary or failure case the plan mentions.
- Real code over mocks. Mock only true boundaries: HTTP, time, third parties. To fake an injected service, override just the seam: `{ provide: UserService, useValue: fakeUserService }`.
- Query by role, label, visible text, or a harness. Never by `_ngcontent-*` or `ng-reflect-*`.

## Which kind of test for which rule

- Pure logic (calculation, mapping, validation function, signal store): a plain unit test, with TestBed only if it injects something.
- What the user sees or does in one component (rendering, input to output, validation messages): a component test with TestBed, using a harness when available.
- A service that calls the backend: a service test with `HttpTestingController`.
- Navigation, guards, resolvers: `RouterTestingHarness`.
- A rule that spans several screens or needs a real browser is not a unit test. Say so in the report instead of faking it.

## Component with TestBed

```ts
TestBed.configureTestingModule({
  imports: [ButtonComponent],                        // standalone: in imports
  // Add providers only when required by the project and Angular version
});
const fixture = TestBed.createComponent(ButtonComponent);
fixture.componentRef.setInput('destructive', true);  // signal inputs: setInput, never assign
fixture.detectChanges();                             // OnPush: one pass binds inputs and runs effects
expect(fixture.nativeElement.className).toContain('destructive');
```

For async updates, `await fixture.whenStable()`; follow the project’s change-detection strategy and verify rendered updates explicitly. Read a component signal by calling it: `fixture.componentInstance.count()`.

## Signals, effects, timers

- `signal`, `computed`, and `linkedSignal` are read by calling them. `computed` recomputes on read once a dependency changed.
- When supported by the project's Angular version, `TestBed.tick()` or `await fixture.whenStable()` can synchronize Angular work. `TestBed.tick()` is different from the `tick()` helper used inside Zone.js `fakeAsync`.
- For timers, use the existing runner's fake timers (`vi`, `jest`, or Jasmine clock) and restore them after tests. Angular `fakeAsync`/`tick()` require an appropriate Zone.js testing setup; do not assume they work in every runner or zoneless configuration.

## HTTP

```ts
providers: [provideHttpClient(), provideHttpClientTesting()]

const httpTesting = TestBed.inject(HttpTestingController);
service.load();
httpTesting.expectOne('/api/users').flush([{ id: 1 }]);
afterEach(() => httpTesting.verify());   // fails the test if a request was left unanswered
```

## Component harnesses

When Angular CDK or Material is in the project, prefer a harness to chains of `querySelector`: it exposes a behavior-level API, survives DOM restructuring, and runs change detection itself.

```ts
const loader = TestbedHarnessEnvironment.loader(fixture);
const button = await loader.getHarness(ButtonHarness);
await button.click();
```

## Verify the tests and retain regression protection

- For a reproducible bug, demonstrate the new regression test fails for the reported symptom before changing production code whenever feasible; confirm it passes after the fix. A compile error unrelated to the symptom is not proof of reproduction.
- For new business rules, test the expected observable behavior and relevant boundaries; use a red-to-green cycle when useful, but do not require mutation of already-correct production code to prove a test can fail.
- Reuse adequate existing coverage, avoid duplicate tests, and never change assertions just to silence failures.
- Preserve user edits, remove accidental `.only` / `.skip`, and report relevant test commands and outcomes.

## Checklist before reporting

- Actual project framework and runner identified (Vitest, Jest, Jasmine, or equivalent).
- Business rules covered with suitable automated tests; AC-to-check traceability retained.
- Reproducible bugs have retained regression coverage or an explicit documented limitation.
- Affected tests run, full project suite run when available, and failures or blockers reported precisely.
