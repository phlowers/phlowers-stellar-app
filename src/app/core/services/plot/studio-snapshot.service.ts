import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import Plotly from 'plotly.js-dist-min';
import { TranslocoService } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { ObstaclesService } from '@services/obstacles/obstacles.service';
import { ObstacleStateService } from '@services/obstacle-state/obstacle-state.service';
import { DistanceMeasuringService } from '@features/studio/distance-measuring/distance-measuring.service';
import { PLOT_ID } from '@shared/types/plot.types';
import { applyRestoreZoom2d, createPlot } from '@shared/components/studio/section/helpers/createPlot';
import { buildSectionPlotParams } from '@shared/components/studio/section/helpers/sectionPlotParams.helpers';
import { getLiveZoom2d } from './plot-options.utils';
import { PlotOptionsService } from './plot-options.service';
import { PlotSpanService } from './plot-span.service';
import { PlotService } from './plot.service';
import { withFloorFallbackDistances } from './plot-floor-distances.helpers';
import {
  STUDIO_SNAPSHOT_HOST_ID_PREFIX,
  STUDIO_SNAPSHOT_ICON_FONT,
  StudioSnapshotErrorCode
} from './studio-snapshot.constantes';
import { StudioSnapshotError } from './studio-snapshot.error';
import {
  buildFontFaceCss,
  decodeSvgDataUrl,
  findFontFaceUrl,
  getSnapshotHostStyle,
  injectStyleInSvg,
  mergeObstaclesIntoLitData,
  resolveStudioSnapshotOptions
} from './studio-snapshot.helpers';
import type {
  StudioSnapshotCurrentState,
  StudioSnapshotOptions,
  StudioSnapshotOverrides,
  StudioSnapshotResult
} from './studio-snapshot.interfaces';

/**
 * Internal API taking PNG snapshots of the studio section plot.
 *
 * A snapshot is rendered offscreen from a stateless `refreshProjection` of the engine: the studio plot, its
 * signals (`PlotService`, `PlotOptionsService`, `ObstacleStateService`…) and its camera / zoom are never touched.
 * It reuses the studio plot code path (`buildSectionPlotParams` + `createPlot`), so the image shows the same
 * traces and annotations as the studio.
 *
 * @category Services
 */
