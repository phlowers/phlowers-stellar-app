import { PlotlyDrawings } from '@shared/constants/plotly-drawings.constantes';

/** Default pixel ratio of a snapshot (Plotly `toImage` scale). */
export const STUDIO_SNAPSHOT_DEFAULT_SCALE = 2;

/** Size used when the studio plot element is not mounted or has no layout size. */
export const STUDIO_SNAPSHOT_FALLBACK_SIZE = { width: 1200, height: 800 } as const;

/** Prefix of the id of the temporary offscreen plot element. */
export const STUDIO_SNAPSHOT_HOST_ID_PREFIX = 'studio-snapshot-plot-';

/**
 * Font of the annotation icons. `Plotly.toImage` rasterizes the plot as an SVG image, which cannot use the page's web
 * fonts: this one is embedded in the SVG as a data URL, or the icons are missing from the PNG.
 */
export const STUDIO_SNAPSHOT_ICON_FONT = {
  family: PlotlyDrawings.clickableIconAnnotation.fontFamily.replaceAll("'", ''),
  weight: String(PlotlyDrawings.clickableIconAnnotation.fontWeight)
} as const;

/** Prefix of the data URL `Plotly.toImage` returns for the `svg` format. */
export const SVG_DATA_URL_PREFIX = 'data:image/svg+xml,';

/** Reasons a snapshot is rejected. */
export enum StudioSnapshotErrorCode {
  /** Another snapshot is still running. */
  AlreadyCapturing = 'already-capturing',
  /** Free positioning mode owns the plot view. */
  FreePositioningActive = 'free-positioning-active',
  /** No studio section is loaded. */
  NoSection = 'no-section',
  /** The projection returned an error or no data. */
  ProjectionFailed = 'projection-failed',
  /** Plotly failed to render or rasterize the plot. */
  RenderFailed = 'render-failed'
}
