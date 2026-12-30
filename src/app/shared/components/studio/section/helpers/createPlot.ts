import Plotly, { Camera, Data, Layout, ModeBarDefaultButtons, ModeBarButton, Icon } from 'plotly.js-dist-min';
import { PlotlyDrawings } from '@shared/constants/plotly-drawings.constantes';
import { getPlotlyBaseLayout } from '@shared/constants/plotly-base-layout.constantes';
import { AspectRatio, ScalingFactors, Side, SelectedDisplayOptions, View, Zoom2d } from '@shared/types/plot.types';
import { Distance, GetSectionOutput, ObstacleOutput } from '@services/worker_python/tasks/types';
import { createLoadAnnotations } from './createLoadAnnotations';
import { createCableModificationAnnotations } from './createCableModificationAnnotations';
import { createCableSupportManipAnnotations } from './createCableSupportManipAnnotations';
import { createCableSpanManipAnnotations, createCableSpanManipShapes } from './createCableSpanManipAnnotations';
import { createCutStrandsAnnotations, createCutStrandsShapes } from './createCutStrandsAnnotations';
import { CableModification, CableSupportManipulation, SpanLoad } from '@shared/domain';
import { RrtsCutStrandsData } from '@shared/domain/models/section.model';
import { Obstacle } from '@shared/domain/models/obstacle.model';
import { createDistanceVisuals } from './createDistanceTraces';
import { createDistanceMeasuringPointsTraces } from './createDistanceMeasuringPointsTraces';
import { createObstaclesAnnotations } from './obstacles';
import {
  createFloorAnnotations,
  createFloorTraces,
  CreateFloorTracesParams,
  FloorPointLabel
} from './createFloorTraces';
import { Floor } from '@shared/domain/models/floor.model';
import { Support } from '@shared/domain/models/support.model';
import { PLOT_AXIS_CONFIG } from './plot.constants';
import { DistanceType } from './distance.types';
import { TranslocoService } from '@jsverse/transloco';
import { getLiveCamera } from '@services/plot/plot-options.utils';

/**
 * Parameters required to create or update a Plotly section plot.
 * @category Studio
 */
export interface CreatePlotParams {
  /** Document reference injected by Angular for SSR-safe DOM access. */
  documentRef: Document;
  /** The DOM element ID of the plot container. */
  plotId: string;
  /** Array of data objects to render in the plot. */
  data: Data[];
  /** Raw section output data from the Python computation engine. */
  litData: GetSectionOutput;
  /** Whether to invert the plot axis direction. */
  invert: boolean;
  /** The rendering dimension of the plot. */
  view: View;
  /** The current camera position, or `null` to use the default. */
  camera: Camera | null;
  /** The viewing side of the plot. */
  side: Side;
  /** Array of span loads; `null` entries indicate spans with no load. */
  spanLoads: (SpanLoad | null)[];
  /** Zero-based index of the first support to display. */
  startSupport: number;
  /** Zero-based index of the last support to display. */
  endSupport: number;
  /** List of obstacles to annotate on the plot. */
  obstacles: Obstacle[];
  /** Floors to render as their own line/ribbon traces (not as obstacle annotations). */
  floors?: Floor[];
  /** UUID of the currently selected obstacle (floors are registered as obstacles), or `null`. */
  currentObstacleUuid: string | null;
  /** Index of the currently selected obstacle position point. */
  currentObstaclePointIndex: number;
  /** UUID of the floor whose point is active in the floor form, or `null`. */
  selectedFloorUuid?: string | null;
  /** Index of the active floor point within the selected floor, or `null`. */
  selectedFloorPointIndex?: number | null;
  /** Domain support models for altitude lookups. */
  supports?: Support[];
  /** Aspect ratio from Python's getAspectRatio, rescaled by `normalizeAspectRatio`. Used for 3D scene aspectratio/aspectmode. */
  aspectRatio?: AspectRatio;
  /** User-controlled scaling factors. Used for 2D scaleratio computation. */
  scalingFactors?: ScalingFactors;
  /** Distance data from Python calculation for drawing distance lines. */
  distances: Distance[];
  /** Which distance type is currently selected for visualization. */
  distanceType: DistanceType | null;
  /** Registered distance/angle measurement point groups, rendered like obstacles. */
  distanceMeasuringPoints?: ObstacleOutput['obstacles'];
  /** Currently selected display overlay toggles (loads, base state, background, measure points). */
  selectedDisplayOptions?: SelectedDisplayOptions;
  /** Persisted cable length modifications to display as clickable annotations. */
  cableModifications?: readonly CableModification[];
  /** Lookup mapping a span uuid (left support uuid) to its absolute support index. */
  spanUuidToIndex?: ReadonlyMap<string, number>;
  /** Saved cable support manipulations of the displayed load case, shown as clickable annotations on their support. */
  cableSupportManips?: readonly CableSupportManipulation[];
  /** Saved RRTS cut strands, whose marking is drawn when it asks for one. */
  cutStrands?: RrtsCutStrandsData | null;
  /**
   * When `true`, forces Plotly to reset to the layout camera instead of preserving
   * any cached UI state. Set on the first render after a back-navigation that has a
   * saved camera to restore. Plotly detects the uirevision change (`'restore'` vs
   * `'stable'`) and applies the layout camera instantly — no relayout animation.
   */
  pendingRestore?: boolean;
  /** Transloco service instance used to translate modebar button labels at render time. */
  translocoService?: TranslocoService;
}

