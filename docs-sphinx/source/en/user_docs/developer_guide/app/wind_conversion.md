# Wind speed / pressure conversion — technical design

The **Wind speed / pressure conversion** tool of the **Tools** page converts a gust measured by
Météo France in open country into the "engineering" wind speed and the pressure on the cables
(US.OUT.VEN). It needs no study. The form lives in a modal of the Tools page and sends its values to
a stateless engine task. **The calculation is not implemented yet**: the task is a TypeScript mock
that always answers 8.1 m/s and 90 Pa. For the user-facing behaviour, see
{doc}`../../user_guide/wind_conversion`.

---

## Key files at a glance

Paths are relative to `src/app/`, except `public/`, relative to the repository root.

| File | Purpose |
|---|---|
| `features/tools/presentation/pages/tools/tools.component.html` | Modal of the Tools page: shows the form of the `wind-pressure` and `ist-reduction` tools, a "coming soon" text for the others. Closes with the cross or **Escape** only |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.component.ts` | Form, calculation, results, comment counter, active language of the diagram |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.constantes.ts` | Bounds and decimals of the fields, option lists, defaults, display formats, diagram per language, Météo France URL |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.interfaces.ts` | Types of the form, the options and the results |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.helpers.ts` | `getWindDiagramSrc()` and `toWindPressureInputs()` |
| `shared/helpers/formErrors.signals.ts` | `toNumberInputErrorSignal()`: error of a number input once edited or touched |
| `shared/helpers/numberValidators.ts` | `createNumberControl()`: required number control with bounds and decimals |
| `core/services/worker_python/tasks/types.ts` | `Task.convertWindSpeedToPressure`, its input and output |
| `core/services/worker_python/tasks/handle-task.ts` | The mock (`mockedTasks`) |
| `public/img/convert-wind_v2.svg`, `convert-wind_v2.en.svg` | Static diagram, French and English texts |

---

## The task

`Task.convertWindSpeedToPressure` is stateless: it reads no study, like `Task.getWindIncidence`.

| Input (`ConvertWindSpeedToPressureInput`) | Unit / values |
|---|---|
| `gustSpeed` | km/h |
| `windIncidence` | °, 90 = perpendicular to the cable |
| `terrainRoughness` | `'0'`, `'II'`, `'IIIa'`, `'IIIb'` or `'IV'` |
| `supportHeight` | m |
| `constructionVoltage` | `'225-400'` or `'63-90'` |
| `forceCoefficient` | `'strong'` (storm winds) or `'weak'` (working conditions) |

| Output (`ConvertWindSpeedToPressureOutput`) | Unit |
|---|---|
| `engineeringSpeed` | m/s, averaged over 10 minutes in open country |
| `cablePressure` | Pa |

The outputs are raw: the component rounds them for display only (speed 1 decimal, pressure no
decimal) and never clamps them. A non-null `error`, or a rejected promise, shows a generic error
notification, logs through `LoggerService`, and keeps the results hidden.

### The mock

`handleTask()` answers a task of `mockedTasks` without calling Pyodide, and logs
`Task … : MOCK answer, no Python function executed`. The worker still has to be loaded to answer:
the mock runs inside it.

### Replacing the mock

1. In `stellar-engine`, add `stellar_engine/tools/wind_conversion.py` with the formula and its tests,
   modelled on `stellar-engine/test/tools/test_temperature.py`.
2. Add `convert_wind_speed_to_pressure(js_inputs)` to `tasks/python-scripts/api.py`, decorated with
   `@debug_log` like its neighbours, calling that function.
3. In `handle-task.ts`, remove the task from `mockedTasks` and from the `MockedTask` type, and register
   it in `tasks` with the name of the Python function.
4. Rebuild the wheel with `npm run set-up-mechaphlowers:engine-only` (`uv` on the `PATH`).

The types, the worker and the component do not change.

A reference case comes from the legacy application: gust 45 km/h, incidence 90°, roughness II,
support height 50 m, 225 / 400 KV, weak winds (the "work" box unchecked) gives 8.1 m/s and 90 Pa.
The mock-up values (100 km/h → 8.1 m/s) do not match it and must not be used as an oracle.

---

## The form

`WindPressureConversionComponent` is a reactive form of 6 required fields. Nothing is selected or
typed by default, except the construction voltage (`225-400`) and the force coefficient (`weak`).

| Field | Control | Rule |
|---|---|---|
| Gust | `createNumberControl(0, 300, 0)` | integer between 0 and 300 |
| Incidence | `createNumberControl(0, 90, 0)` | integer between 0 and 90 |
| Roughness | `Validators.required` + `p-select` | 5 values, none selected |
| Support height | `createNumberControl(0, 200, 2)` | between 0 and 200, at most 2 decimals |
| Construction voltage | `p-selectbutton`, `allowEmpty=false` | `225-400` by default |
| Force coefficient | `p-selectbutton`, `allowEmpty=false` | `weak` by default |

The limits and defaults live in the `.constantes.ts` file; the error messages come from
`getRequiredNumberInputErrorParams()` through `toNumberInputErrorSignal()`, shared with the
estimation tabs.

### Calculate

`canCalculate` is true when the form is valid, `toWindPressureInputs()` finds no empty field, no
calculation is running, **and the Python worker is ready** (`WorkerPythonService.ready$`). The last
condition matters because the tool opens outside a study, possibly right after the application
starts: a task posted to the worker before it listens is never answered and ends in a 30 s timeout.

During the call, the form is disabled without emitting events (so the results are not reset), and the
button shows its loading state.

### Results

- The **Results** frame only exists after a successful calculation.
- Any change of the form hides it again: the results only match the inputs they were calculated from.
- The **comment** is a separate `FormControl`, outside the form: typing it does not hide the results.
  It is limited to 1000 characters (`maxlength` and `Validators.maxLength`), and the counter is a
  signal of its value.
- The **Report** button is always disabled in this US. It sits in the Results frame.
- A `<output aria-live="polite">`, always in the page, announces the results to screen readers.

### Diagram

The diagram is a static `<img>`, identical whatever the incidence. `getWindDiagramSrc(lang)` picks
the French file for `fr` and the English one for any other language. The language is the active
Transloco language (`langChanges$`), not `navigator.language`: the application never reads the
browser language, the user's choice is the one in the application configuration.

:::{note}
`ng serve` does not see files added to `public/` after it started: the image then answers 404 with
the `index.html` page, and shows as empty. Restart the dev server after adding an image.
:::

### Météo France link

The link above the gust field is fixed (`METEO_FRANCE_URL`) and opens in a new tab
(`rel="noopener noreferrer"`). It cannot carry the form values: Météo France pages are addressed by
place, which the form does not ask for.

---

## Tests

| Spec | Covers |
|---|---|
| `wind-pressure-conversion.component.spec.ts` | Defaults, bounds and decimals, **Calculate** enabling (fields and worker), the `runTask` call, display rounding, error and rejection, results hidden on change, comment counter, report button, diagram per language |
| `wind-pressure-conversion.helpers.spec.ts` | `getWindDiagramSrc()` and `toWindPressureInputs()` |
| `tools.component.spec.ts` | The form opens for `wind-pressure` and `ist-reduction`, "coming soon" for the others, the dialog is not dismissable from the mask |
| `tasks/handle-task.spec.ts` | The mocked answer of the task |
