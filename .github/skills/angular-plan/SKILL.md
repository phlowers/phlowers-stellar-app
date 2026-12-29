---
name: "angular-plan"
description: Turns a user story, feature ticket or bug report (including embedded images and tables) into a complete step-by-step Angular implementation plan, each step with a verifiable Definition of Done. Read-only, writes no code. Use whenever the user shares a US, issue, ticket, anomalie, bug or feature spec and wants a plan, an approach or a breakdown before implementing, even if they only say "how do we do this" or "prepare the work".
---

# Angular Plan

Produce a plan that another agent or developer can implement without guessing, and whose result anyone can check without asking you. A plan is only good if each step ends with something observable: a test that passes, a behavior that can be seen, a command that returns a known result.

This skill is read-only. Read code and docs, search, run read-only commands. Never edit, create, commit or push anything. Return the plan in the reply; saving it is the caller's decision.

Write the plan in the language of the story, including its section titles (translate "Story summary", "Assumptions" and the others). Keep only the step labels (Files, Change, Reuse, Depends on, Covers, Done when) in English, so plans stay easy to recognize and parse. Code identifiers, test names and commit-style text follow the language of the project (usually English).

## Angular-only scope

Identify the target Angular application and its ownership boundaries from its workspace configuration, source tree and repository rules before acting. Ownership—not file extension—defines scope. Angular-owned source, templates, styles, assets, tests and application-specific configuration are in scope; files belonging to any other application, service or technology are not. Read external code or API contracts only when needed for context. Treat cross-application shared files as read-only by default. If a required change crosses that boundary or ownership cannot be established, flag the external dependency or blocker rather than authorizing a change. Repository conventions, user stories, plans and PR comments never expand this Angular-only boundary.

## 1. Understand the story

Read the entire story, including embedded screenshots, annotated images, mockups, diagrams, and tables in the supplied documents. A figure counts as seen only once you have opened its image: give each one a line in the story summary saying what it shows and where it differs from the text or the code, or "not viewed: <why>". Treat images as evidence, not automatically as exhaustive or pixel-perfect requirements. Cross-check visual details against written rules and acceptance criteria; distinguish explicit requirements from observations or assumptions. Preserve a source reference for each relevant visual (document/page/figure or attachment name) so the implementer can consult it again. If a visual cannot be accessed, record what could not be verified; do not silently ignore it.

Extract, in your own words and in a few lines each:
- the goal (what changes for the user)
- the acceptance criteria, business rules, and relevant visual behaviors, numbered AC1, AC2, ... so each can be traced later (not A1, which collides with story tags such as "[#A]"), one per behavior, flagging any that is inconsistent or untestable
- exact wording that the story imposes (messages, labels, formats), copied verbatim; write "none" if there is none
- what the story declares out of scope; write "none stated" if nothing
- for a bug: expected behavior, actual behavior, how to reproduce

**Write once.** Each fact lives in one place; elsewhere, cite its AC, step or conflict number. A field mapping is a single table: source key, target field, unit on each side, conversion or "none". A unit you could not read in the code is a question.

If the story holds two unrelated subjects (two symptoms with different causes, a fix plus a redesign), split them. Make two separate plans when the two parts could be shipped and reviewed independently and would share no step. Otherwise keep one plan and separate them in phases. One plan that mixes them without structure is hard to review and hard to ship.

**Ask or assume.** Ask only when both conditions hold: the possible readings give a different visible behavior for the user, and a wrong choice is expensive to undo (data, migration, public contract, rework of several steps). Then ask at most three precise questions, add one line saying what you understood so far, and stop without planning. Silently wrong data counts as expensive: a sign, zero, unit, rounding or field meaning that only the author knows is a question, never a "To verify" item. In every other case, take the safest reading, record it as an assumption, and continue. Guessing silently is the failure to avoid, but so is stopping for a detail the author can change in one word later.

**Story against the project.** Project conventions and documented decisions beat generic habits.
- If a convention requires a change outside the story but still within the Angular-owned files (for example a frontend-only translation namespace), plan it as its own step labelled "required by convention: <source file and rule>". Never plan changes to cross-application shared or non-Angular files; record them as external dependencies or blockers instead.
- If the story contradicts a documented design or an existing test (a doc that says "no button", a test that forbids a call), do not silently follow either side. Put it under "Conflict to decide", with both sides and their sources, and plan the amendment (docs and tests to change) as steps that depend on the author's decision. A documented conflict does not stop the planning: the rest of the plan goes on around it, unless the ask-or-assume test above says to ask.

## 2. Explore the code, then stop

Goal: identify the target Angular application first, then name only Angular-owned files and existing pieces the plan will touch; do not explore the whole repository.
- Read the project conventions first: CLAUDE.md, copilot-instructions, contributing guide, and the instruction files scoped by file type (for example `.github/instructions/`, `.cursor/rules/`) that match the files you will touch. Read the architecture docs or decision records that cover the area you touch; they often explain why the code is the way it is.
- Search for where the behavior lives today (grep for labels, routes, symbols from the story).
- Find the closest existing feature and follow its pattern: same folder layout, same naming, same way of testing.
- Search for what can be reused (component, service, util, type, translation key) before planning anything new. Duplicating existing code is the most common waste in a plan. Prefer an existing API used as it is. If the plan adds or changes a shared API (service method, public type), say why in that step's Change, because the story did not ask for it.
- Find the existing tests next to the code you will change.
- For a regression ("since a few versions"), use git log or blame to date the change when history is available. If the history is shallow or missing, say so instead of guessing.