// Same label as the quick-measures point select, so both name a floor point identically.
const floorPointLabel =
  (translocoService?: TranslocoService): FloorPointLabel =>
  (distance) => {
    const value = (distance ?? 0).toFixed(2);
    return translocoService?.translate('studio.floor.point-title', { distance: value }) ?? `point ${value}`;
  };

const toFloorParams = (plotParams: CreatePlotParams): CreateFloorTracesParams => ({
  litData: plotParams.litData,
  floors: plotParams.floors,
  supports: plotParams.supports,
  startSupport: plotParams.startSupport,
  endSupport: plotParams.endSupport,
  view: plotParams.view,
  side: plotParams.side,
  selectedFloorUuid: plotParams.selectedFloorUuid ?? null,
  selectedPointIndex: plotParams.selectedFloorPointIndex ?? null,
  pointLabel: floorPointLabel(plotParams.translocoService)
});

const normalCamera = () => ({
  center: {
    x: 0,
    y: 0,
    z: 0
  },
  eye: {
    x: 0.02,
    y: -3.5,
    z: 0.2
  },
  up: {
    x: 0,
    y: 0,
    z: 1
  }
});

/**
 * Camera the studio opens with (profile view), flipped when the plot axis is inverted.
 * Also the one the modebar "reset view" button goes back to: Plotly's own default camera is an unrelated diagonal view.
 */
const defaultCamera = (invert: boolean): Partial<Camera> => {
  const base = normalCamera();
  const y = Math.abs(base.eye.y);
  return { ...base, eye: { ...base.eye, y: invert ? y : y * -1 } };
};

const createScene = (
  plotParams: CreatePlotParams,
  distanceAnnotations: Partial<Plotly.Annotations>[]
): Partial<Layout['scene']> => {
  // On initial render (camera === null), apply the default camera with the invert
  // flip so the scene faces the correct direction. On subsequent renders, pass the
  // live interactive camera UNMODIFIED so Plotly's stored layout camera always
  // matches the user's current view. This prevents any modebar viewport operation
  // from resetting to a stale or default camera value.
  let sceneCamera: Partial<Camera>;
  if (plotParams.camera === null) {
    sceneCamera = defaultCamera(plotParams.invert);
  } else {
    sceneCamera = plotParams.camera;
  }

  const axisConfig = plotParams.selectedDisplayOptions?.transparentBackground
    ? { ...PLOT_AXIS_CONFIG, backgroundcolor: PlotlyDrawings.plot.backgroundTransparent, showbackground: false }
    : PLOT_AXIS_CONFIG;

  return {
    aspectmode:
      plotParams.scalingFactors?.aspectMode &&
      (['auto', 'data', 'cube', 'manual'] as const).includes(
        plotParams.scalingFactors.aspectMode as 'auto' | 'data' | 'cube' | 'manual'
      )
        ? (plotParams.scalingFactors.aspectMode as 'auto' | 'data' | 'cube' | 'manual')
        : 'manual',
    xaxis: axisConfig,
    yaxis: axisConfig,
    zaxis: axisConfig,
    aspectratio: {
      x: plotParams.aspectRatio?.x ?? 3,
      y: plotParams.aspectRatio?.y ?? 0.2,
      z: plotParams.aspectRatio?.z ?? 0.5
    },
    annotations: [
      ...createLoadAnnotations(plotParams),
      ...createCableModificationAnnotations(
        plotParams,
        plotParams.cableModifications ?? [],
        plotParams.spanUuidToIndex ?? new Map()
      ),
      ...createCableSupportManipAnnotations(
        plotParams,
        plotParams.cableSupportManips ?? [],
        plotParams.spanUuidToIndex ?? new Map()
      ),
      ...createCableSpanManipAnnotations(plotParams),
      ...createCutStrandsAnnotations(plotParams),
      ...createObstaclesAnnotations(plotParams),
      ...createFloorAnnotations(toFloorParams(plotParams)),
      ...distanceAnnotations
    ],
    camera: sceneCamera
  };
};

