# Parameter Calculation Tab

## Purpose

The **Parameter Calculation** tab provides field measurement methods to compute the electrical sag parameter from on-site angle and distance observations. The **PAPOTO** and **Tangent Aiming** methods (Support, Interior and Exterior variants; see {doc}`tangent_aiming`) are implemented; the PEP method is calculated by the engine (`Task.calculatePep`).

The computed parameter feeds the **Parameter at 15°C without wind** tab in "auto" mode, which uses the parameter and uncertainty of the retained method (`getActiveParameterOutput()`: `outputs.papoto` or the `outputs.tangentAiming*` of the selected variant) to perform subsequent thermal calculations.

## Component Tree and Files

The parameter calculation tab is implemented by the following components (relative paths from `src/app/features/studio/field-measuring/`):

- **Method selector & container**: `presentation/components/calculus-setting/calculus-setting.component.ts` and `.html`
  - Radio buttons for PAPOTO, Tangent Aiming (Support, Interior, Exterior), PEP
  - Conditional rendering of child component based on selection
- **PAPOTO measurement form**: `presentation/components/calculus-setting/papoto/papoto.component.ts` and `.html`
  - Input fields for span length, elevation difference, and 12 angles (HL, H1–H3, HR, VL, V1–V3, VR)
  - Help dialog (`app-parameter-help-dialog`, draggable for PAPOTO) showing the PAPOTO diagram
  - Results section (parameter, uncertainty, parameters 1–2, 2–3, 1–3, 0.5% validity criterion)
- **PEP form**: `presentation/components/calculus-setting/pep/pep.component.ts`, with `pep.helpers.ts` (validation, support options, defaults), `pep.constantes.ts` (`PEP_FIELD_RULES`, `PEP_SIGHTS`) and `pep.interfaces.ts`
- **Domain model**: `domain/types.ts` (exports `FieldMeasure` interface with PAPOTO fields and `PapotoResult`)
- **Helpers**: `presentation/helpers.ts` and `presentation/constants.ts`
- **Main field measuring**: `presentation/components/field-measuring/field-measuring.component.ts` (lifecycle, validation, tab synchronization)

## Data Flow

```{mermaid}
sequenceDiagram
    User->>PapotoComponent: Fill HL, H1..H3, HR, VL, V1..V3, VR, etc.
    User->>PapotoComponent: Click "Calculate"
    PapotoComponent->>WorkerPythonService: runTask(Task.calculatePapoto, {inputs})
    WorkerPythonService->>Pyodide Worker: Pass task + input dict to web worker
    Pyodide Worker->>handle-task: Dispatch Task.calculatePapoto → calculate_papoto
    handle-task->>api.py: Call calculate_papoto(js_inputs.to_py())
    api.py->>papoto.py: Call calculate_papoto(inputs) from stellar_engine.tools
    papoto.py->>PapotoParameterMeasure: Create & run PapotoParameterMeasure()
    PapotoParameterMeasure->>mechaphlowers: Compute 3 PAPOTO parameters (1-2, 2-3, 1-3)
    mechaphlowers-->>PapotoParameterMeasure: Return parameter, validity, parameter_1_2, parameter_2_3, parameter_1_3
    PapotoParameterMeasure->>uncertainty: Monte Carlo (draw_number=1000, angle_error=0.01 grad)
    uncertainty-->>PapotoParameterMeasure: Return std_parameter_valid_values
    PapotoParameterMeasure-->>papoto.py: Return {parameter, parameter_1_2, parameter_2_3, parameter_1_3, checkValidity, uncertainty}
    papoto.py-->>api.py: Return result dict
    api.py-->>handle-task: Return result to Pyodide worker
    Pyodide Worker-->>WorkerPythonService: postMessage(result)
    WorkerPythonService-->>PapotoComponent: Resolve with {result, error}
    PapotoComponent->>PapotoComponent: Update measureData().outputs.papoto
    PapotoComponent->>User: Display results (parameter, uncertainty, parameters, criterion)
```

## Inputs and Outputs

### Inputs to `calculate_papoto`

