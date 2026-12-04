# Wind speed / pressure conversion

## Purpose

The **Wind speed / pressure conversion** tool converts a wind gust measured by Météo France in open
country into:

- the **"engineering" wind speed**, averaged over 10 minutes in open country;
- the **pressure on the cables**.

No study is needed: the tool works on its own, from the values typed in the form.

:::{note}
The calculation engine is not delivered yet. Until then, the tool always returns the same
placeholder values (8.1 m/s and 90 Pa), whatever the values typed in the form.
:::

---

## Access

1. Open the **Tools** page from the main menu.
2. On the **Wind speed / pressure conversion** card, click **Open**.

The tool opens in a window over the page. Close it with the cross of the window or the **Escape** key to resume your work. A click outside the
window does not close it.

---

## Field descriptions

All the fields are mandatory.

### Gust "Météo France" measured in open country

The gust measured in open country, in km/h. A whole number between **0** and **300**. The field is
empty by default. The **Météo France** link, above the field, opens the Météo France website in a
new tab.

### Wind incidence / cable (90 = Perpendicular)

The angle between the wind and the cable, in degrees. A whole number between **0** and **90**. The
field is empty by default. The diagram on the right of the form shows the angle: it is the same
whatever the value typed.

### Terrain roughness

The roughness category of the terrain, among 5 values. None is selected by default.

- 0 - Sea, coastal area, lake or body of water
- II - Open country
- IIIa - Countryside with hedges, vineyard, bocage or scattered housing
- IIIb - Urban or industrial area, dense bocage or orchard
- IV - City with buildings, forest

### Total height of the highest support of the studied area

The height of the highest support, in meters. A number between **0** and **200**, with up to **2
decimals**. The field is empty by default.

### Construction voltage

**225 / 400 KV** (default) or **63 / 90 KV**.

### Force coefficient

**Strong winds (storm)** or **Weak winds (working conditions)** (default).

### Diagram

The diagram shows the cable, the wind direction, the incidence and the line perpendicular to the
cable. Its texts follow the language of the application.

---

## Calculate

The **Calculate** button stays unavailable until all the fields are filled with valid values and the
calculation engine is loaded (a few seconds after the application starts). A
message under a field tells which bound is not respected.

Click **Calculate**: the form is locked during the calculation, then the results appear in the same
window. If the calculation fails, an error message is displayed and no result is shown.

---

## Results

The **Results** frame only appears after a successful calculation. It is hidden again as soon as a
field of the form changes: click **Calculate** again to update it.

### "Engineering" speed averaged over 10 minutes in open country

In m/s, with 1 decimal.

### Pressure on the cables

In Pa, with no decimal.

### Comment

A free text of up to **1000 characters**, empty by default, to be used in the report. The counter
under the field shows the number of characters typed out of 1000. Typing a comment does not hide the
results.

### Report

The **Report** button, at the bottom right of the **Results** frame, is not available yet.

---

## Typical workflow

1. Open the tool from **Tools** → **Wind speed / pressure conversion**.
2. Fill in the gust, the wind incidence, the terrain roughness and the height of the highest support.
3. Check the construction voltage and the force coefficient.
4. Click **Calculate** and read the results.
5. Close the window to resume your work.
