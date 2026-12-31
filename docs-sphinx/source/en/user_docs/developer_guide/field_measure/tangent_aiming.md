# Tangent Aiming

## Purpose

Tangent aiming computes the sag parameter of a span from the angle of the cable tangent seen from a sighting device. Three variants exist, selected by `FieldMeasure.calculationMethod`; they differ only by the **device position** relative to the left support and by how their inputs are mapped to the engine.

| Variant | `calculationMethod` | Device position | Form component |
|---|---|---|---|
| Support | `tangente-aiming` | Right below/above the left support cable attachment | `TangentAimingSupportComponent` |
| Interior | `tangente-aiming-interior` | Inside the span, right of the left support | `TangentAimingInteriorComponent` |
| Exterior | `tangente-aiming-exterior` | Outside the span, left of the left support | `TangentAimingExteriorComponent` |

The PAPOTO and PEP methods are not tangent aiming and are absent from `TANGENT_AIMING_MODES`.

## Files

Relative to `src/app/features/studio/field-measuring/presentation/`:

- `components/calculus-setting/calculus-setting.component.*`: radio selector and container rendering the form of the selected method.
- `components/calculus-setting/tangent-aiming-support/`, `tangent-aiming-interior/`, `tangent-aiming-exterior/`: one component per variant, each with its `.constantes.ts` (field views and rules), `.helpers.ts` (form factory, defaults, validity, task inputs) and `.interfaces.ts`.
- `components/calculus-setting/tangent-aiming-common/`: logic shared by the three variants.
  - `tangent-aiming-form.base.ts`: `TangentAimingFormBase`, abstract directive holding the form state, the left support tracking and the `calculate()` flow. Each component only provides a `TangentAimingFormConfig`.
  - `tangent-aiming-common.constantes.ts`: `TANGENT_AIMING_FIELD_RULES` (bounds / decimals / default of every kind of input); `TANGENT_AIMING_CALCULATION_TYPE` lives in `src/app/shared/domain/helpers/field-measure.constantes.ts`.
  - `tangent-aiming-header/`, `tangent-aiming-number-field/`, `tangent-aiming-results/`: shared presentational components (the header holds the help button, whose tooltip shows the diagram title, opening the diagram of the variant given as `calculationMethod` through `ParameterHelpDialogComponent`; the results component displays parameter, uncertainty and the 1% criterion).
- `tangent-aiming-modes.constantes.ts`: `TANGENT_AIMING_MODES`, behaviour of each variant (output key, validity, defaults, result invalidation, reset of hidden fields) looked up by `calculationMethod`.

## Persisted model

Each variant has its own fields in `FieldMeasure` (`@shared/domain/models/field-measure.model`) and its own result under `outputs`:

| Variant | Left support | Calculation type | Result |
|---|---|---|---|
| Support | `tangentLeftSupport` | `calculationType` | `outputs.tangentAimingSupport` |
| Interior | `interiorLeftSupport` | `interiorCalculationType` | `outputs.tangentAimingInterior` |
| Exterior | `exteriorLeftSupport` | `exteriorCalculationType` | `outputs.tangentAimingExterior` |

Only the active calculation method is persisted when a measure is saved; the inputs of the other methods are erased.

## Calculation

`TangentAimingFormBase.calculate()` always runs `Task.calculateTangentAiming` with the inputs returned by the variant's `config.toTaskInputs`. The worker dispatches it to `calculate_tangent_aiming` (`stellar-engine/src/stellar_engine/tools/tangent_aiming.py`), which relies on `mechaphlowers.TangentialSightingParameterMeasure` (calculation type `parametre`: entered tangent angle → parameter) or on `mechaphlowers.compute_tangent_angle__scalar` (calculation type `tangente`: entered parameter → expected tangent angle). It returns `parameter`, `uncertainty`, `criterion` (percent) and `checkValidity`, plus `tangentAngle` (grads) in the `tangente` type, in which `parameter` is the entered value and `uncertainty` / `checkValidity` are those of the measure the computed tangent angle would give. `TangentAimingResultsComponent` displays `tangentAngle` when present.

All three variants share the same engine call (angles in grads, lengths in meters). The device position is encoded in the mapping from form fields to task inputs:

