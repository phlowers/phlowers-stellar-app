# Terrain Data

## What is the Terrain Data Tab?

The **Terrain Data** tab in the Field Measuring tool captures the environmental and geographic information recorded during your site visit. This data is essential to compute the parameter and cable temperature under the specific conditions you observed on the day of measurement.

You use this tab to record:
- When you took the measurement (date and time)
- Where the measurement was taken (span location, coordinates, elevation)
- What the weather was like (wind, temperature, sky conditions)

## Getting Started: Create or Select a Measurement

When you open the Field Measuring tool, {{app_name}} presents an initialization screen to either create a new measurement or select an existing one.

### Create a New Measurement

1. Enter a unique name for your measurement in the **Measure's name** field (or keep the default auto-generated name like "TM 1", "TM 2", etc.).
2. Click **Create a new measurement**.
3. The main dialog opens with the Terrain Data tab active.

### Select an Existing Measurement

1. Scroll through the **Choose an existing measure** dropdown to find your prior measurement.
2. Click **Choose**.
3. The main dialog opens with that measurement's data pre-loaded.

```{note}
You can delete an existing measurement by clicking the delete icon in the dropdown. Once deleted, you cannot recover it.
```

## Shared Header: Line and Location Information

At the top of all tabs, {{app_name}} displays a **header** with information about the circuit you are measuring:

| **Field** | **Description** | **Notes** |
|---|---|---|
| **Link** | The transmission or distribution line name | Read-only; from the section definition |
| **Voltage** | Nominal voltage of the line | Read-only; from the section definition |
| **Span type** | Either "Phase" or "Guard" | Read-only; from the section definition |
| **Phase number** | Which phase (if Span type is Phase) | Read-only; shown only for Phase spans |
| **Cable amount** | Number of conductors in the span | Read-only; from the section definition |

Below the read-only info, enter the **location where you recorded the measurement**:

| **Field** | **Unit** | **Range** | **Mandatory** | **Notes** |
|---|---|---|---|---|
| **Span** | — | dropdown list | Yes | Selects which span between two supports. {{app_name}} auto-selects the first available span. |
| **Longitude** | degrees (°) | −180 to +180 | Yes | Your GPS or map coordinate (West is negative, East is positive). If the selected study span has a stored localization, {{app_name}} fills this value automatically from that study data. |
| **Latitude** | degrees (°) | −90 to +90 | Yes | Your GPS or map coordinate (South is negative, North is positive). If the selected study span has a stored localization, {{app_name}} fills this value automatically from that study data. |
| **Altitude** | meters (m) | −100 to 9000 | Yes | Elevation above sea level (NGF). {{app_name}} auto-calculates this from the span's support heights; you may override it manually. |
| **Azimuth** | degrees (°) | −180 to +180 | Yes | Direction of the cable, measured clockwise from North (0°). The app can populate it from the study's span localization when available. |

### Automatic localization from the study

When a span is selected, {{app_name}} tries to pre-fill the longitude, latitude and azimuth using the localization already stored in the current study for that span. Geolocation is optional: if the study section has no start position, these fields stay empty and you enter them manually.

The value used depends on the selected span and the selected reference support:
- The app takes the studied localization for the selected span.
- If a reference support has been chosen, it uses the localization associated with that support.
- If no reference support is selected, it falls back to the left support of the current span.
- The result is then written into the measurement fields so the user can validate or adjust it before saving.

If the study does not contain enough localization data for that span, {{app_name}} displays the information message: **Localization not available in study**. In that case, the user can still enter the values manually.

## Terrain Data Tab: Environmental Conditions

Enter the environmental conditions you observed during measurement:

| **Field** | **Unit** | **Range** | **Mandatory** | **Notes** |
|---|---|---|---|---|
| **Measure name** | — | text, unique | Yes | Name of this measurement session. Must not duplicate an existing measurement in the same section. If you try to use a duplicate name, an error appears: **Measure name must be unique.** |
| **Date** | — | dd/mm/yy | Yes | Date of measurement. Use the date picker calendar. |
| **Time** | 24-hour format (HH:mm) | valid time | Yes | Time of measurement (in 24-hour format). |
| **Season** | — | Summer / Winter | Yes | {{app_name}} auto-detects this based on daylight-saving time rules. You may override it if needed. |
| **Ambient temperature** | °C | −50 to +99 | Yes | Air temperature at the measurement location. |
| **Wind speed** | km/h or m/s | 0 to 50 | Yes | Average wind speed during measurement. Choose your preferred unit (km/h or m/s) via the toggle. |
| **Wind direction** | — | 16 compass points | Yes | Direction from which the wind blows (North, North-North-East, North-East, East-North-East, East, East-South-East, South-East, South-South-East, South, South-South-West, South-West, West-South-West, West, West-North-West, North-West, North-North-West). |
| **Sky cover** | N0 to N8 (nebulosity) | 9 values | Yes | Cloud cover on a scale from N0 (clear sky) to N8 (fully covered). N0, N3, N4, N7 are unlabeled; N1 = Sunny, N2 = Partly Cloudy, N5 = Cloudy, N6 = Covered Sky, N8 = Covered/Smoky. |

