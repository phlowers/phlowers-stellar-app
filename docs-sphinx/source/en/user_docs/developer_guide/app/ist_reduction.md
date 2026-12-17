# IST reduction — technical design

The **IST reduction** tool of the **Tools** page computes the reduced IST of a cable for the winter,
the intermediate season and the summer, from the conditions observed during a visit (US.OUT.IST). It
needs no study. The form lives in a modal of the Tools page and sends its values to a stateless engine
task. **The calculation is not implemented yet**: the task is a TypeScript mock. For the user-facing
behaviour, see {doc}`../../user_guide/ist_reduction`. The tool is modelled on
{doc}`wind_conversion`.

---

## Key files at a glance

Paths are relative to `src/app/`, except `public/`, relative to the repository root.

| File | Purpose |
|---|---|
| `features/tools/presentation/pages/tools/tools.component.html` | Modal of the Tools page: shows the form for the `ist-reduction` tool |
| `features/tools/presentation/components/ist-reduction/ist-reduction.component.ts` | Form, catalog lists, calculation, results, comment counter |
| `features/tools/presentation/components/ist-reduction/ist-reduction.constantes.ts` | Bounds and decimals of the fields, defaults, seasons, display format of the results |
| `features/tools/presentation/components/ist-reduction/ist-reduction.interfaces.ts` | Types of the form, the options and the results |
| `features/tools/presentation/components/ist-reduction/ist-reduction.helpers.ts` | `toIstInputs()`, `toUniqueSortedOptions()`, `createSeasonForm()` |
| `features/tools/presentation/tools-shared.constantes.ts`, `tools-shared.interfaces.ts`, `tools-shared.helpers.ts` | `COMMENT_MAX_LENGTH`, `NumberLimits`, `lockForm()` (locks the form during the calculation without emitting an event) and `createCommentControl()`, shared with the wind tool |
| `shared/helpers/formErrors.signals.ts` | `toNumberInputErrorSignal()`: error of a number input once edited or touched |
| `shared/helpers/numberValidators.ts` | `createNumberControl()`: required number control with bounds and decimals |
| `core/services/worker_python/tasks/types.ts` | `Task.calculateReducedIst`, its input and output |
| `core/services/worker_python/tasks/handle-task.ts` | The mock (`mockedTasks`) |

---

## The task

`Task.calculateReducedIst` is stateless: it reads no study.

| Input (`CalculateReducedIstInput`) | Unit / values |
|---|---|
| `cable` | Full catalog cable (`CatalogCable`) |
| `measuredIntensity` | A, current during the visit, in a single cable |
| `measuredTemperatureDifference` | °C (the form field is `measuredTemperatureDelta`) |
| `maxConductorTemperature` | °C, thermal limit of the equipment (the form field is `thermalLimit`) |
| `windSpeed` | m/s, perpendicular to the cable, one value for the three seasons |
| `ambientTemperatureWinter`, `ambientTemperatureIntermediate`, `ambientTemperatureSummer` | °C |
| `solarIrradianceWinter`, `solarIrradianceIntermediate`, `solarIrradianceSummer` | W/m² |

The contract is flat, as defined by the Python team. `toIstInputs` maps the per-season sub-forms of the
form onto it.

The link and the LIT are optional context for the user: they are **not** sent to the engine.

| Output (`CalculateReducedIstOutput`) | Unit |
|---|---|
| `istReductionWinter`, `istReductionIntermediate`, `istReductionSummer` | A, raw values |

No unit conversion is done in TypeScript. `toIstReductionResult` maps the flat output onto the per-season
`IstReductionResult` of the component. The component rounds the results to the integer for display
only (`DecimalPipe`, `1.0-0`) and keeps the raw values. A non-null `error`, a missing result, an
unknown cable or a rejected promise shows a generic error notification, logs through `LoggerService`,
and keeps the results hidden.

### The mock

`handleTask()` answers a task of `mockedTasks` without calling Pyodide, and logs
`Task … : MOCK answer, no Python function executed`. The answer is `1234.56` (winter), `1000.4`
(intermediate season) and `800.6` (summer): distinct and non-integer, to detect a season inversion
and to exercise the display rounding. The results frame shows a warning (`results-placeholder-warning`)
so that users do not take these constants for engineering limits.

