import type { GetSectionOutput, ObstacleOutput } from '@services/worker_python/tasks/types';
import {
  STUDIO_SNAPSHOT_DEFAULT_SCALE,
  STUDIO_SNAPSHOT_FALLBACK_SIZE,
  SVG_DATA_URL_PREFIX
} from './studio-snapshot.constantes';
import type {
  StudioSnapshotCurrentState,
  StudioSnapshotOptions,
  StudioSnapshotOverrides
} from './studio-snapshot.interfaces';

/**
 * Resolves the snapshot options: each override wins, every other option defaults to the current studio state.
 *
 * The current camera (3D) and zoom (2D) describe the view the user looks at: they only default when the snapshot
 * shows that same view, side and span window. Otherwise they default to the default camera / autorange, and an
 * explicit `camera` / `zoom2d` override (even `null`) is always honoured.
 */
export const resolveStudioSnapshotOptions = (
  overrides: StudioSnapshotOverrides,
  current: StudioSnapshotCurrentState
): StudioSnapshotOptions => {
  const startSupport = overrides.startSupport ?? current.startSupport;
  const endSupport = overrides.endSupport ?? current.endSupport;
  const view = overrides.view ?? current.view;
  const side = overrides.side ?? current.side;
  const isCurrentView =
    view === current.view &&
    side === current.side &&
    startSupport === current.startSupport &&
    endSupport === current.endSupport;

  return {
    startSupport,
    endSupport,
    view,
    side,
    invert: overrides.invert ?? current.invert,
    displayOptions: { ...current.displayOptions, ...overrides.displayOptions },
    camera: overrides.camera !== undefined ? overrides.camera : isCurrentView ? current.camera : null,
    zoom2d: overrides.zoom2d !== undefined ? overrides.zoom2d : isCurrentView ? current.zoom2d : null,
    obstacleUuid: overrides.obstacleUuid !== undefined ? overrides.obstacleUuid : current.obstacleUuid,
    obstaclePointIndex: overrides.obstaclePointIndex ?? current.obstaclePointIndex,
    distanceType: overrides.distanceType !== undefined ? overrides.distanceType : current.distanceType,
    scalingFactors: overrides.scalingFactors ?? current.scalingFactors,
    width: overrides.width ?? current.plotSize?.width ?? STUDIO_SNAPSHOT_FALLBACK_SIZE.width,
    height: overrides.height ?? current.plotSize?.height ?? STUDIO_SNAPSHOT_FALLBACK_SIZE.height,
    scale: overrides.scale ?? STUDIO_SNAPSHOT_DEFAULT_SCALE
  };
};

/**
 * Merges the projected obstacles into the current output, like the studio does when it stores a projection.
 * Returns the output unchanged when there is no obstacle.
 */
export const mergeObstaclesIntoLitData = (
  current: GetSectionOutput,
  obstacles: ObstacleOutput['obstacles']
): GetSectionOutput => (obstacles.length > 0 ? { ...current, obstacles } : current);

/** Inline style of the offscreen plot element: laid out at full size (WebGL needs it) but outside the viewport. */
export const getSnapshotHostStyle = (width: number, height: number): string =>
  `position:fixed;left:-100000px;top:0;width:${width}px;height:${height}px;pointer-events:none;`;

const URL_IN_SRC = /url\(["']?([^"')]+)["']?\)/;

/**
 * Finds the absolute URL of the font file a `@font-face` rule of the given family and weight loads.
 * Style sheets that cannot be read (cross-origin) are skipped.
 * @returns The URL, or `null` when no such rule exists.
 */
export const findFontFaceUrl = (
  styleSheets: ArrayLike<CSSStyleSheet>,
  family: string,
  weight: string,
  baseUri: string
): string | null => {
  for (const sheet of Array.from(styleSheets)) {
    let rules: CSSRule[];
    try {
      rules = Array.from(sheet.cssRules);
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (!rule.cssText.startsWith('@font-face')) continue;
      const { style } = rule as CSSFontFaceRule;
      const ruleFamily = style.getPropertyValue('font-family').replaceAll(/["']/g, '');
      const match = URL_IN_SRC.exec(style.getPropertyValue('src'));
      if (ruleFamily === family && style.getPropertyValue('font-weight') === weight && match) {
        return new URL(match[1], sheet.href ?? baseUri).href;
      }
    }
  }
  return null;
};

/** `@font-face` rule embedding the font as a data URL. */
export const buildFontFaceCss = (family: string, weight: string, fontDataUrl: string): string =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(${fontDataUrl});}`;

/** Decodes the data URL `Plotly.toImage` returns for the `svg` format. */
export const decodeSvgDataUrl = (dataUrl: string): string =>
  decodeURIComponent(dataUrl.slice(SVG_DATA_URL_PREFIX.length));

/** Embeds a style sheet in an SVG document, right after its opening `<svg>` tag. */
export const injectStyleInSvg = (svg: string, css: string): string =>
  svg.replace(/<svg[^>]*>/, (openingTag) => `${openingTag}<defs><style>${css}</style></defs>`);