| Task input | Support | Interior | Exterior |
|---|---|---|---|
| `angleToCableTangent` | `tangentAngle` | `tangentAngle` | `tangentAngle` |
| `angleToLeftSupport` | `0` | `verticalAccAngleLeft` | `verticalAccAngleLeft` |
| `angleToRightSupport` | `verticalAccAngle` | `verticalAccAngleRight` | `verticalAccAngleRight` |
| `spanLength` | `spanLength` | `spanLength` | `spanLength` |
| `inputHeight` | `hAccDistance` (vertical distance) | `0` | `0` |
| `distance` | `0` | `hAccDistance` | `-hAccDistance` |

A negative `distance` places the device on the outer side of the left support (Exterior).

```{note}
Both calculation types run `Task.calculateTangentAiming`. The calculation type names the **result**: with `parametre` (default, `TANGENT_AIMING_CALCULATION_TYPE`) the tangent angle is entered and the parameter is computed; with `tangente` the parameter is entered, replaces `angleToCableTangent`, and the tangent angle is computed. The task inputs carry the selected `calculationType` and the entered value of that type only (`toCalculationTypeTaskInputs`). The persisted `calculationType` values keep their names: measures saved before the type named the result are not migrated and read with the new meaning.
```

The **Calculate** button (`canCalculate()`) is enabled when the form is valid (`isFormValid`) and no calculation is running, whatever the calculation type (`parametre` by default, `TANGENT_AIMING_CALCULATION_TYPE`). A failure sets `hasError()` and shows the variant `calculationFailedKey` message.

## Report and export

The three variants are reported through the shared `TANGENT_AIMING_REPORT_CONFIGS` (`services/field-measure-report/field-measure-report.constantes.ts`), which maps each `calculationMethod` to the `FieldMeasure` fields it reads (left support, span length, distance, left and right vertical angles, calculation type, parameter, tangent angle) and to its `outputs` key. Both the PDF report (`buildTangentAimingRows`) and the JSON export (`buildTangentialSightsMethodExport`) read these fields through it, so a variant's inputs are declared once.

JSON export (`presentation/field-measure-export.helpers.ts`):

| Export field | Support | Interior / Exterior |
|---|---|---|
| `subMethodName` | `SUPPORT` | `INTERIEUR` / `EXTERIEUR` (`TANGENTIAL_SIGHTS_SUB_METHOD_NAME_EXPORT_VALUES`) |
| `measuredHorizontalDistance` | `tangentSpanLength` | `interiorSpanLength` / `exteriorSpanLength` |
| `calculatedHorizontalDistance` | engine horizontal distance between attachments (`output_parameters.horizontal_distance`) of the selected span (`getCalculatedSpanLength`) | same |
| `leftSupportMeasures.verticalDistance` | `cableHAccDistance` (vertical distance) | `null` |
| `leftSupportMeasures.horizontalDistance` | `null` | `…HAccDistance` |
| `leftSupportMeasures.verticalAngle` | `null` (no left angle in the form) | `…VerticalAccAngleLeft` |
| `rightSupportMeasures.verticalAngle` | `cableVerticalAccAngle` | `…VerticalAccAngleRight` |
| `calculationType` | `code` (`parameterResult` / `tangentResult`, the stable type, from `TANGENT_AIMING_CALCULATION_TYPE_EXPORT_CODES`), `type` (the translated label of the form selector option, "Parameter" / "Tangent"), `value` (the entered tangent angle or parameter) and `unit` (`gr` for `parametre`, `m` for `tangente`) | same |
| `calculatedParameter` | from `outputs.tangentAimingSupport` | from `outputs.tangentAimingInterior` / `…Exterior` |

`calculatedParameter` is `{ parameter: { value, unit: "m", uncertainty }, criterion: { threshold: 1, unit: "%", status } }` (`TANGENT_AIMING_VALIDITY_CRITERION_PERCENT`, `status` = `checkValidity`), and `undefined` until the variant is calculated. With the `tangente` calculation type, `calculatedParameter.parameter` is the entered parameter (its uncertainty and criterion are those of the implied sight) and the computed angle is exported as `calculatedTangentAngle: { value, unit: "gr" }`, absent for `parametre`. `parameterCalculation.leftSupport` is the support number displayed by the variant's left support selector.

## Validation and invalidation

- Numeric inputs are validated by Angular form validators built from `TANGENT_AIMING_FIELD_RULES` (e.g. span length 0–5000 m, angles −200–200 gr); `is…DataValid` rebuilds the form to reuse these validators on a persisted measure.
- Changing a displayed input clears the variant result and the automatic 15°C parameter derived from it (`clearAutoParameter15C`).
- The left support defaults to the left support of the selected span and is remembered per span (`LeftSupportState`).
