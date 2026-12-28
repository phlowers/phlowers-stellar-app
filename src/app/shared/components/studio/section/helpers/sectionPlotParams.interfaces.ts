import type { Camera } from 'plotly.js-dist-min';
import type { Section } from '@shared/domain';
import type { Obstacle } from '@shared/domain/models/obstacle.model';
import type { ChargeData } from '@shared/domain/models/charge.model';
import type { AspectRatio, PlotOptions, ScalingFactors, SelectedDisplayOptions } from '@shared/types/plot.types';
import type { Distance, GetSectionOutput, ObstacleOutput } from '@services/worker_python/tasks/types';
import type { CreatePlotParams } from './createPlot';
import type { DistanceType } from './distance.types';

/** Everything the section plot needs, read from the studio state (live plot) or from explicit options (snapshot). */
export interface SectionPlotParamsInput {
  /** Current output to draw. */
  litData: GetSectionOutput;
  /** Base state output, drawn as shadow traces when `displayOptions.baseState` is on. */
  baseLitData: GetSectionOutput | null;
  plotOptions: PlotOptions;
  displayOptions: SelectedDisplayOptions;
  section: Section | null;
  /** Unsaved load data whose span loads and cable modifications are displayed. */
  temporaryLoadData: ChargeData | null;
  /** Obstacles to annotate, already merged with the obstacle form when relevant. */
  obstacles: Obstacle[];
  currentObstacleUuid: string | null;
  currentObstaclePointIndex: number;
  selectedFloorUuid: string | null;
  selectedFloorPointIndex: number | null;
  /** UUID of the support selected in the distance-measuring tab, or `null`. */
  measureSupportUuid: string | null;
  /** Registered measurement points, drawn only when the measure support is in the visible span window. */
  distanceMeasuringPoints: ObstacleOutput['obstacles'];
  distances: Distance[];
  distanceType: DistanceType | null;
  aspectRatio: AspectRatio;
  scalingFactors: ScalingFactors;
  camera: Camera | null;
  /** Forces Plotly to reset to `camera` instead of preserving its cached UI state. */
  pendingRestore: boolean;
}

/** Parameters of `createPlot` that do not depend on the DOM element or on translation. */
export type SectionPlotParams = Omit<CreatePlotParams, 'documentRef' | 'plotId' | 'translocoService'>;
