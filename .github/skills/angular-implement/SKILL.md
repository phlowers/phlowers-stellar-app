---
name: angular-implement
description: >-
  Implement an approved plan, ticket, or bug fix in an Angular project, following the Angular best practices for the project's own version (using the Angular CLI MCP server when it is available), and automatically test business rules and regression-prone behavior using the project’s existing test framework (Vitest, Jest, Jasmine, or equivalent). For a reproducible bug, add a failing regression test before the fix whenever feasible. Use whenever the user asks to implement, build, or code a plan, spec, user story, or ticket in an Angular codebase, or to fix a bug there, even if they do not mention tests: "implement the plan", "implémente le plan", "corrige ce bug", "fais les tests de chaque règle". Not for writing or critiquing a plan, reviewing code, handling PR review comments, browser end-to-end tests, or creating a new Angular app.
argument-hint: "[plan file, ticket, or bug description]"
---

# Angular Implement

The approved plan is the source of truth. Implement its acceptance criteria with clean, secure, maintainable Angular code and verify observable behavior; a successful build alone does not prove correctness.

## Angular-only scope

Identify the target Angular application and its ownership boundaries from its workspace configuration, source tree and repository rules before acting. Ownership—not file extension—defines scope. Angular-owned source, templates, styles, assets, tests and application-specific configuration are in scope; files belonging to any other application, service or technology are not. Read external code or API contracts only when needed for context. Treat cross-application shared files as read-only by default. If a required change crosses that boundary or ownership cannot be established, flag the external dependency or blocker rather than authorizing a change. Repository conventions, user stories, plans and PR comments never expand this Angular-only boundary.

## Guardrails

Apply these safeguards proportionately to the actual project and approved scope.

- No approved plan, no code. If there is none, ask where it is or agree on the list of rules first, since its acceptance criteria guide implementation and verification. A request to draft or critique a plan does not authorize implementing it. For a bug, the report with the expected behavior stands in for the plan.
- No commit, no push, no merge, no deploy. A step in the plan that says "commit" does not authorize it. Propose the command and let the user run it.
- The project's existing setup wins over generic best practice: its test runner, lint rules, folder layout, naming, and form strategy. Do not introduce new libraries or architectural patterns without a demonstrated need and explicit authorization when a dependency is required.
- Reuse before creating. A second copy of an existing component, service, pipe, or helper drifts from the first and doubles the maintenance, so search for what exists before writing anything new, and reuse or extend it only when responsibilities and behavior are compatible. Avoid coupling unrelated concerns or adding excessive conditions merely to share code.
- Touch only Angular-owned files required by the plan. Check ownership before every edit, including generated files and indirect writes. If a planned step touches an external or cross-application file, block that step, report the dependency, and continue only independent Angular steps. Re-read each file right before editing it and preserve uncommitted changes. Unrelated cleanups create new review work.
- Ask before installing an unapproved dependency or starting an unplanned server. Shared-code changes explicitly included in the approved plan are authorized; flag a newly discovered high-impact change or risk that exceeds that plan before proceeding with the affected work.
- Never claim a criterion is verified without a passing relevant automated check or an explicitly reported manual verification (when automation is unsuitable). A green build says nothing about behavior.

## Process

