import type { Camera } from 'plotly.js-dist-min';
import type { ScalingFactors, SelectedDisplayOptions, Side, View, Zoom2d } from '@shared/types/plot.types';
import type { DistanceType } from '@shared/components/studio/section/helpers/distance.types';

/** Fully resolved options of a studio snapshot. */
export interface StudioSnapshotOptions {
  /** Zero-based index of the first support of the span window. */
  startSupport: number;
  /** Zero-based index of the last support of the span window (excluded from the spans drawn). */
  endSupport: number;
  view: View;
  side: Side;
  /** Whether the plot axis direction is inverted. */
  invert: boolean;
  /** Objects drawn on the plot (loads, base state, background, measure points, floor, obstacles). */
  displayOptions: SelectedDisplayOptions;
  /** 3D camera; `null` for the default camera. Only used in 3D. */
  camera: Camera | null;
  /** 2D axis ranges; `null` for autorange. Only used in 2D. */
  zoom2d: Zoom2d | null;
  /** UUID of the highlighted obstacle (or floor), or `null`. */
  obstacleUuid: string | null;
  /** Index of the highlighted point of the selected obstacle. */
  obstaclePointIndex: number;
  /** Distance whose lines are drawn from the projection result, or `null` for none. */
  distanceType: DistanceType | null;
  /** Axis scaling factors, as set in the studio view menu. */
  scalingFactors: ScalingFactors;
  /** Width of the plot, in CSS pixels. */
  width: number;
  /** Height of the plot, in CSS pixels. */
  height: number;
  /** Pixel ratio of the PNG: its size is `width * scale` by `height * scale`. */
  scale: number;
}

/**
 * Overrides of a studio snapshot. Every omitted option defaults to the current studio view state;
 * `displayOptions` is merged field by field over the current ones.
 */
export type StudioSnapshotOverrides = Partial<Omit<StudioSnapshotOptions, 'displayOptions'>> & {
  displayOptions?: Partial<SelectedDisplayOptions>;
};

/** Result of a studio snapshot. */
export interface StudioSnapshotResult {
  /** PNG image, as a `data:image/png;base64,...` URL. */
  dataUrl: string;
  /** Width of the PNG, in pixels (`width * scale`). */
  width: number;
  /** Height of the PNG, in pixels (`height * scale`). */
  height: number;
}

/** Current studio view state, the source of every default of a snapshot. */
export interface StudioSnapshotCurrentState extends Omit<StudioSnapshotOptions, 'width' | 'height' | 'scale'> {
  /** Size of the studio plot element, or `null` when it is not mounted. */
  plotSize: { width: number; height: number } | null;
}