const BUTTON_TITLE_TRANSLATIONS = [
  { key: 'shared.studio.orbital-rotation', fallback: 'Orbital rotation' },
  { key: 'shared.studio.turntable-rotation', fallback: 'Turntable rotation' },
  { key: 'shared.studio.zoom', fallback: 'Zoom' },
  { key: 'shared.studio.pan', fallback: 'Pan' },
  { key: 'shared.studio.reset-view', fallback: 'Reset view' }
] as const;

const translateButtonTitles = (translocoService?: TranslocoService): string[] =>
  BUTTON_TITLE_TRANSLATIONS.map(({ key, fallback }) => (translocoService ? translocoService.translate(key) : fallback));

/**
 * Builds the Plotly config including custom orbit/turntable/zoom/pan/reset view modebar buttons.
 * Defined as a function so that `Plotly.Icons` is accessed at call-time
 * rather than at module-evaluation time (which breaks test mocks).
 *
 * ⚠️ DO NOT restore `zoom3d`, `pan3d`, `orbitRotation` or `tableRotation` to their native
 * Plotly behaviour. The native buttons call `Plotly.relayout({"scene.dragmode": ...})`
 * which triggers `updateFx()` and resets the 3D camera (POV, angle, zoom) — bug #703.
 * The custom replacements use `setDragmodeDirect()` to bypass `relayout` and preserve
 * the camera. Tests in `createPlot.spec.ts` guard against this regression.
 *
 * Likewise the native `resetCameraDefault3d` / `resetCameraLastSave3d` stay removed: the first one goes to Plotly's
 * own diagonal camera, the second one to the first camera of the plot (a bad restored one included). The custom
 * reset view button replaces them with the studio's own default view.
 *
 * @param titles - Pre-translated button titles (see `translateButtonTitles`), in
 *   orbit/turntable/zoom/pan/reset view order. Translation happens once in `getConfig` so this
 *   is only invoked — and new button/closure objects only allocated — when the
 *   titles actually change (bug #1032).
 */
