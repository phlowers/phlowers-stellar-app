# Dead Code Inventory — phlowers-stellar-app

> This file lists all dead code identified in the project. Each entry requires validation before deletion.

## Pending review

### Unused `STELLAR_JSON_ERROR_CODES.unsupportedVersion` and `section-import.stellar-json.unsupported-version`

- **Sources**: `src/adapters/section-import/stellar-json/stellar-json.constantes.ts` (`STELLAR_JSON_ERROR_CODES.unsupportedVersion`, `STELLAR_JSON_I18N_KEYS.unsupportedVersion`) and the Transloco key `section-import.stellar-json.unsupported-version` in `public/i18n/{en,fr}.json`.
- **Evidence**: `StellarJsonAdapter` no longer rejects a `.stsec` written by a newer version: it imports it without migration and shows a warning (`common.newer-file-warning`); a non numeric version is rejected with `STELLAR_JSON_INVALID_ENVELOPE`. `isSupportedEnvelopeVersion` was removed (the shared `isDataVersion` now validates the envelope version); nothing reads the error code or the key anymore.
- **Removal impact**: Remove the two constants and the key in both language files.
- **Detected on**: 2026-12-29.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `StudiesService.createStudy` `newUuid` parameter

- **Sources**: `src/app/core/services/studies/studies.service.ts` (`createStudy(study, newUuid?)`).
- **Evidence**: `StudyImportService.persistAppStudy` was the only caller passing `newUuid`; it now persists through `StudiesService.importStudy`. The two remaining callers (`createStudyFromProtoV4`, `NewStudyModalComponent`) pass a single argument, and no spec passes a second one.
- **Removal impact**: Remove the parameter and use `uuidv4()` directly.
- **Detected on**: 2026-12-29.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `isLegacyLocalizationSection`

- **Sources**: `src/app/shared/domain/helpers/geopositioning.helpers.ts` (`isLegacyLocalizationSection`) and its `describe('isLegacyLocalizationSection')` block in `geopositioning.helpers.spec.ts`.
- **Evidence**: the study import no longer guesses legacy sections from the keys: a file without envelope (or with a version below the baseline) goes through `upgradeLegacyStudy`, which always strips the geolocation; no caller is left (`rg isLegacyLocalizationSection src` finds only the definition and its spec).
- **Removal impact**: Remove the function and its spec block.
- **Detected on**: 2026-12-29.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `papoto-help.webp` image

- **Sources**: `public/img/papoto-help.webp`.
- **Evidence**: the PAPOTO help dialog now shows the localized SVG diagram `public/img/parameter-help-papoto-<fr|en>.svg` through `ParameterHelpDialogComponent` (US.MES.AID.2); `rg "papoto-help" src docs-sphinx public/i18n` finds no usage left.
- **Removal impact**: Remove the file; no code or doc reference remains.
- **Detected on**: 2026-12-08.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `LoadFormsService.deleteSpanLoad`

- **Sources**: `src/app/features/studio/loads/presentation/services/loadForms.service.ts` (`deleteSpanLoad`) and its `describe('deleteSpanLoad')` block in `loadForms.service.spec.ts`.
- **Evidence**: the load marking deletion now passes the pure helper `resetSpanLoad` (`../helpers`) as the `mutate` option of `saveTemporaryLoadDataInSection`, so that the reset is reverted when the recalculation fails; no caller is left. The method now only delegates to `resetSpanLoad`.
- **Removal impact**: Remove the method, its spec block and the unused `deleteSpanLoad` mock in `load-marking.component.spec.ts`.
- **Detected on**: 2026-12-03.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Write-only `isDirtySinceLastSave` signals (CHARGES forms)

