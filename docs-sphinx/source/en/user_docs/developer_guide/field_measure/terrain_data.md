# Terrain Data Tab

## Purpose

The **Terrain Data** tab captures environmental and location data recorded during a field measurement session. It forms part of the **Field Measuring** tool, which computes the base parameter and related thermal properties from on-site observations.

## Component Tree and Files

The terrain data tab is implemented by the following components and support files (relative paths from `src/app/features/studio/field-measuring/`):

- **Main dialog**: `presentation/components/field-measuring/field-measuring.component.ts` (tabs, validation, save/export)
- **Terrain Data tab**: `presentation/components/field-datas/field-datas.component.ts` and `.html`
- **Shared header** (above all tabs): `presentation/components/header/header.component.ts` and `.html`
- **Init screen** (create/select measure): `presentation/components/init/init.component.ts` and `.html`
- **Domain model**: `domain/types.ts` (exports `FieldMeasure` interface)
- **Helpers**: `presentation/helpers.ts` (e.g., `createInitialMeasureData`, `buildTimeModeOptions`, option builders)
- **Constants**: `presentation/constants.ts` (field bounds, option keys, export mappings)
- **Export helpers**: `presentation/field-measure-export.helpers.ts` (JSON export structure)
- **PDF report**: `presentation/services/field-measure-report/` (`*.helpers.ts` for the data and drawing, `*.service.ts` for the generation)

## Workflow

1. **Init Phase**: User opens the Field Measuring tool. The `InitComponent` allows creating a new measurement (with auto-generated name) or selecting an existing one.
2. **Main Phase**: Once a measure is selected or created, `FieldMeasuringComponent` displays a dialog with four tabs. The **Terrain Data** tab is shown by default.
3. **Data Entry**: User fills in location and environmental fields via `HeaderComponent` (shared) and `FieldDatasComponent` (tab-specific).
4. **Validation**: `FieldMeasuringComponent` computes `isGlobalFormValid` (name and header) and `isTerrainDataValid` (Terrain Data tab) by checking all mandatory fields and their bounds.
5. **Save**: Calls `PlotService.modifySection()` to persist the measure to the section's `field_measures` array.
6. **Export**: `onExport()` calls `buildFieldMeasureExportJson()` on the last saved snapshot (`lastSavedMeasureData`), once `canReportOrExport()` is true (global form valid, displayed tab valid, no unsaved change), then saves the file (see the Export section below).
7. **Report**: Calls `buildFieldMeasureReportData()` then `FieldMeasureReportService.generateReport()` to generate a PDF report of the saved measure (same enabling condition as the export).

## Data Model

The measure data is typed as `FieldMeasure` (from `domain/types.ts`), which includes:

- **UUID**: Unique identifier (auto-generated via `uuidv4()`).
- **Name**: User-entered name; must be unique within the section.
- **Metadata** (read-only from section): `link`, `voltage`, `spanType`, `phaseNumber`, `numberOfConductors`.
- **Terrain data** (Terrain Data tab):
  - `date` (Date): measurement date
  - `time` (Date): measurement time
  - `season` ('summer' | 'winter'): inferred from DST
  - `ambientTemperature` (number, °C): range -50 to 99
  - `windSpeed` (number): range 0 to 50
  - `windSpeedUnit` ('kmh' | 'ms'): km/h or m/s
  - `windDirection` (string): one of 16 compass directions (North, North-North-East, North-East, …)
  - `skyCover` (SkyCover enum N0–N8): nebulosity scale
- **Location data** (Header, shared):
  - `span` (number[] | null): `[leftSupportIndex, rightSupportIndex]`
  - `longitude` (number, degrees): range -180 to 180
  - `latitude` (number, degrees): range -90 to 90
  - `altitude` (number, m): range -100 to 9000; auto-calculated from span's support heights
  - `azimuth` (number, degrees): range -180 to 180
- **Outputs** (computed): `papoto` (PapotoResult | null), `cableTemperature` (TemperatureCalculationResult | null), `parameter15C` (Parameter15CResult | null), `tangentAimingSupport` / `tangentAimingExterior` / `tangentAimingInterior` (TangentAimingSupportResult | null, see {doc}`tangent_aiming`)