const buildConfig = (titles: string[]) => {
  const [orbitTitle, turntableTitle, zoomTitle, panTitle, resetViewTitle] = titles;
  /**
   * Switches the 3D scene dragmode by directly setting the internal
   * orbit-camera-controller mode. This bypasses Plotly.relayout and its
   * updateFx() which forces camera.up = [0,0,1] on turntable switch,
   * causing an unwanted camera/zoom reset.
   * @param keyBindingMode - Controls what the primary mouse drag action does.
   *   Use 'rotate' for orbit/turntable, 'zoom' for zoom, 'pan' for pan.
   */
  const setDragmodeDirect = (gd: Plotly.PlotlyHTMLElement, mode: string, keyBindingMode = 'rotate'): void => {
    const gdInternal = gd as unknown as {
      layout?: { scene?: { dragmode?: string } };
      _fullLayout?: { scene?: { dragmode?: string; _scene?: { camera?: { mode?: string; keyBindingMode?: string } } } };
      _modeBar?: { updateActiveButton?: () => void };
    };
    const scene = gdInternal._fullLayout?.scene;
    if (scene?._scene?.camera) {
      scene._scene.camera.mode = mode;
      scene._scene.camera.keyBindingMode = keyBindingMode;
    }
    // Update layout objects so uirevision preserves the mode across Plotly.react calls
    if (scene) {
      scene.dragmode = mode;
    }
    if (gdInternal.layout?.scene) {
      gdInternal.layout.scene.dragmode = mode;
    }
    // Refresh modebar active-button highlighting without triggering a full relayout
    gdInternal._modeBar?.updateActiveButton?.();
  };

  const orbitButton: ModeBarButton = {
    name: 'customOrbitRotation',
    title: orbitTitle,
    icon: Plotly.Icons['3d_rotate'] as Icon,
    attr: 'scene.dragmode',
    val: 'orbit',
    click: (gd) => {
      setDragmodeDirect(gd, 'orbit');
    }
  };

  const turntableButton: ModeBarButton = {
    name: 'customTurntableRotation',
    title: turntableTitle,
    icon: Plotly.Icons['z-axis'] as Icon,
    attr: 'scene.dragmode',
    val: 'turntable',
    click: (gd) => {
      setDragmodeDirect(gd, 'turntable');
    }
  };

  const zoom3dButton: ModeBarButton = {
    name: 'customZoom3d',
    title: zoomTitle,
    icon: Plotly.Icons['zoombox'] as Icon,
    attr: 'scene.dragmode',
    val: 'zoom',
    click: (gd) => {
      setDragmodeDirect(gd, 'zoom', 'zoom');
    }
  };

  const pan3dButton: ModeBarButton = {
    name: 'customPan3d',
    title: panTitle,
    icon: Plotly.Icons['pan'] as Icon,
    attr: 'scene.dragmode',
    val: 'pan',
    click: (gd) => {
      setDragmodeDirect(gd, 'pan', 'pan');
    }
  };

  /**
   * Back to the studio's default view: the opening camera in 3D, the full extent of the axes in 2D.
   * Goes through `Plotly.relayout` on purpose (it is a camera/zoom change the user asks for): the resulting
   * `plotly_relayout` event makes the plot component refresh the camera / zoom signals, hence the persisted view.
   */
  const resetViewButton: ModeBarButton = {
    name: 'customResetView',
    title: resetViewTitle,
    icon: Plotly.Icons['home'] as Icon,
    click: (gd) => {
      const { _fullLayout: fullLayout, layout } = gd as unknown as {
        _fullLayout?: { scene?: unknown };
        layout?: { meta?: { invert?: boolean } };
      };
      const invert = layout?.meta?.invert ?? false;
      if (fullLayout?.scene) {
        void Plotly.relayout(gd, { 'scene.camera': defaultCamera(invert) } as Record<string, unknown>);
      } else {
        void Plotly.relayout(gd, {
          'xaxis.autorange': invert ? 'reversed' : true,
          'yaxis.autorange': true
        } as Record<string, unknown>);
      }
    }
  };

  return {
    displayModeBar: true,
    displaylogo: false,
    fillFrame: false,
    responsive: true,
    modeBarButtonsToRemove: [
      'lasso2d',
      'select2d',
      'sendDataToCloud',
      'hoverClosestCartesian',
      'hoverCompareCartesian',
      'resetLastSave',
      'autoScale2d',
      'resetCameraDefault3d',
      'resetCameraLastSave3d',
      'resetScale2d',
      'orbitRotation',
      'tableRotation',
      'zoom3d',
      'pan3d'
    ] as ModeBarDefaultButtons[],
    modeBarButtonsToAdd: [orbitButton, turntableButton, zoom3dButton, pan3dButton, resetViewButton]
  };
};

/**
 * Returns the Plotly config, reusing the same object across calls.
 *
 * `Plotly.react` diffs the config on every call: handing it a freshly built object
 * (new button objects, new click closures) makes that diff report a change each time,
 * which downgrades the react into a full re-plot and wipes all interactive GUI state —
 * in particular the 2D zoom/pan ranges that `uirevision` would otherwise preserve
 * (bug #1032). The config is therefore memoized on the translated button titles: the
 * exact same object is returned until the active language actually changes them.
 */