@Injectable({
  providedIn: 'root'
})
export class StudioSnapshotService {
  private readonly document = inject(DOCUMENT);
  private readonly logger = inject(LoggerService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  private readonly plotOptionsService = inject(PlotOptionsService);
  private readonly obstaclesService = inject(ObstaclesService);
  private readonly obstacleStateService = inject(ObstacleStateService);
  private readonly distanceMeasuringService = inject(DistanceMeasuringService);
  private readonly translocoService = inject(TranslocoService);

  private readonly capturing = signal(false);
  private hostCount = 0;
  private iconFontFaceCss: string | null = null;

  /** `true` while a snapshot is being taken: the studio plot shows its loader meanwhile. */
  readonly isCapturing = this.capturing.asReadonly();

  /**
   * Takes a PNG snapshot of the studio section.
   *
   * @param overrides - Options of the snapshot. Each omitted option defaults to the current studio view state
   * (span window, view, side, displayed objects, selected obstacle and distance, scaling factors, size of the plot).
   * The current 3D camera / 2D zoom only default when the requested view, side and span window equal the current ones.
   * @returns The PNG as a data URL, with its size in pixels.
   * @throws StudioSnapshotError when free positioning mode is active, another snapshot is running, no section is
   * loaded, the projection fails or Plotly cannot render the image. The error is also logged.
   */
  async capture(overrides: StudioSnapshotOverrides = {}): Promise<StudioSnapshotResult> {
    if (this.capturing()) {
      throw this.reject(StudioSnapshotErrorCode.AlreadyCapturing, 'A studio snapshot is already running');
    }
    if (this.plotOptionsService.isFreePositioningMode()) {
      throw this.reject(StudioSnapshotErrorCode.FreePositioningActive, 'No snapshot in free positioning mode');
    }
    const section = this.spanService.section();
    if (!section || !this.plotService.litData()) {
      throw this.reject(StudioSnapshotErrorCode.NoSection, 'No studio section is loaded');
    }

    this.capturing.set(true);
    try {
      return await this.render(this.resolveOptions(overrides));
    } finally {
      this.capturing.set(false);
    }
  }

  private resolveOptions(overrides: StudioSnapshotOverrides): StudioSnapshotOptions {
    const plotOptions = this.plotOptionsService.plotOptions();
    const plotElement = this.document.getElementById(PLOT_ID);
    const current: StudioSnapshotCurrentState = {
      startSupport: plotOptions.startSupport,
      endSupport: plotOptions.endSupport,
      view: plotOptions.view,
      side: plotOptions.side,
      invert: plotOptions.invert,
      displayOptions: this.plotOptionsService.selectedDisplayOptions(),
      camera: this.plotOptionsService.getCamera() ?? this.plotOptionsService.camera(),
      zoom2d: getLiveZoom2d(this.document, PLOT_ID) ?? this.plotOptionsService.zoom2d(),
      obstacleUuid: this.obstaclesService.selectedMeasureUuid(),
      obstaclePointIndex: this.obstaclesService.activePointIndex() ?? 0,
      distanceType: this.obstacleStateService.distanceType(),
      scalingFactors: this.plotOptionsService.scalingFactors(),
      plotSize:
        plotElement && plotElement.clientWidth > 0 && plotElement.clientHeight > 0
          ? { width: plotElement.clientWidth, height: plotElement.clientHeight }
          : null
    };
    return resolveStudioSnapshotOptions(overrides, current);
  }

  private async render(options: StudioSnapshotOptions): Promise<StudioSnapshotResult> {
    const { startSupport, endSupport, view } = options;
    const projection = await this.runProjection(options);
    const currentLitData = projection.sectionOutput?.current;
    if (!currentLitData) {
      throw this.reject(StudioSnapshotErrorCode.ProjectionFailed, 'The projection returned no section output');
    }
    const aspectRatio = view === '3d' ? await this.getAspectRatio(options) : this.plotOptionsService.aspectRatio();

    const hostId = `${STUDIO_SNAPSHOT_HOST_ID_PREFIX}${++this.hostCount}`;
    const host = this.document.createElement('div');
    host.id = hostId;
    host.setAttribute('style', getSnapshotHostStyle(options.width, options.height));
    this.document.body.appendChild(host);
    try {
      const section = this.spanService.section();
      const params = buildSectionPlotParams({
        litData: mergeObstaclesIntoLitData(currentLitData, projection.obstacles ?? []),
        baseLitData: projection.sectionOutput.base ?? null,
        plotOptions: { view, side: options.side, startSupport, endSupport, invert: options.invert },
        displayOptions: options.displayOptions,
        section,
        temporaryLoadData: this.plotService.temporaryLoadData,
        obstacles: section?.obstacles ?? [],
        currentObstacleUuid: options.obstacleUuid,
        currentObstaclePointIndex: options.obstaclePointIndex,
        selectedFloorUuid: null,
        selectedFloorPointIndex: null,
        measureSupportUuid: this.distanceMeasuringService.selectedSupportUuid(),
        distanceMeasuringPoints: projection.distanceMeasuringPoints ?? [],
        distances: withFloorFallbackDistances(
          projection.distances ?? [],
          projection.obstacles ?? [],
          currentLitData,
          section
        ),
        distanceType: options.distanceType,
        aspectRatio,
        scalingFactors: options.scalingFactors,
        camera: options.camera,
        pendingRestore: false
      });
      await createPlot({
        ...params,
        documentRef: this.document,
        plotId: hostId,
        translocoService: this.translocoService
      });
      if (view === '2d' && options.zoom2d) {
        await applyRestoreZoom2d(hostId, options.zoom2d);
      }
      const dataUrl = await this.toPng(host, options);
      return { dataUrl, width: options.width * options.scale, height: options.height * options.scale };
    } catch (error) {
      if (error instanceof StudioSnapshotError) throw error;
      throw this.reject(StudioSnapshotErrorCode.RenderFailed, 'The studio snapshot could not be rendered', error);
    } finally {
      Plotly.purge(host);
      host.remove();
    }
  }

  /**
   * Rasterizes the offscreen plot. The icon font is embedded in the SVG that Plotly produces, and the SVG is drawn on a
   * canvas: `Plotly.toImage('png')` would leave the annotation icons out (see `STUDIO_SNAPSHOT_ICON_FONT`). Without a
   * font to embed, falls back to `Plotly.toImage('png')`.
   */
  private async toPng(host: HTMLElement, { width, height, scale }: StudioSnapshotOptions): Promise<string> {
    const fontFaceCss = await this.getIconFontFaceCss();
    if (!fontFaceCss) {
      return Plotly.toImage(host, { format: 'png', width, height, scale });
    }
    const svgDataUrl = await Plotly.toImage(host, { format: 'svg', width, height });
    const svg = injectStyleInSvg(decodeSvgDataUrl(svgDataUrl), fontFaceCss);
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    const canvas = this.document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  }

  /** `@font-face` rule embedding the icon font the page loads, or `null` when it cannot be read. Cached once read. */
  private async getIconFontFaceCss(): Promise<string | null> {
    if (this.iconFontFaceCss) return this.iconFontFaceCss;
    const { family, weight } = STUDIO_SNAPSHOT_ICON_FONT;
    try {
      const fontUrl = findFontFaceUrl(this.document.styleSheets, family, weight, this.document.baseURI);
      if (!fontUrl) return null;
      const fontBlob = await (await fetch(fontUrl)).blob();
      const fontDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(fontBlob);
      });
      this.iconFontFaceCss = buildFontFaceCss(family, weight, fontDataUrl);
      return this.iconFontFaceCss;
    } catch (error) {
      this.logger.warn('The icon font could not be embedded in the studio snapshot', error);
      return null;
    }
  }

  private async runProjection({ startSupport, endSupport, view }: StudioSnapshotOptions) {
    try {
      const { result, error } = await this.workerPythonService.runTask(Task.refreshProjection, {
        startSupport,
        endSupport,
        view
      });
      if (error || !result) {
        throw this.reject(StudioSnapshotErrorCode.ProjectionFailed, 'The snapshot projection failed', error);
      }
      return result;
    } catch (error) {
      if (error instanceof StudioSnapshotError) throw error;
      throw this.reject(StudioSnapshotErrorCode.ProjectionFailed, 'The snapshot projection failed', error);
    }
  }

  private async getAspectRatio({ scalingFactors, startSupport, endSupport, view }: StudioSnapshotOptions) {
    const { result } = await this.workerPythonService.runTask(Task.getAspectRatio, {
      ...scalingFactors,
      startSupport,
      endSupport,
      view
    });
    return result ?? this.plotOptionsService.aspectRatio();
  }

  private reject(code: StudioSnapshotErrorCode, message: string, cause?: unknown): StudioSnapshotError {
    this.logger.error(message, cause ?? code);
    return new StudioSnapshotError(code, message, { cause });
  }
}