### Replacing the mock

The Python team develops the "intensity limitation of thermohl" function of the thermal engine. Once
it is delivered:

1. Align the contract above with its signature, units and errors; adjust the input and output types.
2. In `stellar-engine`, add `stellar_engine/tools/reduced_ist.py` calling the thermal engine for each
   season, with its tests (a business reference case is needed).
3. Add `calculate_reduced_ist(js_inputs)` to `tasks/python-scripts/api.py`, decorated with
   `@debug_log` like its neighbours.
4. In `handle-task.ts`, remove the task from `mockedTasks` and from the `MockedTask` type, and register
   it in `tasks` with the name of the Python function.
5. Rebuild the wheel with `npm run set-up-mechaphlowers:engine-only` (`uv` on the `PATH`), and remove
   "The mock" and the provisional-calculation notes from the documentation. Also remove the
   `results-placeholder-warning` warning from the results frame, its i18n keys (`en.json`, `fr.json`)
   and its spec.

---

## The form

`IstReductionComponent` is a typed reactive form. The cable, the link and the LIT come from the
catalog (`CablesService.getCables()`, `LinesService.getLines()`), loaded once when the tool opens,
deduplicated and sorted by `toUniqueSortedOptions()`. Nothing is selected by default in these lists.

| Field | Control | Rule | Default |
|---|---|---|---|
| Cable name | `p-select` with filter | `Validators.required`, from the catalog | none |
| Link - ADR | `p-select` with filter, clearable | optional, unique `link_adr` | none |
| LIT - ADR | `p-select` with filter, clearable | optional, unique `lit_adr` | none |
| STH report: current | `createNumberControl(0, 4000, 0)` | integer, 0 to 4000 | none |
| STH report: temperature delta | `createNumberControl(-300, 300, 2)` | at most 2 decimals | none |
| Thermal limit | `createNumberControl` without bound, 2 decimals | required | 100 |
| Wind perpendicular to the cable | `createNumberControl(0, 20, 1)` | at most 1 decimal | 0.6 |
| Winter outdoor temperature | `createNumberControl(0, 250, 2)` | at most 2 decimals | 10 |
| Intermediate season / summer outdoor temperature | `createNumberControl(-50, 99, 0)` | integer | 20 / 30 |
| Solar flux, per season | `createNumberControl(0, 1500, 0)` | integer | 400 / 600 / 30 |

The limits and defaults live in the `.constantes.ts` file. The user story gives no bound for the
thermal limit. The summer solar flux default (30) is the one of the user story, which differs from
the mock-up (800): it is a constant, to confirm with the business owner.

### Calculate

`canCalculate` is true when the form is valid, the selected cable exists in the catalog, no
calculation is running, **and the Python worker is ready** (`WorkerPythonService.ready$`): a task
posted to the worker before it listens is never answered and ends in a timeout.

`calculate()` loads the full cable with `CablesService.getCable()`, builds the input with
`toIstInputs()` (which returns `null` when a field is empty), then calls `runTask`. During the call,
the form is disabled without emitting events (so the results are not reset) and the button shows its
loading state.

### Results

- The **Results** frame only exists after a successful calculation.
- Any change of the form hides it again: the results only match the inputs they were calculated from.
- The three values (winter, intermediate season, summer) are read-only, rounded to the integer, in A.
- The **comment** is a separate `FormControl`, outside the form: typing it does not hide the results.
  It is limited to 1000 characters (`Validators.maxLength`), and the counter is a signal of its length.
- The **Report** button is always disabled in this US.
- A `<output aria-live="polite">` announces the three values to screen readers.

---

## Tests

| Spec | Covers |
|---|---|
| `ist-reduction.component.spec.ts` | Defaults, bounds and decimals, catalog lists, optional link and LIT, **Calculate** enabling (fields and worker), the `runTask` call, seasons not inverted, display rounding, error and rejection, results hidden on change, comment counter, report button |
| `ist-reduction.helpers.spec.ts` | `toIstInputs()` and `toUniqueSortedOptions()` |
| `tools.component.spec.ts` | The form opens for `ist-reduction` |
| `tasks/handle-task.spec.ts` | The mocked answer of the task, without any Python call |
