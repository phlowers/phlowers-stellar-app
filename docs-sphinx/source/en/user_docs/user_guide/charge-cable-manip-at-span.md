# Cable Length Modification — "Cable manip. at span" Tab

## Purpose

This tab allows you to simulate the effect of **lengthening or shortening a cable** on a given span. The modification is applied locally to the selected span and results in a visible change to the cable sag on the chart.

---

## Access

1. Open a study in the application.
2. Navigate to the **Studio** tab.
3. Select the **Loads** view.
4. Click on the **Cable manip. at span** tab.

---

## Field descriptions

### Span

Select the span on which you want to apply the modification. The dropdown displays spans in the format **Left support number → Right support number**. A search field is available to filter the list.

### Reference support

Choose the support used as the reference point for the distance measurement:

- **Left**: the support on the left side of the span.
- **Right**: the support on the right side of the span.

### Modification type

Specify whether you want to:

- **Lengthen** the cable (add length).
- **Shorten** the cable (remove length).

### Length (m)

Enter the modification value in metres. The value must be between **0** and **1,000 m**.

### Distance to reference support (m)

Enter the distance in metres from the reference support where the modification is applied. The value must be between **0** and **5,000 m**.

---

## Distance between points

In the **Position of the manipulation fixed point** block, the **Dist. calc. between points** button gives an indicative **3D distance** (in metres) between the manipulated point of the cable and the fixed point whose position you entered. The result is shown in the **Distance** field, which is read-only.

- The button is only available when the span, the reference support, the distance to the reference support and the fixed point position (longitudinal distance, lateral distance, altitude) are filled in and valid.
- The distance is displayed in metres with at most two decimals. Without a result, the field shows **- m**.
- As soon as an input changes, the span changes or the form is reset, the field goes back to **- m**: click the button again to refresh it.
- This calculation is optional. The distance is neither saved nor used by **Calculate**, **Delete** or the sling length validation.
- If the calculation fails, an error is shown and the field keeps **- m**.

---

## Buttons

| Button | Role |
|---|---|
| **Dist. calc. between points** | Calculates the indicative distance between the manipulated point of the cable and the fixed point. Nothing is saved. |
| **Reset** | Resets the form to default values or to the last saved modification for this span. |
| **Delete** | Removes the saved modification for the selected span, saves the load case without it and updates the chart. This button is only available when a modification has already been saved. |
| **Calculate** | Runs the calculation, updates the chart to reflect the modification applied to the span and, if the calculation succeeds, saves the entered modification in the load case. |

---

## Typical workflow

1. Select the **span** to modify from the dropdown.
2. Choose the **reference support** (Left or Right).
3. Select the **modification type** (Lengthen or Shorten).
4. Enter the **length** of the modification (in metres).
5. Enter the **distance to the reference support** (in metres).
6. Click **Calculate** to save the modification in the load case and visualise its effect on the chart.

:::{note}
When you switch to a different span, the form automatically reloads with any modification previously saved for that span.
:::

:::{note}
Only one modification can be saved per span. Calculating a new modification on a span replaces the previous one.
:::

:::{note}
If the calculation fails, the error is shown and nothing is saved: the form and the chart go back to the last valid values of the load case. The same applies to **Delete**.
:::