let cachedConfig: { key: string; config: ReturnType<typeof buildConfig> } | null = null;
const getConfig = (translocoService?: TranslocoService) => {
  const titles = translateButtonTitles(translocoService);
  const key = titles.join('|');
  if (cachedConfig?.key !== key) {
    cachedConfig = { key, config: buildConfig(titles) };
  }
  return cachedConfig.config;
};

/** Plotly layout plus its free-form `meta` (missing from the typings), which carries what the modebar buttons need. */
type StudioLayout = Partial<Layout> & { meta?: { invert: boolean } };

const layout3d = (plotParams: CreatePlotParams, distanceAnnotations: Partial<Plotly.Annotations>[]): StudioLayout => ({
  ...getPlotlyBaseLayout(),
  // When pendingRestore is true (first render after a back-navigation with a saved camera),
  // use a different uirevision value so Plotly detects a change and resets to the layout
  // camera instantly — no smooth 3D fly-animation.
  // On the very next render pendingRestore is false, uirevision returns to 'stable', and
  // getLiveCamera() supplies the correctly-set saved camera, so Plotly preserves it.
  uirevision: plotParams.pendingRestore ? 'restore' : 'stable',
  meta: { invert: plotParams.invert },
  margin: {
    l: 0,
    r: 0,
    t: 0,
    b: 0
  },
  scene: createScene(plotParams, distanceAnnotations)
});

const layout2d = (plotParams: CreatePlotParams, distanceAnnotations: Partial<Plotly.Annotations>[]): StudioLayout => {
  // Apply the user's scaling factors to constrain the Y axis relative to X.
  // Profile view (x,z plane): scaleratio = z_scale / x_scale
  // Face view (y,z plane):    scaleratio = z_scale / y_scale
  // When no scaling factors are provided, default to 1 (isometric 1:1).
  let scaleratio: number | undefined;
  if (plotParams.scalingFactors) {
    scaleratio =
      plotParams.side === 'face'
        ? plotParams.scalingFactors.z / plotParams.scalingFactors.y
        : plotParams.scalingFactors.z / plotParams.scalingFactors.x;
  } else {
    scaleratio = 1;
  }

  const xAutorange: 'reversed' | true = plotParams.invert ? 'reversed' : true;

  return {
    ...getPlotlyBaseLayout(),
    // Keep uirevision constant so Plotly never resets user-driven zoom/pan state.
    // On subsequent Plotly.react() calls (e.g. after a selection change in the cards),
    // the same uirevision tells Plotly to preserve the interactive viewport.
    uirevision: 'stable',
    meta: { invert: plotParams.invert },
    plot_bgcolor: plotParams.selectedDisplayOptions?.transparentBackground
      ? PlotlyDrawings.plot.backgroundTransparent
      : PlotlyDrawings.plot.background,
    margin: {
      l: 50,
      r: 0,
      t: 20,
      b: 20
    },
    xaxis: {
      ...PLOT_AXIS_CONFIG,
      autorange: xAutorange,
      showticklabels: true,
      showgrid: true,
      showline: true
    },
    yaxis: {
      ...PLOT_AXIS_CONFIG,
      showticklabels: true,
      showgrid: true,
      showline: true,
      scaleratio,
      scaleanchor: scaleratio === undefined ? undefined : 'x'
    },
    annotations: [
      ...createLoadAnnotations(plotParams),
      ...createCableModificationAnnotations(
        plotParams,
        plotParams.cableModifications ?? [],
        plotParams.spanUuidToIndex ?? new Map()
      ),
      ...createCableSupportManipAnnotations(
        plotParams,
        plotParams.cableSupportManips ?? [],
        plotParams.spanUuidToIndex ?? new Map()
      ),
      ...createCableSpanManipAnnotations(plotParams),
      ...createCutStrandsAnnotations(plotParams),
      ...createObstaclesAnnotations(plotParams),
      ...createFloorAnnotations(toFloorParams(plotParams)),
      ...distanceAnnotations
    ],
    shapes: [...createCableSpanManipShapes(plotParams), ...createCutStrandsShapes(plotParams)]
  };
};

