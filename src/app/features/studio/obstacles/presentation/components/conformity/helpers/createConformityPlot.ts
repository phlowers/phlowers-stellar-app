/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import Plotly, { Config, Data, Layout, Shape } from 'plotly.js-dist-min';
import { ObstacleConformityType } from '@infrastructure/database/entities/catalog-obstacle-configuration.entity';
import { PlotlyDrawings } from '@shared/constants/plotly-drawings.constantes';
import { getPlotlyBaseLayout } from '@shared/constants/plotly-base-layout.constantes';
import {
  ConformityCablePoint,
  ConformityPlotResponse,
  ConformityPlotXY,
  ConformityZoneCorner
} from '../conformity-plot.model';

/** Id of the div the conformity cross-section renders into (see conformity.component.html). */
export const CONFORMITY_PLOT_ID = 'conformity-plot';

const HOVER_TEMPLATE = '%{x:.2f} m, %{y:.2f} m<extra></extra>';

/** Reactive inputs that condition the rendering, resolved from the component. */
export interface ConformityPlotOptions {
  /** Rule types currently selected in the conformity multiselect (drives what is drawn). */
  selectedRuleTypes: string[];
  /** Zone color per rule type, from the catalog rule definitions. */
  ruleColors: Record<string, string>;
  /** Obstacle conformity type, selecting the zone / disk styling. */
  conformityType: ObstacleConformityType;
  /** Display name per rule type, used as legend entry. Falls back to the rule type. */
  ruleLabels?: Record<string, string>;
  /** Legend entry of the cable points. */
  cablePointsLabel: string;
  /** Whether the legend is drawn (only when the figure is enlarged). */
  showLegend?: boolean;
}