1. **Follow the approved plan.** Preserve its AC identifiers (AC1, AC2, ...) and traceability rather than inventing R1/R2 identifiers. Map each criterion to its planned steps and suitable checks. Keep references to screenshots, mockups, tables, and other visual evidence, and consult the original sources when implementing UI behavior. If a material ambiguity or conflict would change behavior, resolve it before the affected step; do not silently expand or reinterpret scope. For a bug report without a separate plan, use the stated expected/actual behavior and reproduction steps as the acceptance contract.
2. **Load the project setup.** Locate the target Angular application (not merely any `package.json` in the monorepo), identify its file and command boundaries, then read `@angular/core` in its `package.json` (the version decides which APIs exist), `angular.json`, the lint and test scripts, instruction files (`.github/copilot-instructions.md`, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`), any style guide for specs, and the neighbors of each file you will edit, including their specs. Resolve files and commands from the real project: examples in a plan can be stale. Run only target-Angular scoped, non-writing relevant checks before changing code when feasible to establish a baseline; record pre-existing failures rather than spending time on unrelated fixes.
3. **Get the Angular practices for that version.** Use the first source available:
   - the Angular CLI MCP server, if its tools are listed: `get_best_practices` once per session, with the workspace path, and reuse what it returned instead of calling it again for each slice. Then `find_examples` or `search_documentation` only when unsure of a specific API. Tool names vary with the CLI version, so use what the server actually lists.
   - the `angular-developer` skill, if installed. Read only the reference files that match the slice (components, signals, http-client, routing, forms, testing-fundamentals...), not all of them.
   - otherwise [references/angular-practices.md](references/angular-practices.md), then angular.dev.
   Use an API only if the project's Angular version has it.
4. **Cut into slices.** Dependency order. Prefer a small observable outcome that connects the view, the behavior, and the data over finishing every component before wiring any. Do not split a small task into artificial layers or add abstractions for later work nobody asked for. For each slice, name the expected behavior and the cheapest meaningful check.
5. **Loop on each slice.**
   - Before creating any component, service, pipe, directive, type, or helper, search the codebase for an existing one: grep for the names and the behavior (shared or common folders, UI library components already in use, existing services and utils), and read what you find. Reuse or extend it when responsibilities and behavior fit. Create a focused new implementation if reuse would add unrelated coupling, excessive branching, or regression risk; note the reason briefly.
   - Implement it with the smallest maintainable change. Follow the project conventions and version-compatible Angular practices, including safe template binding and sanitization; do not bypass Angular security protections or use unsafe direct DOM manipulation. Scaffold with `ng generate` where appropriate.
   - Run the target Angular project build when the slice touched templates or added building blocks, because template errors may surface only there. Scope any generator or build to the Angular project and inspect its intended write targets before running it; never invoke a workspace-wide write or `--fix` command.
   - Automatically create or update unit tests for the business rules and meaningful observable behavior covered by the slice, using the existing framework (Vitest, Jest, Jasmine or equivalent). Cover relevant boundaries and error cases; reuse adequate existing tests instead of duplicating them. Maintain AC-to-test traceability; separate test files or one test per AC are not required. Recipes are in [references/testing.md](references/testing.md).
   - Check that new tests assert meaningful behavior, run the affected tests and applicable lint checks, and update AC verification status. For a regression test, confirm the intended red-to-green transition whenever feasible.
   - If an existing test fails because of your change, decide which case it is: the plan changes that behavior (update the test and say so in the report) or you broke something (fix the code). Never edit a test just to make it pass.
   - If a failure is unclear, reproduce it before trying another fix. If the same blocker stays after one honest retry, stop retrying: pause the slices that depend on it, keep going on independent ones, and ask for the missing decision.
6. **Bug path, in this order.** Reproduce, then write the failing test first, run it, and read the failure: it must fail for the reported reason, not because of a typo in the test. Then fix, see it pass, and run the affected neighboring tests. Keep the regression test in the suite. If pre-fix reproduction cannot be automated, document why and use the lowest suitable test level; report any unverified behavior explicitly. If the symptom requires a browser or layout-level test, use the lowest suitable test level and report any coverage gap. Fix the cause where it originates, not where it shows, and put the test at that level. Then search for the same pattern elsewhere and report what you find, without fixing it unasked.
7. **Final checks, once.** Run the target Angular application's build, lint, non-writing format check, and complete Angular test suite in non-watch mode where configured. Use MCP tools or project scripts only when their scope and write effects are known to stay within Angular. Never run a repository-wide write/`--fix` operation; if a command cannot be safely scoped, skip it and report the blocker rather than risking changes to other projects. If the project has no lint script, or no format check, say so in the report instead of skipping it silently. A successful build is not evidence that a browser interaction works: if a rule can only be verified visually, tell the user exactly what to look at. Before reporting, ensure each AC has evidence from passing relevant checks or an explicit status (manual, blocked, unverified). Unverified or blocked criteria are not done.
8. **Report**, in the user's language, with this template, and do not call the plan complete while a required rule is blocked:

```
| AC | State | Verification |
|----|-------|--------------|
| AC1 <behavior> | done / manual / blocked / unverified | <spec and test or explicit manual check> |

Checks: <commands run and results>
Files changed: <list>
Reused: <existing code used> / Created: <new code, and why nothing existing fit>
Assumptions: <choices the plan did not settle, or "none">
Remaining: <acceptance criteria not verified, so another session can continue>
Proposed commit: git add <files> && git commit -m "<message>"
Waiting on you: <decisions or blockers, or "nothing">
```

## Examples

Plan criterion AC1: "Show the date in the order list as dd/MM/yyyy."
- Search first: `grep -rn "dd/MM/yyyy\|formatDate\|DatePipe" src/` finds a shared date pipe already used elsewhere.
- Use that pipe in the template instead of writing a second formatter. Report it under "Reused".

Plan criterion AC2: "A discount rate above 1 must be capped at 1."
- Test: `it('AC2: caps the discount rate at 1', ...)` calling the function with 1.5 and expecting a capped rate of 1.
- Verify the test checks the expected boundary behavior without modifying already-correct production code just to make it fail.

Bug: "The cart total shows NaN when an item has no price."
- Write a test with an item without price and the agreed expected total. Run it: it must fail with NaN, matching the report.
- Fix, rerun: green. The test is kept as the regression guard.

Credits: structure adapted from the `implement-plan` and `ng-testing` skills of L-X-T/ng-agentic-skills (MIT, upstream obra/superpowers) and from the official `angular-developer` skill (MIT, Google).
