# Review checklist

## Ownership and evidence

- Findings require changed-line anchors + current verified evidence; unchanged code provides context, not unrelated findings.
- Angular ownership by responsibility/config (angular.json, root, imports), not extension; review Angular source/templates/docs/config on both axes.
- Non-Angular: Spec + affected Angular contracts only. Multi-package diff ≠ defect.

## §1 Inconsistency, repetition, maintainability

- Compare same-feature/layer implementations: file/symbol naming, domain terminology, architecture, placement, patterns, styles, tests, error handling, contracts. Flag unjustified deviations; cite the changed and comparable code. Explicit requirements/technical constraints can justify deviations. Check business literals vs constants, union/enum changes vs consumers, API/engine changes vs TS consumers.
- Inventory every added/modified reusable symbol (function/method/service/helper/type/constant), business literal, label/i18n key/text, meaningful logic block; removed/replaced abstractions affecting reuse/consumers. Exclude trivial syntax/literals and non-domain local names.
- For EACH item, search exact/alternate names, values, text, structural/behavioral signatures in relevant owned source, translations (original + configured languages), shared packages; batch literal searches, targeted semantic comparison, same-file siblings. Never restrict to suspicious items. Inspect candidates AND consumers; hits ≠ evidence.
- Equivalence: purpose, I/O, types, units, lifecycle, layer, translation context, expected evolution. Count/list verified equivalents incl. new occurrence; distinguish raw hits. Distinct translation meanings/plurals/placeholders/localization needs ≠ duplicates.
- Prefer suitable existing abstraction; else smallest shared helper/constant/type/service. Preserve behavior/dependencies, avoid coupling/speculative generality/optional parameters just to deduplicate. Identify caller-specific logic.
- Respect feature/shared boundaries (shared must not depend on feature internals), placement and documentation rules.

### Smells (non-blocking unless proven defect/rule violation)

Only material, feasible, behavior-preserving changed-line refactors. Name smell + evidence + impact + exact fix + affected callers; local conventions, no over-abstraction.

- Duplicated Code → reuse/extract equivalent logic (within/across files).
- Long Method/God Component/Excessive Complexity → cohesive responsibilities, proper ownership.
- Feature Envy/Inappropriate Coupling/Leaky Abstraction → appropriate boundary.
- Data Clumps/Primitive Obsession/Mysterious Name → domain type/precise name.
- Duplicated State/Side-effect Misuse → computed state/proper ownership.
- Shotgun Surgery/Dead Code/Speculative Generality → prove needless scattered changes, newly unused code or unneeded flexibility.

## §2 Angular compatibility and practices

### Resolve version

- Per affected project: owning package.json @angular/core + pinned lockfile/resolved metadata; installed dependencies only if matching reviewed revision. CLI version/range alone ≠ exact core version. Angular dependency change → compare base/head, target version, migration scope. Unresolved → no version-specific claims; disclose material uncertainty.
- Only version/architecture/policy-compatible syntax, APIs and stability. Verify uncertain or changing guidance on demand. No forced modernization (including Angular <16), newer API ≠ defect. Migration → target requirements + impacted contracts.
- On doubt: authorized existing Angular MCP information tools (get_best_practices with owning path if supported, targeted search_documentation, list_projects if ownership unclear) → official version-matched docs/API history/tagged sources → repo rules, matching installed declarations, local docs/tests, verified code. Verify version match, group/reuse queries, respect network policy; no installs/config/upgrades/mutations or proprietary code sent externally. Unresolved material checks → limitation; continue independent checks, no invented findings.

### Review

- Prefer supported/appropriate stable standalone, signal input/output/model, built-in flow + stable tracking, inject(), OnPush, zoneless-compatible code. Respect legacy NgModules, decorator inputs/outputs, structural directives and zones where appropriate.
- Signals for local reactive state; computed for derived; linkedSignal for suitable linked writable state; effect for side effects; stable resource/httpResource/rxResource for suitable async reads. RxJS for streams/operators/cancellation/existing contracts. No RxJS removal demands, novelty-only migrations or needless synchronization.
- Actual subscription/resource leaks: appropriate teardown (takeUntilDestroyed, async pipe); finite streams may need none.
- Clear templates: no expensive computations/side effects; signal reads/simple expressions fine. Prefer host config in suitable modern code.
- Appropriate typed forms/types (stable adopted Signal Forms where supported); no unjustified any. Accessibility, stable selectors (data-testid) when required, observable interactions/loading/error/empty states where relevant.
- Behavioral tests: configured runner, established fixtures, framework/repo placement.