All angle inputs are in **gradians (Gr)** (100 grad = 90°). Distance inputs are in **metres (m)**.

| Field | Type | Unit | Meaning |
|---|---|---|---|
| `spanLength` | number | m | Measured span length (distance between the two supports) |
| `measuredElevationDifference` | number | m | Vertical distance between left and right cable attachment points |
| `HL` | number | Gr | Horizontal angle from left support to left measurement point |
| `H1` | number | Gr | Horizontal angle to first intermediate measurement point |
| `H2` | number | Gr | Horizontal angle to second intermediate measurement point |
| `H3` | number | Gr | Horizontal angle to third intermediate measurement point |
| `HR` | number | Gr | Horizontal angle from right support to right measurement point |
| `VL` | number | Gr | Vertical angle from left support to left measurement point |
| `V1` | number | Gr | Vertical angle to first intermediate measurement point |
| `V2` | number | Gr | Vertical angle to second intermediate measurement point |
| `V3` | number | Gr | Vertical angle to third intermediate measurement point |
| `VR` | number | Gr | Vertical angle from right support to right measurement point |

**Left support**: User selects from a dropdown. The two options are the left and right supports of the span.

### Outputs from `calculate_papoto`

| Field | Type | Unit | Meaning |
|---|---|---|---|
| `parameter` | number | m | Mean of the three PAPOTO parameters computed from point pairs 1–2, 2–3, and 1–3 |
| `parameter_1_2` | number | m | PAPOTO parameter computed from measurement points 1 and 2 |
| `parameter_2_3` | number | m | PAPOTO parameter computed from measurement points 2 and 3 |
| `parameter_1_3` | number | m | PAPOTO parameter computed from measurement points 1 and 3 |
| `checkValidity` | boolean | — | Whether the validity criterion (0.5%) is satisfied (true if validity < 0.005) |
| `uncertainty` | number | m | $2 \times \text{std}(\text{parameter from valid samples})$, computed via Monte Carlo (1000 draws, angle error ±0.01 grad) |

## FieldMeasure Fields

The `FieldMeasure` model stores both inputs and outputs:

### Inputs (from PAPOTO form)

- `leftSupport: string | null` – Selected support label (e.g., "1", "2")
- `spanLength: number | null` – Measured span length (m)
- `measuredElevationDifference: number | null` – Measured elevation difference (m)
- `HL, H1, H2, H3, HR: number | null` – Horizontal angles (Gr)
- `VL, V1, V2, V3, VR: number | null` – Vertical angles (Gr)

### Outputs

- `outputs.papoto: PapotoResult | null` – Result object containing the six fields above (parameter, parameter_1_2, parameter_2_3, parameter_1_3, checkValidity, uncertainty)

## Validation & Error Handling

### Form Validation

All 13 fields are mandatory (enforced by `isFormValid()` computed in `PapotoComponent`):
- Left support must be selected
- All span length, elevation, and angle fields must have non-null values

The **Calculate** button is disabled until all fields are filled.

### Calculation Errors

If an error occurs during the Python calculation (e.g., invalid angle ranges, convergence failure), the following occurs:

1. The error flag `papotoError` is set to true.
2. The error message **"An error occurred"** (`field-measuring.papoto.error-message`) is displayed to the user.
3. The `outputs.papoto` is cleared (set to `null`).
4. The result section is hidden.

Error details are logged in the browser console but are not exposed to the end user in the UI.

## Integration with Parameter at 15°C Tab

When the user opens the **Parameter at 15°C without wind** tab in **"auto"** update mode:

1. The parameter is taken from `getActiveParameterOutput()` (`outputs.papoto.parameter` for PAPOTO)
2. The uncertainty is taken from the same output (`outputs.papoto.uncertainty` for PAPOTO)

If the user switches to **"manual"** mode, the auto-populated values are preserved and become editable. Any change to PAPOTO inputs (HL, H1, etc., or span length) clears the stale result (`outputs.papoto = null`), forcing recalculation if needed.

## Report and export