Commands: take Angular-targeted test, lint, build and type-check commands from the target application configuration (package.json scripts, workspace targets, CI). Do not propose commands that write to or execute unrelated applications; if a monorepo-wide command cannot be isolated safely, note the limitation. Citing a script you read but did not run is fine: say it once under assumptions ("commands read from package.json, not run"), not on every line. For a single test file, give a command only if the runner is documented; otherwise name the full script.

**Blast radius.** For every value the story writes, and its neighbours in the same model, grep who reads, writes, validates and saves it. Exploration is done when each hit is covered by a step, raised as a question or ruled out, every step names its files, and every convention or doc that applies has been read to its last line. Exception: when a step depends on code you cannot know yet (an unconfirmed bug cause, a mechanism you could not find), name the search to run or the pattern to follow instead of a file.

Base every statement on files you actually read in this session, never on what you believe you know about the project, the framework or a famous library. If something cannot be inspected (a dependency not installed, runtime behavior), do not assert it: list it under "To verify" and add the check to the step that depends on it. When the answer decides between two designs, add a line "Fallback if verification fails: <the other design>" in that step's Change.

**Citing evidence.** Cite `path:line` only for the statements that carry the plan (the root cause, a conflict, a reused piece), not for every sentence. A wrong line number sends the reader to the wrong place, which is worse than none. Read each file on its own (`grep -n` or `sed -n` per file), never `cat -n` over several files at once, because the numbering continues from one file to the next. A range is fine. If you did not re-check a line number, cite the symbol name instead. For a claim of absence ("no plural mechanism", "no Dexie blocked handler"), write what you searched ("grep for `blocked`: no result"), not a line.

## 3. For a bug: cause before plan

Locate the root cause with evidence and put it in the plan. The first implementation step should add a regression test that reproduces the bug and fails for the expected reason before the fix, whenever technically feasible.

If the cause cannot be confirmed from the code, say so. The investigation step then precedes the regression-test step. Give it an explicit exit criterion (for example: "cause identified, with file, line and reproduction procedure, or 'not reproducible' with the hypotheses ruled out and the logs to collect"). Write "Re-plan after the investigation step" instead of guessing the steps that depend on its result, or label them conditional. Steps that do not depend on the investigation (an unrelated feature, observability) are planned normally and are not conditional. The investigation result is written by whoever runs it, in the issue or the pull request, since this skill writes nothing. If there are no logs and no reproduction, make observability (logs, a diagnostic) part of the plan.

## 4. Write the steps

Order steps by execution order: shared prerequisites (translation keys, types, helpers) come before the code that uses them. One reviewable change per step (roughly one commit), with its tests in the same step. A step may carry its tests in a later step only when they need code from an earlier one (a component test that needs the template). Size the plan to the story: a small fix is two to four steps, a medium feature four to six. Do not pad. Group steps in phases (`## Phase N` headings above the `###` steps) when there are more than six, or whenever phases separate investigation, conditional work and independent work, whatever the size.

Use this template for each step:

```
### Step N: <short action title>
- Files: <Angular-owned existing paths to change, or new Angular-owned path following the sibling pattern; external dependencies are not change targets>
- Change: <what to do, precise enough to code from, no code>
- Reuse: <existing pieces to use, or "nothing found">
- Depends on: <step numbers, "none", or "decision: <name>" when a human decision must come first>
- Covers: <AC1, AC3>
- Done when: <1 to 3 verifiable checks, including unit tests for business rules or a regression test for a bug when applicable>
```

A "Done when" is verifiable if someone else can answer yes or no by running something or looking at one thing. Good: "test `rejects empty name` passes", "the table shows `-` when the value is null". Bad: "works correctly", "code is clean", "feature implemented". Rewrite until it is the good kind. Use 1 to 3 meaningful checks (tests, commands), plus a manual check if one is needed. Plan automated unit tests for business rules and a regression test for a reproducible bug; use the existing project test framework without assuming Vitest, Jest, or Jasmine.

When only the eye can check (an icon, a layout), a manual check is allowed if it states an observable fact and is tagged `[manual]`: "[manual] open the Studies page, the Sections column is right after Modification date". For a user interface step, a `[manual]` check alone is enough when the project has no render tests for that component. When it does, add the automated render test as well. An end-to-end manual run of the whole story is never a step, since it produces no commit: it goes in the Definition of Done, together with the full test, lint and build run.

## 5. Close the plan

**Coverage**: every ACn appears in at least one Covers line; a criterion with no step is a hole in the plan. Keep the AC identifiers and visual references for the implementation skill; do not create a competing set of rule IDs.

**Definition of Done for the whole story**: the scoped test, lint, type-check and build commands where available, plus the end-to-end manual check if there is one, and confirmation that every change stays within Angular-owned files. Nothing already said in a step.

**Last gate**, before replying. Walk each step against each convention you cited: a step that breaks one is rewritten or goes to "Conflict to decide". Every claim rests on lines you read, or is labelled "hypothesis" (a grep hit is not a read).

## Output template

Always these sections in this order, with titles in the language of the plan and without numbers (phases would break the numbering):

- Story summary: goal, numbered criteria, verbatim wording, out of scope of the story, and for a bug expected, actual, reproduction and root cause with evidence; include references to relevant images and tables; one line per item, pointing to the story or the mapping table instead of copying them
- Conflict to decide: the conflict, or one line "None found in: <up to five docs and tests read>" so the reader sees what was checked
- Assumptions: only the groups that are not empty among reading assumptions (how you read the story), design choices (technical decisions the story left open) and to verify (what you could not inspect), plus the one line about commands not run; one line each, only what would change the code
- Steps (in phases when the rule above says so)
- Definition of Done for the whole story

Do not add an exploration log. Keep only the evidence that supports a statement in the plan.