/** Convert a `#rrggbb` hex color to an `rgba()` string with the given alpha. */
function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const r = Number.parseInt(value.substring(0, 2), 16);
  const g = Number.parseInt(value.substring(2, 4), 16);
  const b = Number.parseInt(value.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Extract the single `{ x, y }` payload of a corner entry (e.g. `{ LowerLeft: { x, y } }`). */
function cornerXY(corner: ConformityZoneCorner): ConformityPlotXY {
  return Object.values(corner)[0] as ConformityPlotXY;
}

/** Filled zone background from the ordered corner polygon (no visible outline of its own). */
function zoneFillTrace(zonePoints: ConformityZoneCorner[], color: string): Data {
  const coords = zonePoints.map(cornerXY);
  const x = coords.map((c) => c.x);
  const y = coords.map((c) => c.y);
  return {
    x: [...x, x[0]],
    y: [...y, y[0]],
    type: 'scatter',
    mode: 'lines',
    fill: 'toself',
    fillcolor: hexToRgba(color, PlotlyDrawings.conformity.fillOpacity),
    line: { width: 0 },
    hoverinfo: 'skip',
    showlegend: false
  };
}

/**
 * Bright hard border traced along the task-provided `zoneBorder` polyline, with a hoverable
 * marker at every intersection (vertex).
 */
function zoneBorderTrace(zoneBorder: ConformityPlotXY[], color: string, legend?: string): Data {
  return {
    x: zoneBorder.map((p) => p.x),
    y: zoneBorder.map((p) => p.y),
    type: 'scatter',
    mode: 'lines+markers',
    line: { color, width: PlotlyDrawings.conformity.borderWidth },
    marker: { color, size: PlotlyDrawings.conformity.borderMarkerSize },
    hovertemplate: HOVER_TEMPLATE,
    ...legendProps(legend)
  };
}

/** Legend entry of a trace when `name` is given; hidden otherwise. */
function legendProps(name?: string): { name?: string; showlegend: boolean } {
  return name === undefined ? { showlegend: false } : { name, showlegend: true };
}

/** Legend-only entry (no point drawn) for a rule whose zone is made of shapes. */
function legendSwatchTrace(name: string, color: string): Data {
  return {
    x: [null],
    y: [null],
    type: 'scatter',
    mode: 'markers',
    marker: { color, size: PlotlyDrawings.conformity.cablePoint.markerSize, symbol: 'square' },
    hoverinfo: 'skip',
    name,
    showlegend: true
  };
}

/** Cable candidate points of a zone (overhang / vegetation), all in the single cable color. */
function zonePointsTrace(points: ConformityCablePoint[], legend?: string): Data {
  return {
    x: points.map((p) => p.x),
    y: points.map((p) => p.y),
    type: 'scatter',
    mode: 'markers',
    marker: {
      color: PlotlyDrawings.conformity.cablePoint.color,
      size: PlotlyDrawings.conformity.cablePoint.markerSize
    },
    hovertemplate: HOVER_TEMPLATE,
    ...legendProps(legend)
  };
}

/** `cable_track` disks (data-unit radius) drawn behind the traces, in the rule color. */
function diskShapes(points: ConformityCablePoint[], color: string): Partial<Shape>[] {
  return points.map((p) => ({
    type: 'circle',
    xref: 'x',
    yref: 'y',
    layer: 'below',
    x0: p.x - p.radius,
    x1: p.x + p.radius,
    y0: p.y - p.radius,
    y1: p.y + p.radius,
    fillcolor: hexToRgba(color, PlotlyDrawings.conformity.fillOpacity),
    line: { color, width: PlotlyDrawings.conformity.borderWidth }
  }));
}

/** Center markers of the `cable_track` disks, in the single cable color (like `zonePointsTrace`). */
function diskCentersTrace(points: ConformityCablePoint[], legend?: string): Data {
  return zonePointsTrace(points, legend);
}

/** Obstacle point(s), drawn on top for every conformity type. */
function obstacleTrace(response: ConformityPlotResponse, showLegend: boolean): Data {
  return {
    x: response.obstacle.points.map((p) => p.x),
    y: response.obstacle.points.map((p) => p.y),
    type: 'scatter',
    mode: 'markers',
    marker: {
      color: PlotlyDrawings.conformity.obstaclePoint.color,
      size: PlotlyDrawings.conformity.obstaclePoint.markerSize,
      symbol: PlotlyDrawings.conformity.obstaclePoint.symbol
    },
    hovertemplate: `${response.obstacle.name}: ${HOVER_TEMPLATE}`,
    ...legendProps(showLegend ? response.obstacle.name : undefined)
  };
}

/**
 * Traces and layout of the conformity cross-section, shared by the on-screen plot and the report image.
 *
 * Only the rules selected in the multiselect are drawn, stacked so the first rule key in
 * `response.conformity` sits on top of the following ones. Styling depends on the conformity type:
 * - `overhang` / `vegetation`: filled zone with a bright border following the task's
 *   `zoneBorder`; cable points as markers in the cable point color.
 * - `cable_track`: no zone box; cable points drawn as rule-colored disks sized by `radius`.
 *
 * When `showLegend` is set, a legend (rules, cable points, obstacle) is drawn in the upper left corner.
 */
export function buildConformityFigure(
  response: ConformityPlotResponse,
  options: ConformityPlotOptions
): { data: Data[]; layout: Partial<Layout> } {
  const isCableTrack = options.conformityType === 'cable_track';
  // Response key order is the stacking priority; draw reversed so the first key lands on top.
  const ruleTypes = Object.keys(response.conformity).filter((rt) => options.selectedRuleTypes.includes(rt));

  const showLegend = options.showLegend ?? false;
  const ruleLabel = (ruleType: string): string => options.ruleLabels?.[ruleType] ?? ruleType;

  const traces: Data[] = [];
  const shapes: Partial<Shape>[] = [];

  // Zones / disks first (reversed → higher-priority rule on top).
  for (const ruleType of [...ruleTypes].reverse()) {
    const rule = response.conformity[ruleType];
    const color = options.ruleColors[ruleType] ?? PlotlyDrawings.conformity.defaultZoneColor;
    if (isCableTrack) {
      shapes.push(...diskShapes(rule.points, color));
      if (showLegend) traces.push(legendSwatchTrace(ruleLabel(ruleType), color));
    } else {
      traces.push(
        zoneFillTrace(rule.zonePlot.zonePoints, color),
        zoneBorderTrace(rule.zonePlot.zoneBorder, color, showLegend ? ruleLabel(ruleType) : undefined)
      );
    }
  }

  // Cable points on top of every zone fill.
  ruleTypes.forEach((ruleType, index) => {
    const rule = response.conformity[ruleType];
    // One shared legend entry for the cable points, carried by the first cable points trace.
    const legend = showLegend && index === 0 ? options.cablePointsLabel : undefined;
    traces.push(isCableTrack ? diskCentersTrace(rule.points, legend) : zonePointsTrace(rule.points, legend));
  });

  traces.push(obstacleTrace(response, showLegend));

  const layout: Partial<Layout> = {
    ...getPlotlyBaseLayout(),
    dragmode: 'zoom',
    hovermode: 'closest',
    margin: { l: 55, r: 15, t: 15, b: 45 },
    xaxis: { zeroline: false },
    yaxis: {
      zeroline: false,
      scaleanchor: 'x',
      scaleratio: 1
    },
    shapes,
    showlegend: showLegend,
    legend: {
      x: 0.01,
      y: 0.99,
      xanchor: 'left',
      yanchor: 'top',
      bgcolor: 'rgba(255, 255, 255, 0.8)'
    }
  };

  return { data: traces, layout };
}

/** Render the conformity cross-section into the `#conformity-plot` div. */
export function createConformityPlot(
  documentRef: Document,
  response: ConformityPlotResponse,
  options: ConformityPlotOptions
): void {
  if (!documentRef.getElementById(CONFORMITY_PLOT_ID)) return;

  const { data, layout } = buildConformityFigure(response, options);
  const config: Partial<Config> = {
    displayModeBar: true,
    displaylogo: false,
    responsive: true,
    staticPlot: false,
    scrollZoom: true,
    modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'],
    modeBarButtonsToAdd: []
  };

  // Plotly.react creates the plot if it doesn't exist yet, or efficiently updates it in place
  // (rather than fully tearing down and rebuilding) when only the rule selection changed.
  void Plotly.react(CONFORMITY_PLOT_ID, data, layout, config);
}

/** Render the cross-section off screen, as a PNG data URL of `width` x `height` pixels times `scale`. */
export function renderConformityImage(
  response: ConformityPlotResponse,
  options: ConformityPlotOptions,
  size: { width: number; height: number; scale: number }
): Promise<string> {
  const { data, layout } = buildConformityFigure(response, options);
  // A still image cannot be panned: the legend goes above the plot area so that it hides no data
  const legend: Partial<Layout['legend']> = { orientation: 'h', x: 0, y: 1, xanchor: 'left', yanchor: 'bottom' };
  return Plotly.toImage({ data, layout: { ...layout, legend } }, { format: 'png', ...size });
}

/** Resize the conformity plot to its container, e.g. after the figure is enlarged/reduced. */
export function resizeConformityPlot(documentRef: Document): void {
  if (documentRef.getElementById(CONFORMITY_PLOT_ID)) Plotly.Plots.resize(CONFORMITY_PLOT_ID);
}

/** Remove the conformity plot from the DOM, guarding on the div's existence. */
export function purgeConformityPlot(documentRef: Document): void {
  if (documentRef.getElementById(CONFORMITY_PLOT_ID)) Plotly.purge(CONFORMITY_PLOT_ID);
}