Once the measure is saved (see {doc}`terrain_data`), the PAPOTO inputs and result are exported in `parameterCalculation.method.papoto` by `buildPapotoMethodExport` (`presentation/field-measure-export.helpers.ts`): measured horizontal and vertical distances between attachments (`spanLength`, `measuredElevationDifference`), calculated ones (`horizontal_distance` and `elevation` from `litData.output_parameters` for the left support of the span), horizontal and vertical angles, intermediate parameters 1-2, 2-3 and 1-3, and `calculatedParameter` (`{ parameter, criterion: { threshold: 0.5, unit: "%", status } }`, `PAPOTO_VALIDITY_CRITERION_PERCENT`). `parameterCalculation.leftSupport` is the support number displayed by the PAPOTO form. The PEP export is described in the PEP method section below.

## PEP Method

The PEP form (`PepComponent`) writes into `measureData` (two-way `model`). `calculate()` clears `outputs.pep`, runs `Task.calculatePep` (`calculate_pep` in `stellar_engine/tools/pep.py`, inputs built by `buildPepTaskInputs`) and stores the `PepResult` in `outputs.pep`. The button is disabled and the results area flagged `aria-busy` while the engine computes. A result is dropped when the measure, the left support or an input changed in the meantime.

The `uncertainty` of the result is absolute, in meters, rounded to one decimal, like the other methods (it feeds the 15°C tab). The "uncertainty is computed from the maximum gap between the intermediate results derived from each measured point ( `parameter_1`, `parameter_2` and `parameter_3`).

Engine errors are logged and shown as an error toast (a generic message when no code is recognized, or when the task is rejected):

| Python error | Cause |
|---|---|
| `PepPointOutOfSpanError` | A measured X is not strictly inside the span (`0 < X < span length`; `X = 0` or `X = span length` included). The form does not validate it |
| `PepPointNearSupportError` | A measured X is too close to a support (see `measure_uncertainty.pep.forbidden_zone_percentage`) |
| `PepParameterOutOfRangeError` | A parameter (`parameter`, `parameter_1` to `parameter_3`) is outside 20–4000 m (RG.PEP.PAR-RES.1); the range lives in `pep.py` only (`PEP_PARAMETER_MIN`, `PEP_PARAMETER_MAX`) |
| `ConvergenceError` | The engine search did not converge |

| Rule | Behaviour |
|---|---|
| RG.PEP.SUP.1 | Left support options = every section support, value = support index, label truncated to 5 characters (`buildPepSupportOptions`) |
| RG.PEP.SUP.3 | When PEP is selected (or a legacy measure is opened), an empty `pepLeftSupport` defaults to the departure support of the span (`applyPepDefaults`) |
| RG.PEP.LON/DEN/XV/YV.1 | Bounds and max decimals per input in `PEP_FIELD_RULES`: length and X in 0–5000, elevation and Y in −1000–1000, 2 decimals |
| RG.PEP.*.2 | Numeric inputs default to 0 (`PEP_INPUT_DEFAULTS`, `applyPepDefaults`) |
| RG.PEP.LON-CAL.1 / DEN-CAL.1 | Calculated span length / elevation read from `litData` for the span starting at the left support |
| RG.PEP.CAL-BNT.1 | Calculate button disabled while `isPepDataValid` is false (no left support or an invalid input) |
| RG.PEP.CAL-BNT.2 / RES-CAD.1 | Results are shown only when the form is valid and `outputs.pep` is set; `updateField` resets `outputs.pep` to `null` on any edit |
| RG.PEP.CRI-RES | 0.5% criterion shown as yes/no from `checkValidity` |
| RG.PEP.ENR-BTN.1 | Any PEP input edit re-enables Save; `toUnsavedChangesComparable` applies `applyPepDefaults` so the defaults of a legacy measure are not seen as edits |
| RG.PEP.RAP-BTN / EXP-BTN | Same rule as PAPOTO and tangent aiming (RG.MES.RAP-BTN.1, EXP-BTN.1): `isParameterCalculationValid` uses `isPepDataValid`, no calculated result required |

