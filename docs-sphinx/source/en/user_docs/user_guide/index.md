---
html_theme.sidebar_secondary.remove: true
---

# User Guide

Step-by-step guides for using the {{app_name}} application.

 - {doc}`Welcome <welcome>` — Introduction to the {{app_name}} application and its main features.
 - {doc}`Application Update <application_update>` — Understand how app files and catalog data are updated safely.
 - {doc}`Free positioning <plot/free-positioning>` — Place obstacles, floor, loads and distance markers on a frozen span.
 - {doc}`Field measuring <field_measure/index>` — Compute the parameter at 15°C without wind from terrain measurements.
 - {doc}`RRTS cut strands <cut_strands>` — Calculate the residual strength of a cable with cut strands, and the working load that follows.
 - {doc}`Conformity check <conformity>` — Check the distance between an obstacle and the cable against the regulatory rules, and read the table and the graph.
 - {doc}`Forest trenches <forest_trenches>` — Check, point by point along one or more spans, the cable position against the ground and the conformity distances.
 - {doc}`Wind speed / pressure conversion <wind_conversion>` — Convert a Météo France gust into the engineering wind speed and the pressure on the cables.
 - {doc}`Maximum intensity reduction <ist_reduction>` — Compute the reduced maximum intensity of a cable for the winter, the intermediate season and the summer.

```{toctree}
:maxdepth: 2
:hidden:

welcome
obstacles
application_update
charge-cable-manip-at-span
cut_strands
conformity
forest_trenches
wind_conversion
ist_reduction
plot/free-positioning
field_measure/index
```