## §3 Mandatory test completeness (both axes)

- Inventory behaviors from spec/DoD, changed executable logic, impacted contracts incl. removed conditions/bug fixes: business rules, branches/booleans, boundaries/invalid values, success/error, transitions, interactions, async/reactive, consumer regressions. Compare individual behaviors vs base, not file/feature. Exclude trivial declarations without observable behavior, impossible/unreachable cases; explain in debug. Explicitly required new/changed public value/default = testable contract.
- EACH behavior → existing/new test file:line + substantive assertion; search unchanged suites/indirect consumers. Inspect setup, mocks, fixtures, exercised path. Empty/tautological/skipped/disabled/weakened assertions or excessive mocks ≠ evidence. Prefer observable behavior, verify regression test exercises actual bug path.
- Run impacted suites on pinned snapshot with configured runner incl. unchanged affected callers, not just changed specs. Non-Angular tests only for affected spec/contracts. Record exact commands, exit status, actual pass/fail/skip counts and status (passed/failed/blocked/not configured). Lint/type-check independently even after test failure. No installs/config edits/mutating scripts. Compare failure to base when safely available; else unknown attribution.
- Existing targeted coverage: changed executable lines/branches incl. unimported additions. Coverage ≠ assertion quality/all outcomes. Repository thresholds, no blanket 100%; justify meaningful gaps. Unavailable → behavior-to-assertion evidence + disclose.
- Classify each: covered (adequate assertion + passing relevant run), missing (impact search finds no adequate test), insufficient (assertions/mocks/cases miss behavior), failing (observed), unverified (evidence/run unavailable). Report confirmed gaps only if:
  - diff adds/changes that specific behavior or materially impacts it via contract;
  - removes/weakens existing assertion; or
  - authoritative Spec/DoD/repo rule explicitly requires test for changed feature.
  Restated unchanged expectation ≠ reportable pre-existing gap. Anchor responsible changed production/test line; diff-caused gaps need no explicit test requirement. Regression requires proven diff causation; unverified ≠ defect.
- Pure refactor: existing adequate tests suffice; inspect removed/weakened tests and unchanged affected consumers.

## §4 Refutation and calibration

- Only diff-caused findings or unmet spec/repo requirements for changed feature. Symptoms may be in unchanged callers/docs. Flag docs made stale or required updates (e.g. service/table row); ignore pre-existing gaps. Nearest relevant added/modified anchor, else separate proven material issue.
- Record failed lint/format/type-check; no inline duplicate diagnostics, except independently evidenced spec/contract defect. No personal style, unrelated defects, legitimate cross-package diffs or speculative features. No prior PR review threads.
- Refute using base, intended sibling conventions, consumers, tests/fixtures/docs. Sibling precedent ≠ automatic counter-proof. Spec requirement refutable only by authoritative clarification, not implementation consistency. Drop invalidated/unproven findings; lack of runtime/visual evidence ≠ contradiction.
- Defect/rule violation → verified contradiction/regression. Test gap → specific affected behavior + inadequate/missing assertion evidence. Improvement → concrete code + meaningful feasible refactor; smell alone non-blocking.
- Value-contract claims ("wrong format/unit/key/index vs consumer", "does not match any option", "stale doc"): before reporting, trace the **actual consumer end to end** and quote it in Justification. Never infer a contract from a same-named helper, input, constant, sibling component, doc line or test. Required chain:
  1. Find the real reader: open the template that renders/binds the value (`[options]`, `[ngModel]`, `@for`, pipes) and the exact computed/signal/function it calls; resolve every indirection (input vs local computed with similar name, parent-passed list vs own list). Several candidates with similar names → check which one the template uses.
  2. Read how that source builds `value`/`label`/key/unit (the producer of the consumer's expected domain).
  3. Compare it with what the diff writes, using the same producer/helper when it is shared. Same output → refuted.
  4. Check docs/tests/export comments for a conflicting statement; the code path actually used wins, and mismatches between doc and code are reported separately.
  If any step is unread, do not report: keep it as "unverified" or drop it.
- Dependent findings (tests, docs, helper exports, "stale doc") inherit the status of their root finding: when the root is refuted, drop all of them.
- One comment per root cause; SKILL.md §6 format/preflight; reconcile equivalent counts/locations.