```{note}
All fields in the Terrain Data tab are mandatory. {{app_name}} displays an info message at the top: **All fields are mandatory**.
```

## Validation and Error Messages

As you type, {{app_name}} validates your entries:

- **Measure name duplicate**: If your name matches an existing measure, an error message appears below the name field: **Measure name must be unique.** Edit the name to resolve it.
- **Invalid ranges**: If a number field (e.g., wind speed) falls outside its allowed range, {{app_name}} may highlight the field when you try to save.
- **Empty mandatory field**: The **Save** button only requires a name that is not empty and not already used by another measure.

As soon as you edit any input of the measure (whatever the tab), the **Save** button becomes enabled, even if the measure is incomplete. The **Report** and **Export** buttons are enabled only when the global form (name, span, longitude, latitude, altitude, azimuth) and the displayed tab (Terrain Data, Parameter Calculation, Temperature Calculation or Parameter at 15°C without Wind) are valid and saved.

## Dialog Actions

At the bottom of the dialog, three buttons control the measurement session:

| Button | Enabled when… | Action |
|---|---|---|
| **Save** | the measure has a non-empty, unique name and at least one input has been edited since the last save (even if the measure is incomplete) | Saves your entries in the study |
| **Report** | the global form and the displayed tab are valid **and** the measure is saved (no pending change) | Generates a PDF |
| **Export** | same conditions as **Report** | Generates a JSON file |

While **Report** and **Export** are disabled, a message above the buttons gives the reason:

- "Report and export unavailable: incomplete or invalid name, span, longitude, latitude, altitude or azimuth.";
- "Report and export unavailable: incomplete or invalid data in *the displayed tab*.";
- "Save the measure first."

```{note}
Only the **displayed** tab is checked: to check another tab, display it. In the **Parameter at 15°C without wind** tab, the **Auto** mode is always considered valid (it has no input); in **Manual** mode, the four values must be valid. Clicking **Report** or **Export** does not close the dialog.
```

### Report

**Report** generates a PDF file (A4 portrait) listing the data of the four tabs of the saved measure: only the retained parameter calculation method (and sub-method) and the values displayed for the "Update values" choice are reported. The file name follows the pattern: `Rapport Mesure de terrain_<measure name>_<section name>_<generation date and time>.pdf`.

### JSON export

**Export** generates a JSON file meant for a third-party application. It contains the **last saved version** of the measure: fields that are not filled or not calculated are exported empty (`null`) or absent.

- **File name**: `Export Mesure de terrain_<measure name>_<section name>_<date>.json`.
- **Saving**: if your browser supports it, a "Save as" window lets you choose the folder and the name; closing this window cancels the export. Otherwise, the file is downloaded to the browser's download folder.
- **Content**:

| Block | Content |
|---|---|
| `general` | author, study date, study name, LIT code and name, section, initial condition and load case of the current state |
| `measure` | name, date and time as RFC 9557 date-times with the timezone offset of the measure day, daylight saving time included (for example `2026-11-06T16:46:15.869+01:00[Europe/Paris]`), season (`SUMMER` / `WINTER` in English), voltage, section type, cable, number of cables, phase number |
| `span` | span, longitude, latitude, altitude, azimuth |
| `temperatureCalculation` | temperature conditions (ambient, wind, solar flux, transit) and results (cable temperature and solar flux) |
| `parameterCalculation` | retained method, sub-method, left support, inputs and results of the retained method only |
| `zeroWindCalculation` | mode (auto or manual), input parameter and temperature, parameter at 15°C and bounds |

For the **Tangent aiming** method, `methodName` is `VISEES_TANGENTES` and `subMethodName` is `SUPPORT`, `INTERIEUR` or `EXTERIEUR`. The calculated parameter comes with its criterion (`threshold`: 0.5% for PAPOTO, 1% for tangent aiming; `status`: criterion met or not). The left support is exported with the label displayed in the form.

```{note}
For the **PEP** method, the `parameterCalculation` block contains the left support, the span length and elevation difference, the three measured points (X and Y), the parameters 1, 2 and 3 and the calculated parameter with its criterion (`threshold`: 0.5%). Without a calculated result, the parameters are exported empty.
```

## Tips

```{tip}
**Auto-filled defaults**: When you create a new measurement, {{app_name}} pre-fills:
  - Date and time to "today/now"
  - Season to the current season (based on daylight-saving time rules)
  - Span to the first available span in the section
  - Altitude to the midpoint of the span's support heights (can be edited)
```

```{tip}
**Coordinate entry**: Use decimal degrees for coordinates (e.g., 45.1234 for latitude, 2.5678 for longitude). Avoid mixing degrees/minutes/seconds format.
```

See also: {doc}`Parameter calculation <parameter_calculation>`, {doc}`Temperature calculation <temperature_calculation>`, {doc}`Parameter at 15°C without wind <parameter_15c_without_wind>`.