- **Sources**: `src/app/features/studio/loads/presentation/components/cable-length-change/cable-length-change.ts`, `src/app/features/studio/loads/presentation/components/cable-span-manip/cable-span-manip.ts` (`isDirtySinceLastSave`).
- **Evidence**: the only reader was the disabling of the "Enregistrer" button, removed when "Calculer" and "Enregistrer" were merged (#1397); the signal is now only set, and read by spec assertions.
- **Removal impact**: Remove the signal, every `isDirtySinceLastSave.set(...)` call and the spec assertions on it.
- **Detected on**: 2026-11-30.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `deleteLoad` engine task

- **Sources**: `Task.deleteLoad` in `src/app/core/services/worker_python/tasks/types.ts` and `handle-task.ts`, `delete_load` in `src/app/core/services/worker_python/tasks/python-scripts/api.py`, `delete_load` and `build_loads_arrays` in `stellar-engine/src/stellar_engine/core/loads.py`.
- **Evidence**: `LoadFormsService.deleteSpanLoad` no longer runs it: the load case save that follows pushes every span load again. The task was also wrong since mechaphlowers 0.15: it re-sent the other loads' position ratios as distances in meters (moving them near their left support, often a `ConvergenceError`) and failed with virtual supports.
- **Removal impact**: Remove the task entry, its input/output types, the `api.py` wrapper and both Python functions; `delete_all_loads` in `core/loads.py` is unused too (the `api.py` wrapper calls `apply_span_loads`).
- **Detected on**: 2026-11-30.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Removed "Enregistrer" handlers and loading signals (CHARGES forms, #1397)

- **Sources**: `climate.component.ts` (`saveForm`, `isSaving`), `load-marking.component.ts` (`saveLoadCase`, `isSaving`), `cable-length-change.ts` (`saveForm`, `isCalculatingOnly`), `cable-span-manip.ts` (`saveForm`, `isCalculating`), `cable-support-manip.component.ts` (`saveForm`, `isCalculating`), all under `src/app/features/studio/loads/presentation/components/`.
- **Evidence**: plan #1397 merges "Calculer" and "Enregistrer": each form keeps one handler (the "Calculer" one) that saves the load case, and one loading signal.
- **Status**: 🗑️ REMOVED — 2026-11-30, as specified by the approved plan #1397.  

### Unused `AppComponent.setupWorker()` (startup before OIDC)

- **Source**: `src/app/app.component.ts` (`setupWorker`).
- **Evidence**: its only caller, `ngOnInit()`, was removed in PR #786 (OIDC), which moved its steps elsewhere: the database creation to `initializeApp` (`app.config.ts`), so it exists before `AuthService.initialize()`, and the worker start to `deferHeavyStartupWork()`. No template or spec references it. It still requested persistent storage before creating the database, the order that caused the authGuard race fixed in #1390, and calling it again would have replaced `StorageService.db` with a second instance.
- **Removal impact**: Remove the method, plus the `StorageService` injection and import, which only it used. The `StorageService` mocks in `app.component.spec.ts` stay; they keep the other services in that spec away from IndexedDB.
- **Detected on**: 2026-12-03.
- **Status**: 🗑️ REMOVED — 2026-12-03, validated by the user (#1390).

### Unused `formatExportMeasureDate` (field measure export)

- **Source**: `src/app/features/studio/field-measuring/presentation/field-measure-export.helpers.ts` (`formatExportMeasureDate`).
- **Evidence**: the measure date and time are merged into a single `measure.date` built by `formatExportMeasureTime`; the only remaining consumer of `formatExportMeasureDate` is its own spec block.
- **Removal impact**: Remove the function, its `describe('formatExportMeasureDate')` block and its import in `field-measure-export.helpers.spec.ts`; `isValidDate` and `zonedWallClockToDate` stay used by `formatExportMeasureTime`.
- **Detected on**: 2026-11-26.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `hasUnsavedChanges` signal (field measuring)

- **Source**: `src/app/features/studio/field-measuring/presentation/components/field-measuring/field-measuring.component.ts` (`hasUnsavedChanges`).
- **Evidence**: no template or component consumer in `src`; it is read only by about 17 assertions in `field-measuring.component.spec.ts` (the `hasUnsavedChanges` describe block and several `onSave`/`canReportOrExport` tests). The save/report gating uses `isSaved` and `hasEditedInputs` instead (PR #1357 review).
- **Removal impact**: Remove the signal, its spec assertions and the `hasUnsavedChanges` describe block; `isEqual` stays used by `hasEditedInputs`; the doc comment at line 289 references it and must be updated.
- **Detected on**: 2026-11-10.
- **Status**: 🗑️ REMOVED — 2026-11-10, validated by the user (PR #1357 review). Signal, its spec assertions and the doc-comment reference were removed; the former `hasUnsavedChanges` spec block now covers `hasEditedInputs`.

### Unused `StartLocation` interface

- **Source**: `src/app/features/study/application/services/section-import.interfaces.ts` (whole file).
- **Evidence**: the Lambert93 reprojection moved to `GeopositioningService`, which no longer needs a start location object; no consumer of `StartLocation` remains in `src`.

### Unused `truncate1Decimal` display methods

- **Sources**: `src/app/features/studio/field-measuring/presentation/components/calculus-setting/papoto/papoto.component.ts`, `src/app/features/studio/field-measuring/presentation/components/temperature-calculation/temperature-calculation.component.ts`, `src/app/features/studio/field-measuring/presentation/components/parameter-calculation-15-without-wind/parameter-calculation-15-without-wind.component.ts`.
- **Evidence**: All 14 template calls now use the `number` pipe directly; no callers of these three methods remain in `src`.
- **Removal impact**: Remove the three methods and the `truncateNumberToOneDecimal` imports in Papoto and temperature calculation. Keep the import in parameter calculation, where calculation-time truncation is still used.
- **Detected on**: 2026-10-02.
- **Status**: PENDING REVIEW; deletion requires user validation.

### `ClimateComponent.deleteCharge()`

- **Source**: `src/app/features/studio/loads/presentation/components/climate/climate.component.ts`.
- **Evidence**: The trash button calling it was removed from the climate tab template; no other caller in `src`.
- **Removal impact**: Remove the method and its `deleteCharge` spec block; check whether `AppIconComponent` and the `loads.shared.erase-load-case-aria-label` key are still used.
- **Detected on**: 2026-10-13.
- **Status**: PENDING REVIEW; deletion requires user validation.
### Previous application update system (replaced by Workbox, task P5-05)

- **Sources**:
  - `src/app/core/services/worker_update/` (whole folder: `service-worker.ts`, `service-worker.interfaces.ts`,
    `service-worker.spec.ts`, `worker_update.service.ts`, `worker_update.service.spec.ts`,
    `worker_update.service.helpers.ts`, `worker_update.service.helpers.spec.ts`, `worker_update.service.constantes.ts`,
    `tsconfig.json`).
  - `tsconfig.worker.json`: NOT dead (correction 2026-10-12) — `angular.json` uses it as `webWorkerTsConfig` for
    the application Web Workers; only its `include` (old service worker) and `outDir` were replaced.
  - `package.json`: script `build:service-worker` (no longer called by `build`).
  - `.gitignore` lines 49-50 (`public/service-worker.js`, `public/service-worker.interfaces.js`) and
    `eslint.config.js` ignore `public/service-worker.js`: outputs of the old script. The local generated files
    `public/service-worker.js` / `public/service-worker.interfaces.js` are still copied into `dist/` by `ng build`
    (the first is overwritten by `build:sw`, the second is excluded from the precache).
  - `public/i18n/{en,fr}.json`: `shared.update-service.*` (10 keys, only used by `worker_update.service.ts`).
  - `src/app/features/admin/presentation/pages/admin/admin.ts`: fields `updateAvailable` and `newVersion` (never
    read, leftovers of the old admin update flow) and their assertions in `admin.spec.ts`.
- **Evidence**: no file outside `src/app/core/services/worker_update/` imports it any more (checked on 2026-10-12:
  `grep -rln worker_update src --include=*.ts` only lists the folder itself); the Workbox service worker
  (`src/sw/`, `scripts/build-service-worker.mjs`) and `AppUpdateService` replace it (tasks P3 to P5-04).
- **Keep**: `scripts/create_assets_list_for_service_worker.py` and `dist/assets_list.json` (hypothesis H8: still
  needed by workstations on the old system to reach the Workbox version; removal is backlog item BL-01).
- **Removal impact**: delete the files and lines above; `npm run lint-check`, `npm run test` and `npm run build`
  must stay green; no runtime behavior change.
- **Detected on**: 2026-10-12.
- **Status**: 🗑️ REMOVED — 2026-10-12, validated by the user (task P5-05).

### `buildCantonSupportOptions()`

- **Source**: `src/app/features/studio/field-measuring/presentation/components/calculus-setting/tangent-aiming-support/tangent-aiming-support.helpers.ts`.
- **Evidence**: Replaced by `buildSpanSupportOptions()` (selector limited to the span supports); no caller and no spec in `src` (PR #1299 review).
- **Removal impact**: Remove the function; `formatSupportNumber` stays used by `buildSpanSupportOptions`.
- **Detected on**: 2026-10-21.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `compute_errors` — `stellar-engine/src/stellar_engine/data/geography.py`

- **Source**: `stellar-engine/src/stellar_engine/data/geography.py` (`compute_errors`).
- **Evidence**: `import_lambert_and_validate` now uses `validate_gps_positions` (`positionErrorMeter`) instead of `compute_errors` (`meanGpsDiffMeter`); no caller remains in `stellar-engine/src` or `src/app/core/services/worker_python`. Only its own unit tests in `stellar-engine/test/data/test_geography.py` still use it.
- **Removal impact**: Remove the function and its tests in `test_geography.py`. The TypeScript side already uses `positionErrorMeter` (`meanGpsDiffMeter` is gone from `tasks/types.ts`).
- **Detected on**: 2026-10-29.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `Task.importLambert` — worker task `import_lambert`

- **Source**: `src/app/core/services/worker_python/tasks/types.ts` (`Task.importLambert` enum member and its `TaskInputs`/`TaskOutputs` entries), `src/app/core/services/worker_python/tasks/handle-task.ts` (registration), Python `import_lambert` in `stellar-engine/src/stellar_engine/data/geography.py` and its bridge in `src/app/core/services/worker_python/tasks/python-scripts/api.py`.
- **Evidence**: `GeopositioningService.applyLambert93` (ARCHI-06) now performs a single `Task.importLambertAndValidate` call; the bootstrap call to `Task.importLambert` was removed. No other TypeScript caller remains in `src`.
- **Removal impact**: Remove the enum member, its inputs/outputs and the `handle-task.ts` entry; check that `import_lambert` is not used by another Python caller or test before removing it from `geography.py` and `api.py`.
- **Detected on**: 2026-10-29.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused geopositioning helpers `getFootGps`, `computeFootGps`, `sectionToCrs` (ARCHI-05)

- **Sources**: `src/app/core/services/geopositioning/geopositioning.service.ts` (methods `getFootGps`, `computeFootGps`, `sectionToCrs`), `src/app/shared/domain/helpers/geopositioning.helpers.ts` (helper `getFootGps`, used only by the service method).
- **Evidence**: a repository search excluding `*.spec.ts` finds no production caller of these members; only their specs call them.
- **Removal impact**: Delete the three service methods and the helper; delete their tests in `geopositioning.service.spec.ts` (`computeFootGps`, `sectionToCrs`, `getFootGps` blocks) and in `geopositioning.helpers.spec.ts`; delete the matching rows in `docs-sphinx/source/en/user_docs/developer_guide/geographic_system.md` and `docs-sphinx/source/fr/user_docs/developer_guide/geographic_system.md`.
- **Detected on**: 2026-10-29.
- **Status**: PENDING REVIEW; deletion requires user validation.

### Unused `_Errors.estimation_minimum_not_reached` — `stellar-engine/src/stellar_engine/entities/errors.py`

- **Source**: `stellar-engine/src/stellar_engine/entities/errors.py` (`estimation_minimum_not_reached`).
- **Evidence**: `estimate_minimum_distance_wind` now delegates to the mechaphlowers closest-point `estimate_wind` and no longer scans the wind pressure; no caller remains in `stellar-engine/src` or its tests.
- **Removal impact**: Remove the method; no i18n key depends on it.
- **Detected on**: 2026-11-20.
- **Status**: PENDING REVIEW; deletion requires user validation.

## Legend
- **📍 Source**: file and line number
- **🔍 Evidence**: why it is considered dead
- **⚠️ Confidence**: HIGH (certain), MEDIUM (likely), LOW (needs verification)

---

## 1. LoggedLayoutComponent — `currentRoute` + `ngOnInit()`

| | |
|---|---|
| 📍 Source | `src/app/shared/components/layout/logged-layout/logged-layout.component.ts` lines 25, 28-32 |
| Code | `currentRoute = window.location.pathname;` + `ngOnInit()` with `router.events.subscribe()` updating `this.currentRoute = event.url` |
| 🔍 Evidence | `currentRoute` is not referenced anywhere in the template (`logged-layout.component.html`). No other reference in the codebase outside this file. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the property, the `ngOnInit` method, the `OnInit` interface, and the now-unused `NavigationEnd`, `filter` imports |
| ✅ Validated | 🗑️ REMOVED (Phase 6) — 2026-03-13 |

---

## 2. StudioPageComponent — `spanData` + `supportData`

| | |
|---|---|
| 📍 Source | `src/app/features/studio/core/presentation/pages/studio-page/studio-page.component.ts` lines 106-116 |
| Code | `spanData = [{ label: 'Span 1-2', ... }, ...]` and `supportData = [{ label: 'Support 1', ... }, ...]` |
| 🔍 Evidence | No reference in `studio-page.component.html`. Mock data never consumed. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the 2 properties (11 lines) |
| ✅ Validated | 🗑️ REMOVED (Phase 6) — 2026-03-13 |

---

## 3. StudioPageComponent — `subscription` (type Dexie.Subscription)

| | |
|---|---|
| 📍 Source | `src/app/features/studio/core/presentation/pages/studio-page/studio-page.component.ts` line 75 |
| Code | `subscription: Subscription | null = null;` — used in `ngOnInit()` and `ngOnDestroy()` to manage the lifecycle of a Dexie subscription |
| 🔍 Evidence | NOT dead code — internal lifecycle management. Not referenced in the template but required. |
| ⚠️ Confidence | **NOT DEAD** — do not remove |
| ✅ Validated | N/A |

---

*Last updated: 2026-04-20 — Remove dead saveUser login flow*

---

## 4. AppComponent — `saveUser()` + `submitted` signal (removed login flow)

| | |
|---|---|
| 📍 Source | `src/app/app.component.ts` lines 134-145 (`saveUser`), line 57 (`submitted`) |
| Code | `saveUser()` method referencing `this.form`, `this.userService`, `this.userDialog` — none of which existed on the component. `submitted` signal only used inside `saveUser()`. |
| 🔍 Evidence | Build errors (TS2339). Test at line 165 confirmed: "should not have userDialog or saveUser (login flow removed)". No references in template. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed method, signal, and related dead tests (user dialog, email validation, saveUser calls). |
| ✅ Validated | 🗑️ REMOVED — 2026-04-20 |

---

## 5. `ServerStatus` — `core/services/news/news.service.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/news/news.service.ts` |
| Code | `export enum ServerStatus { LOADING, ONLINE, OFFLINE }` |
| 🔍 Evidence | Duplicate of `ServerStatus` in `online.service.ts`, never imported by any file |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Enum removed during DDD migration |
| ✅ Validated | 🗑️ REMOVED (Phase 3A) |

---

## 6. `ServerStatus` — `core/services/changelog/changelog.service.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/changelog/changelog.service.ts` |
| Code | `export enum ServerStatus { LOADING, ONLINE, OFFLINE }` |
| 🔍 Evidence | Duplicate of `ServerStatus` in `online.service.ts`, never imported by any file |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Enum removed during DDD migration |
| ✅ Validated | 🗑️ REMOVED (Phase 3A) |

---

## 7. Stale UI component files after DDD migration

### `FieldMeasuringComponent` — `ui/pages/studio/toolbar-dialog/field-measuring/field-measuring.component.ts`

| | |
|---|---|
| 📍 Source | `src/app/features/studio/field-measuring/presentation/components/field-measuring/field-measuring.component.ts` (stale copy — already migrated) |
| 🔍 Evidence | Stale copy after migration to `features/studio/field-measuring/presentation/components/field-measuring/`. Missing `.html` and `.scss` template files. Not imported by any file. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Delete file — the real component lives in `features/` |
| Status | 🗑️ REMOVED (Phase 3D) — file no longer exists |

### `InitComponent` — `ui/pages/studio/toolbar-dialog/field-measuring/components/init/init.component.ts`

| | |
|---|---|
| 📍 Source | `src/app/features/studio/field-measuring/presentation/components/init/init.component.ts` (stale copy — already migrated) |
| 🔍 Evidence | Stale copy after migration to `features/studio/field-measuring/presentation/components/init/`. Missing `.html` and `.scss` template files. Not imported by any file. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Delete file — the real component lives in `features/` |
| Status | 🗑️ REMOVED (Phase 3D) — file no longer exists |

---

## 8. Re-export bridge `obstacles.service.ts` — `core/services/obstacles/`

| | |
|---|---|
| 📍 Source | `src/app/core/services/obstacles/obstacles.service.ts` |
| Code | Re-export bridge to `@features/studio/obstacles/infrastructure/services/obstacles.service` |
| 🔍 Evidence | 0 consumers — all imports migrate directly to `@features/studio/obstacles/` |
| ⚠️ Confidence | **HIGH** |
| ✅ Validated | 🗑️ REMOVED (Phase 6) — 2026-03-13 |

---

## 9. Re-export bridge `index.ts` — `core/infrastructure/`

| | |
|---|---|
| 📍 Source | `src/app/core/infrastructure/index.ts` |
| Code | Re-export bridge to `@infrastructure/` |
| 🔍 Evidence | 0 production consumers — only `plan.md` mentions it |
| ⚠️ Confidence | **HIGH** |
| ✅ Validated | 🗑️ REMOVED (Phase 6) — 2026-03-13 |

---

## Accepted Technical Debt — Cross-Feature Imports (Phase 8, Step E)

### `ToolbarDialogService` + `ToolbarDialogComponent` — `study` → `studio`

| | |
|---|---|
| 📍 Source | `src/app/features/study/presentation/components/sections-tab/sectionsTab.component.ts` lines 25-26 |
| Code | `import { ToolbarDialogService }` and `import { ToolbarDialogComponent }` from `@features/studio/toolbar/` |
| 🔍 Reason | `ToolbarDialogService` has hard dependencies on 5 studio-specific components (`FieldMeasuringComponent`, `InitComponent`, `L0SumComponent`, `VhlAndGuyingComponent`, `LoadsTableComponent`). Moving to `core/` or `shared/` would create `core → features` violations. |
| ⚠️ Status | **⏳ ACCEPTED DEBT** — 2 violations remaining out of 71 original |
| Resolution | Requires decoupling `ToolbarDialogService` from concrete components via `InjectionToken` or a registry pattern. |
| Detected on | 2026-03-16 |

---

## 10. `jest.config.ts` — root file

| | |
|---|---|
| 📍 Source | `jest.config.ts` (project root) |
| Code | Full Jest configuration file (`JestConfigWithTsJest`) |
| 🔍 Evidence | Project uses Vitest as test runner (`vitest.config.ts`, `npm run test` → `vitest run`). Jest config is unused. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Delete `jest.config.ts` and `fileTransformer.js` (Jest-specific transform) |
| Status | ⏳ PENDING REVIEW |
| Detected on | 2026-03-18 |

---

## 11. `recheckSpanLoads` — `src/app/features/studio/loads/presentation/helpers.ts`

- **Type**: function
- **Reason**: `loadForms.service.ts` now imports `recheckSpanLoads` from `@shared/domain/helpers/span-loads.helpers` (the improved, immutable version). The local `helpers.ts` export is never imported anywhere. Note: `emptySpanLoad` from the same file IS still used by `load-marking.component.ts`.
- **Detected on**: 2026-04-13
- **Status**: ⏳ PENDING REVIEW

---

## 12. `clearPersistedFormData()` — `src/app/features/studio/loads/presentation/services/cableModifications.service.ts`
- **Type**: method
- **Reason**: No-op placeholder with no body. Called by `CableLengthChangeComponent.deleteForm()` but has no observable side effects. Component-level tests already verify the call sites; no meaningful unit test can be written for the service method itself until a real implementation is added.
- **Detected on**: 2026-04-13
- **Status**: ⏳ PENDING REVIEW

---

## 13. `loadObstacle` / `patchFormFromObstacle` / `findObstacle` — `src/app/core/services/obstacles-form/obstaclesForm.service.ts`
| Code | Public `loadObstacle(uuid)` + private helpers `patchFormFromObstacle` and `findObstacle` |
| 🔍 Evidence | `loadObstacle` is never called from any component or service — only referenced in its own spec file. Its logic partially duplicates `setExistingObstacle`. The two private helpers are only reachable via `loadObstacle`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove `loadObstacle`, `patchFormFromObstacle`, `findSupportForObstacle`, and `findObstacle` (~30 lines) and their spec coverage |
| Status | ⏳ PENDING REVIEW |
| Detected on | 2026-03-26 |

---

## 14. `recheckSpanLoads` — `src/app/features/studio/loads/presentation/helpers.ts`

| | |
|---|---|
| 📍 Source | `src/app/features/studio/loads/presentation/helpers.ts` |
| **Type** | function |
| 🔍 Evidence | Removed in PR `feat/694/base-form--cable-span-manipulation` as unused/duplicate. No remaining references in the codebase after removal. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Function deleted from `helpers.ts`; confirm no callers exist before closing the PR |
| Status | ⏳ PENDING REVIEW |
| Detected on | 2026-04-13 |

---

## 15. `deleteLoad()` — `src/app/features/studio/loads/presentation/services/loadForms.service.ts`

- **Type**: method
- **Reason**: After the fix for bug #526, `deleteCharge()` in `load-marking.component.ts` no longer calls `deleteLoad()`. No other caller exists in the codebase.
- **Detected on**: 2026-04-14
- **Status**: ✅ REINSTATED — 2026-06-24 — Now called by `ClimateComponent.deleteCharge()` to fix loadcase deletion not refreshing the plot.

---

## 16. `getCachedAppVersion` + `areVersionsEqual` + `getOrMigrateAppVersionCacheEntry` + `LEGACY_APP_VERSION_CACHE_KEY` — `core/services/worker_update/service-worker.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/service-worker.ts` |
| Code | Private functions `getCachedAppVersion()`, `areVersionsEqual()`, `getOrMigrateAppVersionCacheEntry()`, and constant `LEGACY_APP_VERSION_CACHE_KEY` |
| 🔍 Evidence | All were only used by the V1 activate logic removed in V2 (OIDC migration). No remaining callers. Also removed unused `AppVersion` type import. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed ~50 lines of dead code and the legacy cache migration path. |
| ✅ Validated | 🗑️ REMOVED — 2026-04-02 |

---

## 17. `postMessageToAllClients` — `core/services/worker_update/service-worker.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/service-worker.ts` |
| Code | `async function postMessageToAllClients(message, payload)` |
| 🔍 Evidence | Only used by the removed V1 activate logic (`activateWhenAppInstalled`, `activateWhenAppNotInstalled`). No remaining callers after V2 migration. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed ~10 lines. |
| ✅ Validated | 🗑️ REMOVED — 2026-04-02 |

---

## 18. `checkIfAppInstalled` — `core/services/worker_update/service-worker.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/service-worker.ts` |
| Code | `export async function checkIfAppInstalled()` |
| 🔍 Evidence | Exported function never called in production code. Only referenced in `service-worker.spec.ts`. Was part of V1 activate logic. In V2, the update check is driven by `UpdateService.checkForUpdateOnce()` which reads cache directly via `getCurrentVersion()`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove ~5 lines + update spec to remove corresponding tests. |
| Status | ✅ INTERNALIZED — export removed, function kept private, tests removed (2026-04-03) |
| Detected on | 2026-04-02 |

---

## 19. Duplicate `install_complete` message — `installApp()` in `service-worker.ts` (BUG FIX)

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/service-worker.ts` |
| Code | `installApp()` contained `clients.matchAll()` + `client.postMessage({ message: 'install_complete' })` |
| 🔍 Evidence | `handleMessage()` already sends `install_complete` to `event.source` after `installApp()` returns. The internal broadcast in `installApp()` caused duplicate messages to the triggering client. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed ~8 lines of duplicate client notification from `installApp()`. `handleMessage()` is now the single source of client notification. |
| ✅ Validated | 🐛 FIXED — 2026-04-02 |

---

## 20. Free-positioning legacy implementations (superseded by unified free-positioning engine)

| | |
|---|---|
| 📍 Source | `src/app/features/studio/core/presentation/components/free-positioning/free-positioning.component.ts` (+ `.html`/`.scss`/`.spec.ts`) only |
| Code | Legacy `FreePositioningComponent`, `getAnnotations()` annotation-based marker generation in obstacle/floor/distance |
| 🔍 Evidence | Replaced by `app-free-positioning-plot` unified engine with `FreePositioningDataService` and thin wrappers (`app-obstacle-free-positioning`, `app-floor-free-positioning`, `app-distance-free-positioning`, `app-loads-free-positioning`). |
| ⚠️ Confidence | **HIGH** |
| ⚠️ Do NOT delete | `free-positioning.interfaces.ts`, `free-positioning.constantes.ts`, `free-positioning.helpers.ts`, and `free-positioning-traces.helpers.ts` (+ their specs) in the same folder are **still live** — they are the canonical shared primitives re-exported by `free-positioning-plot.*` and consumed by `FreePositioningDataService`. Only the legacy `free-positioning.component.*` files may be removed. |
| Removal impact | Delete legacy `FreePositioningComponent` files (component/template/style/spec) once unified engine is fully validated. |
| Status | ⏳ PENDING REVIEW — 2026-09-11 |

---

## 21. `lodash.isEqual` import — `core/services/worker_update/worker_update.service.ts` (CLEANUP)

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/worker_update.service.ts` |
| Code | `import { isEqual } from 'lodash'` used for comparing two `AppVersion` objects (3 string fields) |
| 🔍 Evidence | Deep equality via lodash is unnecessary for a flat object with 3 string properties. Replaced with a dedicated `areVersionsEqual()` method. Reduces bundle size by removing the lodash dependency from this service. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Replaced with inline `areVersionsEqual()` — 3 string comparisons. |
| ✅ Validated | 🔧 REPLACED — 2026-04-02 |

---

## 22. `isFirstUseOffline` signal — `core/services/auth/auth.service.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/auth/auth.service.ts` |
| Code | `readonly isFirstUseOffline = signal(false);` |
| 🔍 Evidence | Signal defined in AuthService but never consumed by any component, template, or other service. Only referenced in `auth.service.spec.ts`. No UI ever reads this signal. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed signal and simplified `initialize()` (no longer sets the flag on first-use offline). Simplified OIDC+PKCE auth simplification. |
| ✅ Validated | 🗑️ REMOVED — 2026-04-03 |

---

## 23. `OidcClaims` type alias — `core/services/auth/auth.service.ts` (CLEANUP)

| | |
|---|---|
| 📍 Source | `src/app/core/services/auth/auth.service.ts` |
| Code | `export type OidcClaims = Required<Pick<User, 'email'>> & Pick<User, 'sub' \| 'given_name' \| 'family_name' \| 'roles'>;` |
| 🔍 Evidence | Overly complex type-level gymnastics (`Required<Pick<>>`) for what is a simple flat interface with 5 fields. Replaced with a plain `interface OidcClaims { email: string; sub?: string; ... }` — clearer and self-contained. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Replaced type alias with explicit interface — no behavioral change. |
| ✅ Validated | 🔧 REPLACED — 2026-04-03 |

---

## 24. `checkIfAppInstalled` — `core/services/worker_update/service-worker.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/service-worker.ts` |
| Code | `async function checkIfAppInstalled()` — checks for `app_version` entry in cache |
| 🔍 Evidence | Was previously exported, internalized in Phase 6 but kept "for testability". No runtime caller, no test references it. Dead code with no justification to keep. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed function entirely. No callers affected. |
| ✅ Validated | 🗑️ REMOVED — 2026-04-03 |

---

## 25. `noCacheHeaders` function — `core/services/worker_update/service-worker.ts` (CLEANUP)

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/service-worker.ts` |
| Code | `const noCacheHeaders = () => { ... }` — arrow function recreating `Headers` object on every call |
| 🔍 Evidence | Unnecessary allocation per fetch call. Replaced with immutable `NO_CACHE_INIT` constant — same semantics, zero overhead. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Replaced with `const NO_CACHE_INIT: RequestInit` constant. |
| ✅ Validated | 🔧 REPLACED — 2026-04-03 |

---

## 26. `export type { AppVersion }` re-export — `core/services/worker_update/worker_update.service.ts` (CLEANUP)

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/worker_update.service.ts` line 8 |
| Code | `export type { AppVersion } from './service-worker.interfaces';` |
| 🔍 Evidence | `AppVersion` is only used internally within `worker_update.service.ts` (local type annotations). No other file in the codebase imports `AppVersion` from this service. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Changed to a plain `import type` — no external consumers affected. |
| ✅ Validated | 🔧 REPLACED — 2026-04-03 |

---

## 27. `createUser()` + `validateEmail()` + `user$` + `userSubject` — `core/services/user/user.service.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/user/user.service.ts` |
| Code | `async createUser(user)`, `const validateEmail`, `private readonly userSubject`, `public user$`, constructor `ready$.subscribe(...)` |
| 🔍 Evidence | `createUser()` had no runtime callers (only in tests). `user$` was consumed only by TopbarComponent, which now reads `AuthService.currentUser` signal directly. `validateEmail` was only used inside `createUser`. The `ready$` subscription in the constructor was an unmanaged leak. AuthService is the canonical write path for the `users` table. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed `createUser`, `validateEmail`, `userSubject`, `user$`, constructor subscription, and `BehaviorSubject`/`Observable` imports. UserService simplified to read-only `getUser()`. TopbarComponent now uses `AuthService.currentUser` signal. |
| ✅ Validated | 🗑️ REMOVED — 2026-04-03 |

---

## 28. `mockCurrentVersion` + `mockLatestVersion` dev constants — `core/services/worker_update/worker_update.service.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/worker_update/worker_update.service.ts` lines 10-20 |
| Code | `const mockCurrentVersion` and `const mockLatestVersion` used to initialize signals in `isDevMode()` |
| 🔍 Evidence | Dev-only mock versions with hardcoded hashes (`0000...`, `1111...`) always caused `needUpdate=true` in dev mode. This created confusing false-positive update prompts during development. Signals now start as `null` in all modes, consistent with production behavior. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed both constants, removed `isDevMode` and `environment` imports. Signals initialized to `null`. |
| ✅ Validated | 🗑️ REMOVED — 2026-04-03 |

---

## 29. `buildSupportNameFilterTables` + `getUniqueSortedSupportNamesFromAttachments` — `supportsTable/helpers.ts`

| | |
|---|---|
| 📍 Source | `src/app/features/study/presentation/components/sections-tab/newSectionModal/manualSection/supportsTable/helpers.ts` |
| Code | `getUniqueSortedSupportNamesFromAttachments()` and `buildSupportNameFilterTables()` |
| 🔍 Evidence | Replaced by `AttachmentService.distinctSupportNames$` which uses Dexie `uniqueKeys()` index-level query instead of loading all entities. No remaining consumers after refactor. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Removed both functions + `CatalogAttachment` import. Perf improvement: ~3s → ~100ms for support name dropdown. |
| ✅ Validated | 🗑️ REMOVED — 2026-05-19 |


---

## 30. Legacy attachments flat-table API — `AttachmentService` + `catAttachments`

| | |
|---|---|
| 📍 Source | `src/app/shared/catalog/services/attachment.service.ts` (pre-V6 refactor), `src/app/infrastructure/database/schemas/catalog-attachment.schema.ts`, `src/app/shared/catalog/services/attachment.helpers.ts::mapAttachmentCsvToEntities` |
| Code | `getAttachments()` + `allAttachments$` exposed by `AttachmentService`, along with the `parseCsvAndStore` + `replaceTableData(catAttachments)` pipeline. The `mapAttachmentCsvToEntities` helper (flat shape) is still exported temporarily for backward compatibility. The Dexie `catAttachments` table is removed in V6 (replaced by `catSupportAttachments` grouped by `support_name`). The `CATALOG_ATTACHMENT_SCHEMA` schema is now only referenced by the historical V1–V5 versions of `AppDatabase`. |
| 🔍 Evidence | No external consumer references `getAttachments()`/`allAttachments$` anymore after switching to streaming via Web Worker (`attachment-import.worker.ts`). The flat mapping is only used by legacy tests (compat helper). The `Papa.parse complete` + flat `bulkAdd` pipeline caused a ~278 MB memory peak for a 25 MB CSV. |
| ⚠️ Confidence | **MEDIUM** (`getAttachments`/`allAttachments$` ⇒ HIGH; full removal of the `CATALOG_ATTACHMENT_SCHEMA` symbol and of the `catAttachments!: Table<...>` declaration is not possible while V1–V5 versions remain in `AppDatabase`) |
| Removal impact | Remove `getAttachments()`, `allAttachments$`, and the `mapAttachmentCsvToEntities` helper (and its spec) after a release without regression. Keep `CATALOG_ATTACHMENT_SCHEMA` and the `catAttachments` declaration for the Dexie migration. |
| ✅ Validated | ⏳ PENDING — proposed on 2026-06-02 |


---

## 31. Legacy `attachment-import.worker` (attachment-only Web Worker)

| | |
|---|---|
| 📍 Source | `src/app/shared/catalog/services/attachment-import.worker.ts`, `attachment-import.worker.interfaces.ts`, `attachment-import.worker.spec.ts` |
| Code | Worker dedicated solely to `attachments.csv` (request/response types `AttachmentImportWorkerRequest`/`AttachmentImportWorkerResponse`, function `runImport`). |
| 🔍 Evidence | Replaced by the generic pipeline `src/app/shared/catalog/csv-import/` (engine + worker + client + 6 configs) that shares PapaParse + IndexedDB streaming across all 6 catalog CSVs. `AttachmentService.importFromFile()` now delegates to `CsvImportClientService.importCsv('attachments')`. No remaining consumers. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | 3 files removed. Code shared across the 6 catalogs (cables/chains/lines/maintenance/obstacles/attachments). |
| ✅ Validated | 🗑️ REMOVED — CSV pipeline consolidation |

---

## 32. `obstacle_type_rte.csv` (legacy obstacle CSV catalog)

| | |
|---|---|
| 📍 Source | `public/data/obstacle_type_rte.csv` |
| Code | 3-column CSV (`obstacle_type;obstacle_type_name;details`) historically imported by `ObstaclesService.importFromFile()`. |
| 🔍 Evidence | Superseded by `public/data/obstacle_configuration.json` which carries the same 3 fields plus per-obstacle `redZone`/`conformity`, regulatory rules, conformity distances, wind zones and scalar config. The CSV file is no longer fetched by any worker config (`obstacles.config.ts` now points at `obstacle_configuration.json`). |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Delete the CSV file. The Python asset-hash script ignores extensions other than `.csv`/`.json` automatically. |
| ✅ Validated | ⏳ PENDING — proposed on 2026-06-05 |

---

## 33. `ObstacleTypeCsvDto` interface

| | |
|---|---|
| 📍 Source | `src/app/infrastructure/dto/obstacle-type-csv.dto.ts`, re-export in `src/app/infrastructure/dto/index.ts` line 14 |
| Code | `export interface ObstacleTypeCsvDto { obstacle_type, obstacle_type_name, details }` |
| 🔍 Evidence | Only consumed by the legacy CSV-based `obstacles.config.ts` and its spec file. After the JSON pivot, the obstacle import path uses `ObstacleConfigurationJsonDto` (co-located in `configs/obstacles.config.interfaces.ts`). The DTO and its re-export become orphan. The spec file `obstacles.config.spec.ts` is rewritten in Phase 5 to drop the import. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Delete `obstacle-type-csv.dto.ts` and remove the re-export line in `infrastructure/dto/index.ts`. |
| ✅ Validated | ⏳ PENDING — proposed on 2026-06-05 |

---

## 34. `applyObstacleOutputToLitData` + obstacle rendering from registration tasks

| | |
|---|---|
| 📍 Source | `obstaclesForm.service.ts` (method removed), `plot.service.ts` (syncedOutput usage removed), `loadForms.service.ts` (syncedOutput usage removed) |
| Code | `applyObstacleOutputToLitData(obstacleOutput)` — merged `ObstacleOutput.obstacles` into `litData` after `addBulkObstacles`/`addSingleObstacle`/`syncObstacles` calls |
| 🔍 Evidence | Obstacle registration tasks (`addBulkObstacles`, `addSingleObstacle`, `deleteObstacle`, `clearObstacles`) now return `undefined` — they only register in the engine. Obstacle 3D rendering coordinates are obtained via `refreshProjection` instead. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Already removed. `ObstacleOutput` interface kept for `refreshProjection` output. |
| ✅ Validated | 🗑️ REMOVED — 2026-06-17 |

---

## 35. `integerValidator` — `src/app/shared/components/initial-condition-modal/initialConditionModal.helpers.ts`

| | |
|---|---|
| 📍 Source | `src/app/shared/components/initial-condition-modal/initialConditionModal.helpers.ts` lines 3-11 |
| Code | `export function integerValidator(control): ValidationErrors \| null { ... }` — duplicates the now-shared `maxDecimalsValidator(0)` from `@shared/helpers/numberValidators.ts` |
| 🔍 Evidence | Found while unifying number-input validators (branch `778-efforts-values-must-be-limited-to-one-decimal`). Only reference outside its own file is `initialConditionModal.helpers.spec.ts`, which tests the function itself — no production component imports or uses it. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the function + its dedicated spec `describe('integerValidator', ...)` block |
| ✅ Validated | ⏳ Pending review |

---

## 36. `shared.initial-condition-modal.whole-number-required` i18n key

| | |
|---|---|
| 📍 Source | `public/i18n/en.json` / `public/i18n/fr.json` (`shared.initial-condition-modal` namespace) |
| Code | `"whole-number-required": "Whole number required"` (en) / French equivalent |
| 🔍 Evidence | Was displayed for `base_temperature`/`min_temperature`/`max_wind_pressure` decimal errors in `initialConditionModal.component.html`; replaced by the unified `common.max-decimals-error` message during the number-input validators/messages unification. No remaining template reference found. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the key from both `en.json` and `fr.json` once confirmed unused elsewhere |
| ✅ Validated | ⏳ Pending review |

---

## 37. `studio.hanging-table.max-two-decimals-error` + `studio.hanging-table.integer-error` i18n keys

| | |
|---|---|
| 📍 Source | `public/i18n/en.json` / `public/i18n/fr.json` (`studio.hanging-table` namespace) |
| Code | `"max-two-decimals-error": "Maximum 2 decimal places"`, `"integer-error": "Value must be a whole number"` (en) + French equivalents |
| 🔍 Evidence | Were displayed by `hanging-table.component.ts`'s `getLowestTempError()`/`getComputingStepError()` methods; replaced by the unified `common.max-decimals-error` message during the number-input validators/messages unification. No remaining reference found in `src/app`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove both keys from `en.json` and `fr.json` once confirmed unused elsewhere |
| ✅ Validated | ⏳ Pending review |

---

## 38. `FreePositioningComponent` (legacy monolith) — `core/presentation/components/free-positioning/free-positioning.component.ts`

| | |
|---|---|
| 📍 Source | `src/app/features/studio/core/presentation/components/free-positioning/free-positioning.component.ts` |
| Code | `export class FreePositioningComponent` (selector `app-free-positioning`) |
| 🔍 Evidence | Replaced by the centralized `FreePositioningPlotComponent` + 4 per-tab wrappers (obstacle/floor/loads/distance) when the free-positioning refactor merge was completed. No longer imported by `studio-page.component.ts` nor referenced in any template; only its own spec still references it. Note: the co-located `free-positioning.interfaces.ts` (`FreePositioningSource`) is still used by `PlotOptionsService` and `FreePositioningToggleComponent`, so keep the interfaces file. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Delete `free-positioning.component.ts` + `.html` + `.scss` + `.spec.ts` (and possibly `free-positioning-traces.helpers.ts` / `free-positioning.constantes.ts` if unused by the new plot). Keep `free-positioning.interfaces.ts`. |
| ✅ Validated | ⏳ Pending review |
| Detected on | 2026-09-16 |

---

## 39. `LoadFormsService.activeSpanSupportUuid` (write-only) — `loads/presentation/services/loadForms.service.ts`

| | |
|---|---|
| 📍 Source | `src/app/features/studio/loads/presentation/services/loadForms.service.ts` line 29 |
| Code | `readonly activeSpanSupportUuid = signal<string | null>(null);` |
| 🔍 Evidence | Its only reader was `getActiveSpanIndex()`, which now reads the frozen span snapshot from `PlotOptionsService.frozenSpan()` (free-positioning no longer reacts to the tab's span field). The signal is now only written by `load-marking.component.ts` and never read in production code. |
| ⚠️ Confidence | **MEDIUM** |
| Removal impact | Remove the signal + its `.set()` call in `load-marking.component.ts` and related spec mocks. |
| ✅ Validated | ⏳ Pending review |
| Detected on | 2026-09-16 |
## 40. `maintenance_center_names` + `regional_maintenance_center_names` — `Section` model (SIG.144) — ✅ RESOLVED

| | |
|---|---|
| 📍 Source | `src/app/shared/domain/models/section.model.ts` — `maintenance_center_names: string[] \| undefined;` and `regional_maintenance_center_names: string[] \| undefined;` |
| Code | Was populated in `section-import.service.ts`'s `mapExternalSectionToSection()` from `CM_DESIGNATION`/`GMR_DESIGNATION` (as single-element arrays), alongside the scalar `cm_adr`/`gmr_adr` fields populated from the exact same source designations. |
| 🔍 Evidence | The "Normalisation du modèle Section — CM/GMR/EEL + LIAISON/BRANCHE" plan removed these two redundant array fields entirely (along with the never-populated `cm_idr`/`gmr_idr`/`eel_idr` fields), renaming the scalar fields to `cm_designation`/`gmr_designation`/`eel_designation`. A Dexie V10 data-only migration (`app-database.versions.ts`) deletes these keys from persisted `Section` records on existing studies. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Done — all production code and specs updated to the new scalar `cm_designation`/`gmr_designation`/`eel_designation` fields. |
| ✅ Validated | ✅ Done — `npx tsc --noEmit`, targeted `vitest` suites, and `app-database.spec.ts` V10 migration tests all pass. |

---

## 41. `FieldMeasure.diffuseSolarFlux` + `diffuseDirectSolarFlux` (ticket 842)

| | |
|---|---|
| 📍 Source | `src/app/shared/domain/models/field-measure.model.ts` — `diffuseSolarFlux: number` and `diffuseDirectSolarFlux: number` (hardcoded to `123`/`246` in `createInitialMeasureData`, `presentation/helpers.ts`) |
| Code | Never read anywhere outside their own initialization; the "Mesure de terrain" JSON export (ticket 842, `field-measure-export.helpers.ts`) maps `temperatureCalculation.solarFlux.diffuse`/`.direct` from the similarly-named `diffusedSolarFlux`/`directSolarFlux` fields instead. |
| 🔍 Evidence | Grep across `field-measuring/**` shows `diffuseSolarFlux`/`diffuseDirectSolarFlux` only ever assigned (constant values), never consumed in any computed/template/export mapping. `diffusedSolarFlux`/`directSolarFlux`/`diffusedPlusDirectSolarFlux` are the fields actually wired to the UI and the new export. |
| ⚠️ Confidence | **MEDIUM** — naming is close enough to `diffusedSolarFlux`/`directSolarFlux` that this may be a leftover from an earlier refactor; needs confirmation before removal since it's part of the `FieldMeasure` persisted model (Dexie). |
| Removal impact | Potential follow-up: drop the two fields from `FieldMeasure` and `createInitialMeasureData` — out of scope for ticket 842 (export-only work), logged here for future cleanup. |
| ✅ Validated | ⏳ Pending review |

---

## 42. `flattenSupportManipulations` — `loads-data-report.helpers.ts` (ticket 863)

| | |
|---|---|
| 📍 Source | `src/app/features/studio/toolbar/presentation/services/loads-data-report/loads-data-report.helpers.ts` lines 18-54 |
| Code | `export function flattenSupportManipulations(manipulations, resolveSupportLabel, resolveTypeLabel, resolveAnchoringLabel): SupportManipReportRow[]` |
| 🔍 Evidence | Exported but never imported: a repository-wide search for `flattenSupportManipulations` returns only its own declaration. The same flattening logic (`manip1` + optional `manip2`, display index only on the first line) is reimplemented inline in `LoadsTableComponent.supportManipRows`, which is the code path actually feeding the PDF report. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the function and the imports it alone required (`CableSupportManipulation`, `SupportAnchoringType`, `SupportManipType`, `SupportManipReportRow`). No behavioral change: the report keeps using the component's inline flattening. |
| ✅ Validated | 🗑️ REMOVED — dead on arrival, never wired |

---

## 43. `RuleClimaticCondition.set_wind_pressure` — `stellar-engine/src/stellar_engine/core/conformity/scenarios.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/scenarios.py` (`RuleClimaticCondition.set_wind_pressure`) |
| Code | `def set_wind_pressure(self, wind_pressure: float)` |
| 🔍 Evidence | No caller in `stellar-engine/src` or `stellar-engine/test`; wind pressure is resolved at construction time (`wind_zone_pressure`) and by `apply_wind_minus`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the method only. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 44. `ConformityResult.compute_table_result` — `stellar-engine/src/stellar_engine/core/conformity/compute.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/compute.py` (`ConformityResult.compute_table_result`) |
| Code | `def compute_table_result(self, points_list: list) -> None: pass` |
| 🔍 Evidence | Empty body (`pass`) and no caller. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the method only. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 45. `ConformityTableResult.set_conformity_point` + `current_conformity_point` — `stellar-engine/src/stellar_engine/core/conformity/compute.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/compute.py` (`ConformityTableResult.set_conformity_point`) |
| Code | `def set_conformity_point(self, conformity_point)` assigning the undeclared attribute `current_conformity_point` |
| 🔍 Evidence | `get_conformity` no longer calls it: compliance is now computed from `scenario_compliances` over every scenario. `current_conformity_point` is no longer read. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the method; no other change. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 46. `ConformityTableResult.add_scenario_compliance` + `scenario_compliances` — `stellar-engine/src/stellar_engine/core/conformity/compute.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/compute.py` (`ConformityTableResult`), call in `simulation.py` (`get_conformity`) |
| Code | `scenario_compliances: list[bool]` and `add_scenario_compliance(distance, conformity_point, security_distance)` |
| 🔍 Evidence | Encoded the old rule (every scenario's u/v projection > distance to comply). `conformity_compliance_status` is now derived from `overhang_compliance_altitude` / `lateral_compliance_line_axis_distance` per conformity plot. The 5 related unit tests in `test_conformity_compute.py` were replaced. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Field, method, call and 5 obsolete unit tests removed. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-07 |

---

## 47. `ConformityTableResult.set_target_state` + `set_distance` — `stellar-engine/src/stellar_engine/core/conformity/compute.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/compute.py` (`ConformityTableResult.set_target_state`, `ConformityTableResult.set_distance`) |
| Code | `set_target_state(point, conformity_point)` (temperature / wind pressure of the `lateral` and `overhang` scenarios only) and `set_distance(distance, conformity_point)` (minimal distance from `distance_projection_u` / `distance_projection_v`) |
| 🔍 Evidence | `get_conformity` now calls `set_closest_point`, which fills `*Temperature`, `*WindPressure` and `*MinimalDistance` from the point closest to the obstacle (lateral side = lateral + lateral_inverse + intermediate). No other caller. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove both methods; the `DistanceResult` import becomes unused and must be removed too. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 48. `ConformityResult.add_zone_3d_point` — `stellar-engine/src/stellar_engine/core/conformity/compute.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/compute.py` (`ConformityResult.add_zone_3d_point`) |
| Code | `def add_zone_3d_point(self, rule_type, point, radius)` projecting a 3D point then calling `add_zone_2d_point` |
| 🔍 Evidence | No caller in `stellar-engine/src` or `stellar-engine/test`; `get_conformity` projects the point itself and calls `add_zone_2d_point`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the method only. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 49. `ConformityTableResult.overhang_compliance_line_axis_distance` — `stellar-engine/src/stellar_engine/core/conformity/compute.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/compute.py` (`ConformityTableResult.overhang_compliance_line_axis_distance`) |
| Code | `@property def overhang_compliance_line_axis_distance(self)` |
| 🔍 Evidence | Not serialized by `TableResultWriter` and no caller. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the property only. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 50. `Point2D.from_array` + `TableResultWriter.__init__` — `stellar-engine/src/stellar_engine/core/conformity/compute.py`, `stellar-engine/src/stellar_engine/entities/conformity.py`

| | |
|---|---|
| 📍 Source | `Point2D.from_array` (`compute.py`), `TableResultWriter.__init__` (`entities/conformity.py`) |
| Code | `Point2D.from_array(arr)` and `TableResultWriter.__init__(self, result)` storing `self.result` |
| 🔍 Evidence | No caller: `Point2D` is always built from coordinates and `TableResultWriter.write` is a static method that never reads `self.result`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove both methods; no other change. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 51. `to_dict` of the conformity inputs — `stellar-engine/src/stellar_engine/entities/conformity.py`, `stellar-engine/src/stellar_engine/core/conformity/scenarios.py`

| | |
|---|---|
| 📍 Source | `TensionRules.to_dict`, `RuleDistanceInput.to_dict`, `ConformityParametersInput.to_dict` (`entities/conformity.py`); `RuleClimaticCondition.to_dict`, `ClimaticPoint.to_dict` (`scenarios.py`) |
| Code | `def to_dict(self) -> dict` serializing the parsed inputs back to dictionaries |
| 🔍 Evidence | Inputs are only parsed (`from_dict`); no caller serializes them in `stellar-engine/src` or `stellar-engine/test`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the five methods; no other change. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |

---

## 52. `Scenario.to_dict` + `TargetState.to_dict` — `stellar-engine/src/stellar_engine/core/conformity/scenarios.py`

| | |
|---|---|
| 📍 Source | `stellar-engine/src/stellar_engine/core/conformity/scenarios.py` (`Scenario.to_dict`, `TargetState.to_dict`) |
| Code | `def to_dict(self) -> dict` serializing a scenario and its target state |
| 🔍 Evidence | Only caller was a `logger.debug` dump in `get_conformity`, replaced by lazy `%s` formatting of the scenario in `ScenarioRunner.run`. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove both methods; no other change. |
| ✅ Validated | 🗑️ REMOVED — validated in plan review — 2026-10-08 |
## 53. `app-assets-candidate-*` cache cleanup — `features/admin/presentation/pages/admin/admin.ts`

| | |
|---|---|
| 📍 Source | `src/app/features/admin/presentation/pages/admin/admin.ts` line 161 (`resetApp()`), covered by `admin.spec.ts` lines 276 and 299 |
| Code | `name.startsWith('app-assets-candidate-')` in the cache deletion filter |
| 🔍 Evidence | The service worker no longer creates `app-assets-candidate-*` caches: every version is cached under `app-assets-v-<git_hash>` (`cacheNameForVersion` in `service-worker.ts`). Only leftovers from very old installs could still match. |
| ⚠️ Confidence | **MEDIUM** — harmless to keep; removing it would leave such leftovers on very old installs |
| Removal impact | Remove the condition and the `app-assets-candidate-xyz789` fixture/assertion in `admin.spec.ts` |
| ✅ Validated | ⏳ Pending review |

---

## 54. `topbar.constantes.ts` — `shared/components/layout/topbar`

| | |
|---|---|
| 📍 Source | `src/app/shared/components/layout/topbar/topbar.constantes.ts` |
| Code | `OFFLINE_STATUS_ICONS`, `OFFLINE_STATUS_WARNING_KINDS` |
| 🔍 Evidence | Only consumed by the top bar offline indicator, removed when the offline status moved to the home page card. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Delete the file. Icons `cloud_done`, `cloud_sync`, `network_check`, `sd_card_alert`, `cloud_off` may become unused in `PossibleIconNames`. |
| ✅ Validated | ⏳ Pending review |

---

## 55. `OnlineService.serverOnline$` health probe — `core/services/online/online.service.ts`

| | |
|---|---|
| 📍 Source | `src/app/core/services/online/online.service.ts` (constructor probe, `serverOnline$`, `ServerStatus`) |
| Code | `GET environment.apiUrl` with 2 s timeout, result published on `serverOnline$` |
| 🔍 Evidence | The home card was the only consumer of `serverOnline$`; it now relies on `online$` and the offline readiness state. There is no backend, so the probe always fails. `online$` is still used by news, changelog, admin and home. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the probe, `serverOnline$`, `ServerStatus`, the `HttpClient` dependency and matching tests in `online.service.spec.ts`; `environment.apiUrl` / `API_URL` become unused. |
| ✅ Validated | ⏳ Pending review |

---

## 56. Cable adjustment `SUPPORT_OPTIONS` + `common.left` / `common.right` i18n keys

| | |
|---|---|
| 📍 Source | `src/app/features/studio/cable-adjustment/domain/cable-adjustment.constantes.ts` (`SUPPORT_OPTIONS`), `cable-adjustment.interfaces.ts` (`CableAdjustmentSupportOption`), `public/i18n/en.json` / `fr.json` (`common.left`, `common.right`) |
| Code | Static "Left / Right" support list |
| 🔍 Evidence | The support list now uses `PlotSpanService.getSupportOptions` (support numbers). Besides the cable adjustment spec translations, no `src` file references `common.left` / `common.right` anymore. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the constant, the interface, the two i18n keys and the matching entries in the cable adjustment spec translations. |
| ✅ Validated | ⏳ Pending review |

---

## 57. Tangent aiming `baselineInputs` (calculate button baseline)

| | |
|---|---|
| 📍 Source | `src/app/features/studio/field-measuring/presentation/components/calculus-setting/tangent-aiming-common/tangent-aiming-form.base.ts` (`baselineInputs`) |
| Code | Signal storing the displayed inputs as of the last calculation |
| 🔍 Evidence | `canCalculate` no longer compares the inputs with this baseline (the calculate button is enabled whenever the form is valid); the signal is now only written, never read. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove the signal and its three writes (constructor effects, `calculate()`); `displayedInputs` stays used by the calculation context key. |
| ✅ Validated | ⏳ Pending review |

---

## 58. `FieldMeasuringComponent.isTangentAimingMethod` and `hasComputedOutputs`

| | |
|---|---|
| 📍 Source | `src/app/features/studio/field-measuring/presentation/components/field-measuring/field-measuring.component.ts` (`isTangentAimingMethod`, `hasComputedOutputs`) |
| Code | Two public computed signals telling whether a tangent aiming method is selected and whether the measure has a result |
| 🔍 Evidence | No template or other source file reads them since the Report / Export buttons use `canReportOrExport()`; only their own specs do. |
| ⚠️ Confidence | **HIGH** |
| Removal impact | Remove both computed signals and their spec cases in `field-measuring.component.spec.ts`. |
| ✅ Validated | ⏳ Pending review |