/**
 * Creates or updates a Plotly plot in the DOM element identified by `plotParams.plotId`.
 * Selects the appropriate 2D or 3D layout and uses `Plotly.react` for efficient updates
 * without resetting the camera or zoom.
 * @category Studio
 * @param plotParams - The full set of parameters describing the plot data, layout, and options.
 * @returns The Plotly promise returned by `Plotly.react`, or `undefined` if the target element is not found.
 */
export const createPlot = (plotParams: CreatePlotParams) => {
  // check if div with id plotly-output exists
  if (!plotParams.documentRef.getElementById(plotParams.plotId)) {
    return;
  }

  // For 3D plots, always read the live camera from the DOM before re-rendering.
  // This prevents Plotly's internal setViewport() from resetting the camera to a
  // stale value when the user interacts with the modebar (e.g. switches dragmode).
  // The DOM camera is the source of truth after the first render.
  const floorUuids = new Set((plotParams.floors ?? []).map((floor) => floor.uuid));
  const resolvedParams = {
    ...plotParams,
    camera:
      plotParams.view === '3d'
        ? (getLiveCamera(plotParams.documentRef, plotParams.plotId) ?? plotParams.camera)
        : plotParams.camera,
    litData: {
      ...plotParams.litData,
      obstacles: plotParams.litData.obstacles?.filter((obstacle) =>
        floorUuids.has(obstacle.uuid)
          ? (plotParams.selectedDisplayOptions?.floor ?? true)
          : (plotParams.selectedDisplayOptions?.obstacles ?? true)
      )
    }
  };
  const { traces: distanceTraces, annotations: distanceAnnotations } = createDistanceVisuals(resolvedParams);
  const distanceMeasuringPointsTraces =
    (resolvedParams.selectedDisplayOptions?.measurePoints ?? true)
      ? createDistanceMeasuringPointsTraces(
          resolvedParams.distanceMeasuringPoints,
          resolvedParams.view,
          resolvedParams.side
        )
      : [];
  const baseLayout =
    resolvedParams.view === '3d'
      ? layout3d(resolvedParams, distanceAnnotations)
      : layout2d(resolvedParams, distanceAnnotations);
  const floorTraces = createFloorTraces(toFloorParams(resolvedParams));
  const allData = [...resolvedParams.data, ...distanceTraces, ...distanceMeasuringPointsTraces, ...floorTraces];

  // Use Plotly.react to update data without resetting camera/zoom
  // It will create the plot if it doesn't exist, or update it if it does
  return Plotly.react(plotParams.plotId, allData, baseLayout, getConfig(plotParams.translocoService));
};

/**
 * Purges a Plotly plot if the target element exists.
 * Safe to call multiple times.
 */
export const purgePlot = (documentRef: Document, plotId: string): void => {
  const plotElement = documentRef.getElementById(plotId);
  if (!plotElement) {
    return;
  }

  Plotly.purge(plotElement);
};

/**
 * Applies a saved camera directly to a Plotly 3D plot via `Plotly.relayout`.
 * Called after the first render following a back-navigation to guarantee that
 * the saved camera is used regardless of any layout/uirevision timing issues.
 *
 * @param plotId - The DOM element ID of the Plotly plot container.
 * @param camera - The camera to restore.
 */
export const applyRestoreCamera = (plotId: string, camera: Camera): Promise<void> =>
  Plotly.relayout(plotId, { 'scene.camera': camera as unknown } as Record<string, unknown>) as unknown as Promise<void>;

/**
 * Applies saved 2D axis ranges to a Plotly 2D plot via `Plotly.relayout`.
 * Called after the first render following a back-navigation.
 *
 * @param plotId - The DOM element ID of the Plotly plot container.
 * @param zoom - The axis ranges to restore.
 */
export const applyRestoreZoom2d = (plotId: string, zoom: Zoom2d): Promise<void> =>
  Plotly.relayout(plotId, { 'xaxis.range': zoom.x, 'yaxis.range': zoom.y }) as unknown as Promise<void>;
