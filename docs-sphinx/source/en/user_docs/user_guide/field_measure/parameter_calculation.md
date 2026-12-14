# Parameter Calculation Tab

## What Is It For?

The **Parameter calculation** tab allows line operators to measure the sag parameter of a cable span by taking field measurements. You record angles and distances from two or three observation points, and {{app_name}} computes the cable parameter using the PAPOTO method.

The computed parameter is then used by the **Parameter at 15°C without wind** tab to generate an initial condition (base state) for the line simulation.

## Choosing a Calculation Method

Three methods are available in a radio button selector:

- **PAPOTO** (enabled)
  - Measures angles and distances from multiple observation points
  - Most accurate with 3 measurement points; provides validity check
  - This is the method you will use
  
- **Tangent aiming** (Support, Interior or Exterior)
  - Computes the parameter from the cable tangent angle, depending on the device position
  - See {doc}`tangent_aiming`
  
- **PEP**
  - Computes the parameter from the positions of three sights on the cable, measured with a laser sight
  - See [PEP Measurement](#pep-measurement) below. The result is computed by the calculation engine

## PAPOTO Measurement Setup

All fields in the PAPOTO form are **mandatory**. You must fill them all before clicking **Calculate**.

### Global Span Information

| Label | Unit | Meaning |
|---|---|---|
| **Left support** | — | Select which end of the span is the "left" support (the two options are the supports of your selected span). This determines how horizontal angles are measured. |
| **Measured horiz. dist. between cable attach.** | m | The horizontal distance between the two support attachment points on the cable. |
| **Measured vert. dist. between cable attach.** | m | The vertical height difference between the left and right attachment points. If right is higher, the value is positive. |

In {{app_name}}, two **Calculated value** fields (read-only) show the horizontal and vertical distances between the cable attachments, computed from terrain analysis. Compare them with your measured values to validate your measurements.

### Measurement Angles

Record angles from two to three observation points along the cable. All angles are in **gradians (Gr)** (where 100 Gr = 90°, or 400 Gr = 360°).

| Label | Unit | Meaning |
|---|---|---|
| **HL** | Gr | Horizontal angle from the left support to the left observation point |
| **VL** | Gr | Vertical angle from the left support to the left observation point |
| **H1** | Gr | Horizontal angle to the first intermediate observation point |
| **V1** | Gr | Vertical angle to the first intermediate observation point |
| **H2** | Gr | Horizontal angle to the second intermediate observation point |
| **V2** | Gr | Vertical angle to the second intermediate observation point |
| **H3** | Gr | Horizontal angle to the third intermediate observation point |
| **V3** | Gr | Vertical angle to the third intermediate observation point |
| **HR** | Gr | Horizontal angle from the right support to the right observation point |
| **VR** | Gr | Vertical angle from the right support to the right observation point |

**How angles are measured:**
- **Horizontal angles (H)** are measured perpendicular to the span axis
- **Vertical angles (V)** are measured in the vertical plane containing the span
- Angles are signed (positive/negative) depending on the observation point's direction

The **Help** button (with a ? icon) opens a visual diagram showing how these angles are measured and labeled. Every calculation method (PAPOTO, Tangent aiming Support / Interior / Exterior, PEP) has the same button, opening the diagram of the selected method with its texts in the language of the application (French, or English for any other language). The PAPOTO window can be moved by its title bar; the other ones are fixed. The header of the window shows the title of the diagram in the language of the application (for example "Cable measurements for parameter calculation by the PAPOTO method"), also displayed in a tooltip when hovering the **Help** button.

## Running the Calculation

1. **Fill all mandatory fields** above.
2. Click the **Calculate** button (with a rocket icon).
3. {{app_name}} sends your measurements to the Python calculation engine.
4. Results appear in the **Results** section below.

The **Calculate** button is disabled (grayed out) until all fields contain a value. A note above the form reminds you: "All fields are mandatory for calculus setting".

## Reading the Results

After calculation, the following results are displayed:

### Main Output

| Label | Unit | Meaning |
|---|---|---|
| **Parameter** | m | The cable sag parameter (mean of three pairwise calculations). This is the value used for the next step. |
| **uncertainty parameter** | m | The measurement uncertainty (±), computed by varying each angle by ±0.01 grad and re-calculating 1000 times. The shown value is $2 \times \text{std}$ of valid results. |

### Diagnostic Parameters

| Label | Unit | Meaning |
|---|---|---|
| **Parameter 1-2** | m | Sag parameter computed from measurement points 1 and 2 only. Helps diagnose measurement consistency. |
| **Parameter 2-3** | m | Sag parameter computed from measurement points 2 and 3 only. |
| **Parameter 1-3** | m | Sag parameter computed from measurement points 1 and 3 only (skipping point 2). |

All parameter values are **rounded to one decimal place at the Python level** (e.g., 12.5 m). In the results of the PAPOTO, tangent aiming and PEP methods, the parameters and the uncertainty are displayed in **whole meters**, with the separators of the active language (e.g., 2,001 m in English, 2 001 m in French).

### Validity Criterion

| Label | Meaning |
|---|---|
| **0.5% criterion** | Shows **Yes** (✓ icon) or **No** (✗ icon). The measurement is valid if the three pairwise parameters agree within 0.5% of their mean. A "No" indicates your measurement points may have been misrecorded or that the span geometry makes measurement difficult. |

## Error Messages

If the calculation fails, an error message appears:

**"An error occurred"**

This can happen if:
- Angle values are outside the expected range
- The numerical solver cannot converge
- Input data is inconsistent

Check your entered values and try again. If the error persists, review your field measurements.

## Report and export

Once the measure is saved, **Report** and **Export** include the inputs and results of the PAPOTO method (see {doc}`terrain_data`). In the JSON export, `parameterCalculation.method.papoto` contains the measured and calculated lengths and elevations, the horizontal and vertical angles, the parameters 1-2, 2-3 and 1-3, then the calculated parameter with its uncertainty and its criterion (`threshold` of 0.5%, `status`: criterion met or not). The left support is exported with the label displayed in the form.

## PEP Measurement

The PEP method can only be used if the distance between the points on the cable can be measured with the laser sight. All fields are **mandatory**.

| Label | Unit | Allowed values | Meaning |
|---|---|---|---|
| **Left support** | — | Every support of the section (number truncated to 5 characters) | Defaults to the departure support of the selected span |
| **Horiz. dist. btwn Sight G and Sight D** | m | 0 to 5000, 2 decimals max | Horizontal distance between the left and right sights. The span length computed by {{app_name}} is shown beside it |
| **Vert. dist. btwn Sight G and Sight D** | m | -1000 to 1000, 2 decimals max | Elevation difference between the left and right sights. The computed elevation difference is shown beside it |
| **X Sight 1 to 3** | m | 0 to 5000, 2 decimals max | Horizontal distance of each sight |
| **Y Sight 1 to 3** | m | -1000 to 1000, 2 decimals max | Vertical distance of each sight |

Numeric fields default to **0**. The **Calculate** button is disabled while the left support is empty or a value is out of bounds.

The **Results** section (parameter, uncertainty, parameters 1-2, 2-3 and 1-3, 0.5% criterion with its ✓/✗ icon) is hidden until you click **Calculate**. If the calculation fails (a measured X on a support or outside the span, a point too close to a support, or a parameter outside 20 to 4000 m), an error message is displayed and no result is shown. Editing any PEP input hides the results again and clears the previous result. The inputs stay editable after the calculation.

Each PEP input edit can be saved. The PEP result is available to the **Parameter at 15°C without wind** tab in "auto" mode. Once the measure is saved with valid PEP inputs, the report and the export of the measure are available, as for the other methods; without a calculated result, the result fields are left empty.

## Next Step

Once you have a valid PAPOTO result, proceed to the **Temperature calculation** tab to measure the cable's surface temperature and solar radiation. Then move to the **Parameter at 15°C without wind** tab (where the PAPOTO parameter is automatically pre-filled in "auto" mode) to generate the initial condition for simulation.