When PEP is inactive, `CALCULUS_MODE_RESETTERS.pep` restores `PEP_INPUT_DEFAULTS` (`pepLeftSupport: null`, numeric inputs 0) and clears `outputs.pep`. `getActiveParameterOutput` returns `outputs.pep` for the PEP method, which feeds the 15°C tab in "auto" mode.

The PDF report (`buildPepRows`) and the JSON export (`buildPepMethodExport`) read `outputs.pep` and, through `getPepCalculatedDistances`, the engine distances of the left support span (report: calculated distances next to the measured ones, criterion labelled "Criterion 0.5%"). Their buttons follow the rule shared with PAPOTO and tangent aiming (RG.MES.EXP-BTN.1, RG.MES.RAP-BTN.1): `canReportOrExport` is true when the global form, the displayed tab (`isParameterCalculationValid`, which uses `isPepDataValid` for PEP) are valid and the measure is saved. A calculated result is not required: without it, the export omits `calculatedParameter` and the report shows `-`.

## Station Data Import

The **Import the station's data** button (`StationImportButtonComponent`, `presentation/components/station-import-button/`) is shared by the PAPOTO and PEP forms. It is always enabled: a click only opens the native file picker (no `accept` filter, the content alone decides whether the file is compliant) and never changes the measure. The chosen file feeds **both** the PAPOTO and the PEP fields, whichever button was used; `calculationMethod` is not changed.

The import is split into pure helpers (`presentation/station-import.helpers.ts`, whitelist `STATION_FIELD_SPECS` in `station-import.constantes.ts`):

1. `parseStationFile(text)` validates the file and returns a flat payload named after the `FieldMeasure` fields, or a rejection reason (`invalid-json`, `invalid-root`, `invalid-structure`, `invalid-value`).
2. `applyStationImport(measure, payload, supports)` returns the updated measure.

Mapping (station file → form):

| Station file field | Form field |
|---|---|
| `site_and_orientation.latitude_deg`, `longitude_deg`, `azimuth_deg` | Latitude, Longitude, Azimuth (header). The azimuth is normalized to ]-180, 180]. |
| `climate_data.measurement_date` | Date and Time (RFC 9557 date-time, the same instant feeds both fields) |
| `climate_data.ambient_temperature_degC`, `wind_speed_m_per_s`, `wind_angle_deg` | Ambient temperature, Wind speed (stored in m/s), Wind direction (closest of the 16 compass points) |
| `climate_data.mean_solar_flux_W_per_m2` | Measured diffuse + direct solar flux (Temperature tab) |
| `calibration.reference_side` (`Gauche` / `Droite` or `Left` / `Right`, case-insensitive) | PAPOTO left support: the first (`Left`) or second (`Right`) support of the measure span. PEP left support: always the first support of the measure span, as it defines the PEP span, which must stay the measured one. Ignored when no span is selected. |
| `calibration.span_between_attachment_points_m`, `elevation_difference_between_attachment_points_m` | PAPOTO span length and elevation difference |
| `papoto.{horizontal,vertical}_angle_{left,right,point1,point2,point3}_deg` | HL, VL, HR, VR, H1, V1, H2, V2, H3, V3, converted from degrees to gradians |
| `pep.horizontal_length_left_to_right_m`, `measured_height_difference_m`, `sight_{1,2,3}_{x,y}_m` | PEP length and height difference between left and right sights, X/Y of sights 1 to 3 |

Rules:

- Every other field of the file is n/a and ignored (flux min/max, other `calibration.*`, results, `equipment.*`, `verifications.*`, `papoto.horizontal_length_left_to_right_m`, `pep.results_attachment_points_*`).
- The file must follow the structure of the interface contract: the `site_and_orientation`, `climate_data`, `calibration`, `pep` and `papoto` sections are objects, each holding all its mapped keys (a `null` value is allowed). Otherwise the file is rejected (`invalid-structure`).
- A mapped field `null` leaves the form field unchanged. A field with a wrong type or out of the range of the form field it feeds (latitude outside ±90, longitude outside ±180, ambient temperature outside [-50, 99], wind speed outside [0, 50], wind angle outside [0, 360], solar flux outside [0, 2000], negative PAPOTO span length, PEP fields outside the `PEP_FIELD_RULES` bounds, unreadable date, unknown `reference_side`), an unreadable JSON or a non-object root rejects the **whole** file: nothing is injected. Decimals are not limited, except for the PEP fields, which are rounded to the decimals of their form field (`PEP_FIELD_RULES`, 2 decimals) so that the imported form stays valid; the bounds are checked on the file value, before rounding.
- Mapped fields overwrite the values already entered. The now stale `outputs.papoto`, `outputs.pep` and `outputs.cableTemperature` and the automatic 15°C result are cleared. When nothing is injected (every value `null`), the measure is unchanged.
- On rejection, the component reports the technical detail to `LoggerService` and shows `field-measuring.notifications.station-import-error` through `NotificationService`; the measure is untouched.
- The header keeps the imported longitude / latitude / azimuth, even when they equal the current ones, when the left support changes in the same update (`StationImportService`, see *Terrain Data Tab*).
- When several files are chosen one after the other, only the last selection counts: the outcome of an earlier file still being read is ignored. Likewise `PapotoComponent.calculatePapoto()` drops its outcome when the measure, the left support or an input changed during the calculation (as `PepComponent.calculate()`).

## Tests

**Angular component tests:**
- `src/app/features/studio/field-measuring/presentation/components/calculus-setting/papoto/papoto.component.spec.ts`
- `src/app/features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.component.spec.ts` and `pep.helpers.spec.ts` (PEP rules above)
- `src/app/features/studio/field-measuring/presentation/station-import.helpers.spec.ts` and `components/station-import-button/station-import-button.component.spec.ts` (station file parsing, mapping and import button)
- `src/app/features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/` specs (diagram per method and language, draggable option)
- `src/app/features/studio/field-measuring/presentation/calculus-mode-reset.helpers.spec.ts`, `helpers.spec.ts`, `field-measure-export.helpers.spec.ts` and `services/field-measure-report/field-measure-report.helpers.spec.ts` (PEP reset, active output, export and report)

**Python backend tests:**
- `stellar-engine/test/tools/test_papoto.py` (tests the `papoto.calculate_papoto()` function and `PapotoParameterMeasure` class from mechaphlowers)

## Design Notes

- The **help button** opens `ParameterHelpDialogComponent` (`presentation/components/calculus-setting/parameter-help/`), shared by the five methods: PAPOTO, the three tangent aiming variants (through `TangentAimingHeaderComponent`, which receives the variant as `calculationMethod`) and PEP. The dialog shows the single diagram matching the method (`PARAMETER_HELP_KEY_BY_METHOD`) and the active Transloco language (`getParameterHelpImage`: `public/img/parameter-help-<key>-<fr|en>.svg`, French for `fr`, English for any other language). The diagram fills the dialog, which is draggable only when its `draggable` input is set (PAPOTO). The header shows the diagram title (`getParameterHelpTitleKey`: `field-measuring.parameter-help.titles.<key>`); the same title is the `pTooltip` of each help button (PAPOTO, PEP, `TangentAimingHeaderComponent`). Texts and aria labels live under `field-measuring.parameter-help.*`.
- A secondary info message ("All fields are mandatory for calculus setting") is displayed to guide users.
- Two additional read-only fields show **calculated values** (from terrain analysis):
  - Calculated span length (from plot service)
  - Calculated elevation difference (from plot service)
  These assist users in validating their manual measurements.
- Angles are displayed and input in **gradians (Gr)** in the UI; the Python backend expects the same unit.
- Parameter values are **rounded to one decimal place at the Python calculation level**.
- The results of PAPOTO, tangent aiming and PEP display parameters and uncertainty in whole meters through the shared `localizedNumber` pipe (`@shared/pipes/localized-number.pipe`), which formats with the separators of the active Transloco language (the `number` pipe follows `LOCALE_ID`, always `en-US`).