Additional fields exist for other tabs (parameter calculation, temperature, parameter at 15°C); see the model for full details.

## Field Bindings and Events

### HeaderComponent

**Inputs:**
- `measureData: InputSignal<FieldMeasure>` – current measure data
- `fieldChange: OutputSignal<{ field: keyof FieldMeasure; value: any }>` – emitted when user changes a field

**Behavior:**
- Displays non-editable info: Link, Voltage, Span Type, Phase Number, Cable Amount.
- Span dropdown: auto-populated from section's supports; auto-selects first span on dialog open (if none selected).
- When span changes: altitude is recalculated as the average of the two support attachment heights.
- Longitude/Latitude/Altitude/Azimuth: number inputs with mandatory badges and range validation.
- On span or reference-support change, the component also attempts to auto-fill longitude/latitude/azimuth from the study localization for that span. A support change that arrives together with a change of longitude, latitude or azimuth, or with an import supplying coordinates (even equal to the current ones, flagged through `StationImportService`), keeps those values instead of refilling them. Coordinates changed while a localization is still being resolved make that localization stale, so it never overwrites them. The reference support is resolved by its stored label first (the value of the PAPOTO selector), then by support index (`getSpanLocalization`).

**Automatic localization resolution:**
- The logic lives in `HeaderComponent.fillLocalization()` and uses `GeopositioningService.resolveLocalization()`: the stored foot GPS / `spanAzimut` of the supports, or an on-the-fly `Task.computeLocalization` (from the first support foot GPS, `start_azimuth` and each support's `spanLength` / `spanAngle`) when they are not stored.
- `getSpanLocalization()` selects the corresponding support localization from the resolved arrays, preferring the selected reference support and falling back to the left support when needed.
- If no finite values are available, the app shows the translated info message `field-measuring.header.localization-not-available` (text: “Localization not available in study”).

### FieldDatasComponent

**Inputs:**
- `measureData: InputSignal<FieldMeasure>` – current measure data
- `isNameAlreadyTaken: InputSignal<boolean>` – signals duplicate-name error

**Outputs:**
- `fieldChange: OutputSignal<{ field: keyof FieldMeasure; value: any }>` – emitted on input change

**Fields:**
- **Measure name**: text input; uniqueness validated at the parent level.
- **Date**: date picker (format: dd/mm/yy).
- **Time / Season**: season toggle (Summer/Winter) + time picker (24-hour format).
- **Ambient temperature**: number input (°C), range -50 to 99.
- **Wind speed**: number input (0–50) + unit toggle (km/h or m/s).
- **Wind direction**: dropdown (16 compass directions).
- **Sky cover**: dropdown (N0–N8 nebulosity scale).

All fields display a mandatory-field info message (`field-measuring.field-datas.mandatory-msg`).

### InitComponent

**Purpose:** Create a new measure or select an existing one before entering the main dialog.

**Flows:**
1. **Create**: Enter name (auto-populated as "TM n+1" where n = measure count) → click "Create a new measurement" → transition to main phase.
2. **Choose**: Select from dropdown of existing measures → click "Choose" → transition to main phase.

**Validation:**
- Name must be provided and unique (checked against existing measures).
- Duplicate names show error message: `field-measuring.shared.measure-name-unique-error`.

## Validation Rules

### Field Bounds (FieldMeasuringComponent.isGlobalFormValid / isTerrainDataValid)

All fields are mandatory and checked for range:
- `name`: non-empty, unique
- `span`: must be set
- `longitude`: -180 to 180
- `latitude`: -90 to 90
- `altitude`: -100 to 9000
- `azimuth`: -180 to 180
- `windSpeed`: 0 to 50
- `ambientTemperature`: -50 to 99
- `windDirection`, `skyCover`: required
- `transit` (optional field in other tabs): if present, 0–4000 Amperes

**Export and report:** both buttons are enabled only when `canReportOrExport()` is true: the global form (`isGlobalFormValid`: name, span, longitude, latitude, altitude, azimuth) valid, the displayed tab valid (`isTerrainDataValid`, `isParameterCalculationValid`, `isTemperatureCalculationValid` or `isParameter15CValid`, the other tabs are ignored) and no unsaved change (`isSaved`: same calculation method as the last saved snapshot and no edited input, see `hasEditedInputs`).

- `isParameterCalculationValid` delegates to `TANGENT_AIMING_MODES[method].isDataValid` for the three tangent aiming variants, to `isPapotoDataValid` for PAPOTO, to `isPepDataValid` for PEP (a calculated result is not required, as for the other methods).
- `isParameter15CValid` is always true in `auto` mode (the tab has no editable input) and uses `isManual15CDataValid` in `manual` mode.
- While the buttons are disabled, `reportExportBlockedReason()` computes the message displayed in the footer (`data-testid="report-export-blocked-reason"`), built from the `field-measuring.report.blocked-invalid-global`, `blocked-invalid-tabs` and `blocked-unsaved` keys.

**Calculate buttons:** each tab disables its own button until its inputs are valid: `isPapotoDataValid` (PAPOTO), `canCalculate()` of `TangentAimingFormBase` (valid form, `tangente` calculation type, no calculation running), `isTemperatureDataValid` (temperature), and `isFormValid()` (15°C: in `auto` mode a parameter, its uncertainty and a cable temperature with its uncertainty must exist in `outputs`; in `manual` mode `isManual15CDataValid`). The temperature **Estimate** button also requires the worker to be ready (`canEstimateSkyCover`).

**Uniqueness Check:** `isNameAlreadyTaken` computed property checks if `measureData().name` matches any existing measure (excluding self by UUID).

## Save and Export

### Save

- **Handler**: `FieldMeasuringComponent.onSave()`
- **Condition**: enabled when `canSave()`: non-empty, unique name and `hasEditedInputs()` (any edited input, whatever the tab; field validity is not required)
- **Action**: calls `PlotService.modifySection({ field_measures: [...updated...] })` to persist
- **Snapshot**: `lastSavedMeasureData` signal is updated; `hasUnsavedChanges` is recomputed

### Export

- **Handler**: `FieldMeasuringComponent.onExport()`
- **Condition**: enabled when `canReportOrExport()`
- **Source**: `lastSavedMeasureData()` (the saved snapshot), with the current section (`SpanService`), study and `litData` (`PlotService`)
- **Output**: JSON file (via `buildFieldMeasureExportJson()`) with study/section metadata and measure data
- **Saving**: the shared `FileExportService.save()` (`core/services/file-export`) uses `showSaveFilePicker` when available (typed in `shared/types/file-system-access.d.ts`; a user cancellation, `AbortError`, is silently ignored; other errors are logged through `LoggerService` and fall back to the download), otherwise downloads the file through a temporary `<a download>` link
- **Filename**: `Export Mesure de terrain_<measure name>_<section name>_<date>.json` (`buildFieldMeasureExportFilename()`)
- **Structure**: `{ groundMeasurement: [ { general, measure, span, temperatureCalculation, parameterCalculation, zeroWindCalculation } ] }`, typed in `field-measure-export.interfaces.ts`
- **`measure`**: `season` is translated (`ETE`/`HIVER` in French, `SUMMER`/`WINTER` in English, keys `field-measuring.export-labels.season.*`); `date` is an RFC 9557 date-time (`YYYY-MM-DDTHH:mm:ss.000±HH:MM[Zone]`, zone from `environment.timeZone`, see [raw date format](../app/date_time_format.md)) combining the measure date and entered time, with the offset in force on the measure day, daylight saving time included. Its milliseconds are always `000` (the time picker does not collect them). `measure.time` is not exported.
- **`parameterCalculation`**: only the block of the retained method is present in `method`.
  - `leftSupport` is the support number shown by the form: the PAPOTO label as stored, or for tangent aiming the number resolved from the stored support index (`buildSpanSupportOptions`).
  - Tangent aiming exports `methodName: "VISEES_TANGENTES"` and `subMethodName` `SUPPORT` / `EXTERIEUR` / `INTERIEUR`. The `tangentialSights` block reads the fields of the retained variant through `TANGENT_AIMING_REPORT_CONFIGS`. In the Support variant the entered distance is exported as `leftSupportMeasures.verticalDistance` (no left vertical angle); the other variants export `horizontalDistance` and `verticalAngle`.
  - `calculatedParameter.criterion` is `{ threshold, unit: "%", status }`, with `threshold` = `0.5` for PAPOTO and `1` for tangent aiming (`PAPOTO_VALIDITY_CRITERION_PERCENT`, `TANGENT_AIMING_VALIDITY_CRITERION_PERCENT`). It is absent while the method is not calculated.
  - PEP exports `methodName` (the PEP label) and the `pep` block: `measuredHorizontalDistance`, `calculatedHorizontalDistance`, `measuredVerticalDistance` and `calculatedVerticalDistance` (the calculated ones are the engine's `horizontal_distance` and `elevation` of the span starting at the left support, `null` for the last support, `getPepCalculatedDistances`), `horizontalDistances` (`X1` to `X3`), `verticalDistances` (`Y1` to `Y3`), `intermediateParameters` (`p1`, `p2`, `p3`) and `calculatedParameter` with its `criterion` (`threshold` = `0.5`, `PEP_VALIDITY_CRITERION_PERCENT`). `calculatedParameter` is absent while PEP is not calculated. `leftSupport` is the support number shown by the PEP form (`getPepLeftSupportLabel`).

### Report

- **Handler**: `FieldMeasuringComponent.onReport()`
- **Condition**: enabled when `canReportOrExport()` (all calculation methods, including tangent aiming and PEP)
- **Output**: A4 portrait PDF (jsPDF, Nunito font): study / section cartouche then one paragraph per tab. Only the retained parameter calculation method (and sub-method) and the values of the retained "Update values" mode are reported; conditional data (phase number, parameter or tangent angle) are present only when their condition is met
- **Units**: those of US.MES.RAP (sight angles in `gr`, wind speed in m/s, etc.), defined in `field-measure-report.constantes.ts`
- **Filename**: `Rapport Mesure de terrain_<measure name>_<section name>_<generation date and time>.pdf`

## Mermaid Diagram: Workflow

```mermaid
graph TD
    A["Dialog Opens"] --> B["InitComponent: Init Phase"]
    B --> C["Create New Measure\n(auto-name TM n)"]
    C --> D["FieldMeasuringComponent: Main Phase"]
    B --> E["Choose Existing Measure"]
    E --> D
    D --> F["HeaderComponent\n(Span, Location)"]
    D --> G["FieldDatasComponent\n(Terrain Data)"]
    D --> H["Other Tabs\n(Parameter, Temp, 15°C)"]
    F --> I["Span Change?"]
    I -->|Yes| J["Auto-calc Altitude\nfrom Supports"]
    J --> F
    G --> K["All Valid?"]
    H --> K
    K -->|Yes| L["Save/Export Enabled"]
    K -->|No| M["Buttons Disabled"]
```

## Tests

The following spec files cover the terrain data functionality:

- `presentation/components/field-datas/field-datas.component.spec.ts` – Terrain Data tab
- `presentation/components/header/header.component.spec.ts` – Header (location & span)
- `presentation/components/init/init.component.spec.ts` – Init screen (create/select)
- `presentation/components/field-measuring/field-measuring.component.spec.ts` – Dialog, validation, save/export
- `presentation/field-measure-export.helpers.spec.ts` – JSON export structure
- `presentation/helpers.spec.ts` – shared helpers (validity, filename)
- `presentation/components/temperature-calculation/temperature-calculation.component.spec.ts` – Linked tab
- `presentation/components/parameter-calculation-15-without-wind/parameter-calculation-15-without-wind.component.spec.ts` – Linked tab
- `presentation/components/calculus-setting/calculus-setting.component.spec.ts` – Linked tab
