# IST reduction

## Purpose

Hot spots (infrared inspection) are more or less urgent to handle (classes A and B). To save time,
the IST of a line can be reduced to move from class A to class B. The **IST reduction** tool gives
directly the reduced IST value to provide to operations, for the winter, the intermediate season and
the summer.

No study is needed: the tool works on its own, from a cable of the catalog and the values typed in
the form.

:::{warning}
This calculation only applies to anchor or junction sleeves.
:::

:::{note}
The calculation engine is not delivered yet. Until then, the tool always returns the same
placeholder values, whatever the values typed in the form. The results frame says so in a warning.
:::

---

## Access

1. Open the **Tools** page from the main menu.
2. On the **IST reduction** card, click **Open**.

The tool opens in a window over the page. Close it with the cross of the window or the **Escape** key
to resume your work. A click outside the window does not close it.

---

## Field descriptions

### Cable name

Mandatory. The cable, chosen in the catalog. Type in the list to filter it. None is selected by
default.

### Link - ADR and LIT - ADR

Optional. Choose a link and a LIT of the catalog, and clear them with the cross of the field. They do
not change the calculation.

### STH report: current during the visit

Mandatory. The current measured during the visit, in a single cable, in A. A whole number between
**0** and **4000**.

### STH report: measured temperature delta

Mandatory. The measured temperature delta, in °C. A number between **-300** and **300**, with up to
**2 decimals**.

### Thermal limit of the equipment

Mandatory. **100** by default.

### Wind perpendicular to the cable

In m/s. A number between **0** and **20**, with up to **1 decimal**. **0.6** by default.

### Outdoor temperature

One value per season, in °C, with its default value displayed under the field:

- **Winter**: a number between **0** and **250**, with up to 2 decimals. **10** by default.
- **Intermediate season**: a whole number between **-50** and **99**. **20** by default.
- **Summer**: a whole number between **-50** and **99**. **30** by default.

### Solar flux

One whole number per season, between **0** and **1500**, in W/m²: **400** in winter, **600** in the
intermediate season, **30** in summer by default.

---

## Calculate

The **Calculate** button stays unavailable until all the mandatory fields are filled with valid
values and the calculation engine is loaded (a few seconds after the application starts). A message
under a field tells which bound is not respected.

Click **Calculate**: the form is locked during the calculation, then the results appear in the same
window. If the calculation fails, an error message is displayed and no result is shown.

---

## Results

The **Results** frame only appears after a successful calculation. It is hidden again as soon as a
field of the form changes: click **Calculate** again to update it.

It shows the **reduced IST value so as not to exceed the equipment limit**, in A and rounded to the
whole number, for the **winter**, the **intermediate season** and the **summer**.

### Comment

A free text of up to **1000 characters**, empty by default, to be used in the report. The counter
under the field shows the number of characters typed out of 1000. Typing a comment does not hide the
results.

### Report

The **Report** button is not available yet.

---

## Typical workflow

1. Open the tool from **Tools** → **IST reduction**.
2. Choose the cable, and the link and LIT if useful.
3. Fill in the current and the temperature delta of the STH report, and check the thermal limit.
4. Check the wind, the outdoor temperatures and the solar fluxes of the three seasons.
5. Click **Calculate** and read the three values.
6. Close the window to resume your work.
