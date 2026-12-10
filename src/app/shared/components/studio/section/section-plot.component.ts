import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  DOCUMENT
} from '@angular/core';

import { GetSectionOutput } from '@services/worker_python/tasks/types';
import { applyRestoreCamera, applyRestoreZoom2d, createPlot } from './helpers/createPlot';
import { hidePlotlyDragMoves, isPlotlyRightClickPress } from './helpers/plotlyDragGuard';
import Plotly from 'plotly.js-dist-min';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { KeyFilterModule } from 'primeng/keyfilter';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { PlotOptions, PLOT_ID } from '@shared/types/plot.types';
import { buildSectionPlotParams, getSavedCableSupportManips } from './helpers/sectionPlotParams.helpers';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotOptionsService } from '@services/plot/plot-options.service';
import { StudioSnapshotService } from '@services/plot/studio-snapshot.service';
import { CableModificationsService } from '@features/studio/loads/presentation/services/cableModifications.service';
import { CableSupportManipService } from '@features/studio/loads/presentation/services/cableSupportManip.service';
import { CableSpanManipService } from '@features/studio/loads/presentation/services/cableSpanManip.service';
import { LOAD_TAB } from '@features/studio/loads/presentation/load-tabs.constantes';
import { SideTabsService } from '@services/side-tabs/side-tabs.service';
import { debounceTime, tap } from 'rxjs';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ObstacleFormService } from '@services/obstacles-form/obstaclesForm.service';
import { Obstacle } from '@shared/domain/models/obstacle.model';
import { appendExistingObstaclesWithFormObstacle, getObstacleClickPayload } from './helpers/obstacles';
import { ObstaclesService } from '@services/obstacles/obstacles.service';
import { LoadFormsService } from '@features/studio/loads/presentation/services/loadForms.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { ObstacleStateService } from '@services/obstacle-state/obstacle-state.service';
import { DistanceMeasuringService } from '@features/studio/distance-measuring/distance-measuring.service';
import { FloorFormService } from '@services/floor-form/floor-form.service';
import { ToolbarDialogService } from '@features/studio/toolbar/presentation/services/toolbar-dialog.service';

import { STUDIO_PLOT_DEBOUNCE_DELAY } from '@shared/components/studio/section/helpers/plot.constants';
import { ClickAnnotationEvent } from './section-plot.interfaces';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';

@Component({
  selector: 'app-section-plot',
  templateUrl: './section-plot.component.html',
  imports: [SelectModule, FormsModule, KeyFilterModule, MessageModule, ProgressSpinnerModule, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush
})
/**
 * Renders an interactive Plotly section plot for a transmission-line study.
 * Listens to display options, obstacle positions, and span loads to keep the plot in sync.
 */
export class SectionPlotComponent implements OnDestroy {
  // Input
  /** Lit data output used to draw the section plot. `null` when no data is available. */
  litData = input<GetSectionOutput | null>(null);
  // In the preview of a section being edited, outside the studio
  readonly isPreview = input(false);

  // Services
  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  private readonly plotOptionsService = inject(PlotOptionsService);
  private readonly sideTabsService = inject(SideTabsService);
  private readonly obstacleFormService = inject(ObstacleFormService);
  private readonly obstaclesService = inject(ObstaclesService);
  private readonly loadFormsService = inject(LoadFormsService);
  private readonly cableModificationsService = inject(CableModificationsService);
  private readonly cableSupportManipService = inject(CableSupportManipService);
  private readonly cableSpanManipService = inject(CableSpanManipService);
  private readonly logger = inject(LoggerService);
  private readonly obstacleStateService = inject(ObstacleStateService);
  private readonly distanceMeasuringService = inject(DistanceMeasuringService);
  private readonly floorFormService = inject(FloorFormService);
  private readonly toolbarDialogService = inject(ToolbarDialogService);
  private readonly documentRef = inject(DOCUMENT);
  private readonly translocoService = inject(TranslocoService);
  private readonly studioSnapshotService = inject(StudioSnapshotService);

  // Signals
  protected readonly isPlotRefreshing = signal(false);
  // The plot shows its loader while it refreshes and while a snapshot of it is being taken
  protected readonly isPlotBusy = computed(() => this.isPlotRefreshing() || this.studioSnapshotService.isCapturing());
  private refreshInFlight: Promise<void> | null = null;
  private refreshQueued = false;

  // Form values as signals
  private readonly currentObstaclePositions = toSignal(this.obstacleFormService.form.get('positions')!.valueChanges, {
    initialValue: []
  });

  private readonly currentObstacleName = toSignal(this.obstacleFormService.form.get('name')!.valueChanges, {
    initialValue: ''
  });

  private readonly currentAltitudeType = toSignal(this.obstacleFormService.form.get('altitudeType')!.valueChanges, {
    initialValue: 'absolute'
  });

  private readonly currentReferenceSupport = toSignal(
    this.obstacleFormService.form.get('referenceSupport')!.valueChanges,
    { initialValue: null }
  );

  // Saved cable support manipulations of the displayed load case
  private readonly savedCableSupportManips = computed(() => getSavedCableSupportManips(this.spanService.section()));

  // Computed state
  private readonly plotState = computed(() => ({
    litData: this.litData(),
    baseLitData: this.plotService.baseLitData(),
    plotOptions: this.plotOptionsService.plotOptions(),
    displayOptions: this.plotOptionsService.selectedDisplayOptions(),
    scalingFactors: this.plotOptionsService.scalingFactors(),
    aspectRatio: this.plotOptionsService.aspectRatio(),
    selectedMeasureUuid: this.obstaclesService.selectedMeasureUuid(),
    activePointIndex: this.obstaclesService.activePointIndex(),
    sideTabs: this.sideTabsService.sideTabs(),
    positions: this.currentObstaclePositions(),
    name: this.currentObstacleName(),
    altitudeType: this.currentAltitudeType(),
    referenceSupport: this.currentReferenceSupport(),
    distances: this.obstacleStateService.distances(),
    distanceType: this.obstacleStateService.distanceType(),
    distanceMeasuringPoints: this.plotService.distanceMeasuringPoints(),
    measureSupportUuid: this.distanceMeasuringService.selectedSupportUuid(),
    cableModifications: this.plotService.temporaryLoadData?.cableModifParams ?? [],
    cableSupportManips: this.savedCableSupportManips(),
    floors: this.spanService.section()?.floors ?? [],
    selectedFloorUuid: this.floorFormService.savedFloorUuid(),
    selectedFloorPointIndex: this.floorFormService.activeSavedPointIndex(),
    cutStrands: this.spanService.section()?.rrts_cut_strands ?? null
  }));

  // Debounced plot refresh with signal
  private readonly debouncedPlotState = toSignal(
    toObservable(this.plotState).pipe(
      debounceTime(STUDIO_PLOT_DEBOUNCE_DELAY),
      tap(() => this.refreshPlot())
    ),
    { initialValue: this.plotState() }
  );

  constructor() {
    // Setup effect for debounced state change
    effect(() => {
      this.debouncedPlotState();
    });
  }

  private buildObstacleList(): Obstacle[] {
    const currentObstacle = this.obstacleFormService.form.value as Obstacle;
    const existingObstacles = this.spanService.section()?.obstacles ?? [];
    return appendExistingObstaclesWithFormObstacle(existingObstacles, currentObstacle);
  }

  /**
   * Rebuilds and redraws the section plot with the latest data, options, and obstacles.
   *
   * @remarks
   * Guarded against overlapping calls: `createPlot()` awaits `Plotly.react`, whose
   * resolution order is not guaranteed to match call order. Without this guard, a call
   * started earlier with stale data (e.g. mid-calculation, before `litData`/obstacles/loads
   * finish updating) could resolve AFTER a later call with fresh data, silently overwriting
   * the plot and making annotations flash then vanish. Only one `Plotly.react` runs at a
   * time; any refresh requested while one is in flight is coalesced into a single trailing
   * re-run that reads the freshest state once the current one completes.
   */
  async refreshPlot(): Promise<void> {
    if (this.refreshInFlight) {
      this.refreshQueued = true;
      return;
    }
    this.refreshInFlight = this.runRefreshPlot();
    await this.refreshInFlight;
    this.refreshInFlight = null;
    if (this.refreshQueued) {
      this.refreshQueued = false;
      await this.refreshPlot();
    }
  }

  private async runRefreshPlot(): Promise<void> {
    const litData = this.plotService.litData();
    if (!litData) return;

    try {
      this.isPlotRefreshing.set(true);
      const plotOptions = this.plotOptionsService.plotOptions();
      const pendingCamera = this.plotOptionsService.pendingCameraRestore();
      const params = buildSectionPlotParams({
        litData,
        baseLitData: this.plotService.baseLitData(),
        plotOptions,
        displayOptions: this.plotOptionsService.selectedDisplayOptions(),
        section: this.spanService.section(),
        temporaryLoadData: this.plotService.temporaryLoadData,
        obstacles: this.buildObstacleList(),
        currentObstacleUuid: this.obstaclesService.selectedMeasureUuid(),
        currentObstaclePointIndex: this.obstaclesService.activePointIndex() ?? 0,
        selectedFloorUuid: this.floorFormService.savedFloorUuid(),
        selectedFloorPointIndex: this.floorFormService.activeSavedPointIndex(),
        measureSupportUuid: this.distanceMeasuringService.selectedSupportUuid(),
        distanceMeasuringPoints: this.plotService.distanceMeasuringPoints(),
        distances: this.obstacleStateService.distances(),
        distanceType: this.obstacleStateService.distanceType(),
        aspectRatio: this.plotOptionsService.aspectRatio(),
        scalingFactors: this.plotOptionsService.scalingFactors(),
        camera: pendingCamera ?? this.plotOptionsService.camera(),
        pendingRestore: !!pendingCamera
      });
      const plot = await createPlot({
        ...params,
        documentRef: this.documentRef,
        plotId: PLOT_ID,
        translocoService: this.translocoService
      });
      if (plot) {
        this.addEventListenersToPlot(plot);
        await this.applyPendingViewRestores(plotOptions.view, pendingCamera);
      }
    } catch (error) {
      this.logger.error('Error refreshing plot:', error);
    } finally {
      this.isPlotRefreshing.set(false);
    }
  }

  // Registered on the plot element, which sits above Plotly's inner drag layers: the press itself is not
  // blocked (clicks keep working), only the mouse moves that follow are hidden from Plotly.
  private readonly guardPlotlyRightClickDrag = (event: MouseEvent): void => {
    const view = this.documentRef.defaultView;
    if (view && this.plotOptionsService.plotOptions().view !== '3d' && isPlotlyRightClickPress(event)) {
      hidePlotlyDragMoves(view);
    }
  };

  /**
   * Applies the saved camera (3D) or zoom (2D) pending restore (first render after
   * back-navigation) directly, bypassing any layout/uirevision timing issues.
   */
  private async applyPendingViewRestores(
    view: PlotOptions['view'],
    pendingCamera: ReturnType<PlotOptionsService['pendingCameraRestore']>
  ): Promise<void> {
    if (pendingCamera) {
      if (view === '3d') {
        await applyRestoreCamera(PLOT_ID, pendingCamera);
      }
      this.plotOptionsService.pendingCameraRestore.set(null);
    }
    const pendingZoom = this.plotOptionsService.pendingZoom2dRestore();
    if (pendingZoom) {
      if (view === '2d') {
        await applyRestoreZoom2d(PLOT_ID, pendingZoom);
      }
      this.plotOptionsService.pendingZoom2dRestore.set(null);
    }
  }

  addEventListenersToPlot = (plot: Plotly.PlotlyHTMLElement) => {
    const plotEl = plot as Plotly.PlotlyHTMLElement & {
      on(e: 'plotly_clickannotation', fn: (event: ClickAnnotationEvent) => void): void;
      on(e: 'plotly_relayout', fn: (eventData: Record<string, unknown>) => void): void;
      removeAllListeners(e: string): void;
    };
    // Remove stale listeners before re-adding — the plot element is reused across refreshes,
    // and each refresh call would otherwise accumulate a new listener, causing a memory leak.
    plotEl.removeAllListeners('plotly_clickannotation');
    plotEl.removeAllListeners('plotly_relayout');
    plotEl.removeEventListener('mousedown', this.guardPlotlyRightClickDrag, true);
    plotEl.addEventListener('mousedown', this.guardPlotlyRightClickDrag, true);
    plotEl.on('plotly_clickannotation', (event: ClickAnnotationEvent) => {
      const data = event?.annotation?.data;
      switch (data?.type) {
        case 'obstacle': {
          const section = this.spanService.section();
          const payload = getObstacleClickPayload(data, section?.obstacles ?? [], section?.supports ?? []);
          if (!payload) return;
          this.sideTabsService.sideTabs.set(1);
          this.obstaclesService.setSelectedMeasure(payload.obstacle.uuid, payload.obstaclePositionIndex);
          this.obstacleFormService.setExistingObstacle(payload.obstacle, payload.obstaclePositionIndex);
          break;
        }
        case 'floor':
          // Floor is the third side tab (Charges=0, Obstacles=1, Floor=2).
          this.sideTabsService.sideTabs.set(2);
          this.floorFormService.selectFloorPoint(data.floorUuid, data.pointIndex);
          break;
        case 'spanLoad':
          this.sideTabsService.sideTabs.set(0);
          this.loadFormsService.activeLoadTab.set(LOAD_TAB.SPAN_LOAD);
          this.loadFormsService.selectedSpanSupportUuid.set(data.supportUuid);
          break;
        case 'cableModification':
          this.sideTabsService.sideTabs.set(0);
          this.loadFormsService.activeLoadTab.set(LOAD_TAB.CABLE_MODIFICATION);
          this.cableModificationsService.selectSpan(data.spanUuid);
          break;
        case 'cableSupportManip':
          // The preview has no Loads panel to consume the selection: it would stay pending in the root service and be
          // applied to the support form of the next studio opened
          if (this.isPreview()) break;
          this.sideTabsService.sideTabs.set(0);
          this.loadFormsService.activeLoadTab.set(LOAD_TAB.CABLE_SUPPORT_MANIP);
          this.cableSupportManipService.selectSupport(data.supportUuid);
          break;
        case 'cableSpanManip':
          // Same as the support manipulation: the preview has no Loads panel to consume the selection
          if (this.isPreview()) break;
          this.sideTabsService.sideTabs.set(0);
          this.loadFormsService.activeLoadTab.set(LOAD_TAB.CABLE_SPAN_MANIP);
          this.cableSpanManipService.selectSpan(data.spanUuid);
          break;
        case 'cutStrands':
          // The preview edits a copy of the section: the saved entry is only shown there
          this.toolbarDialogService.openTool('strand-rrts', { mode: this.isPreview() ? 'view' : 'edit' });
          break;
      }
    });

    plotEl.on('plotly_relayout', (eventData: Record<string, unknown>) => {
      // Only synchronise the camera signal when the relayout event actually contains
      // camera data. Clicking modebar buttons like "Zoom" or "Pan" fires relayout
      // with only { 'scene.dragmode': '...' }. Calling refreshCamera() on those
      // events can read a transient or stale camera from the DOM and corrupt the
      // camera signal.
      const hasCameraKey = Object.keys(eventData ?? {}).some((k) => k.includes('camera'));
      if (hasCameraKey) {
        this.plotOptionsService.refreshCamera();
      }
      if (Object.keys(eventData ?? {}).some((k) => k.startsWith('xaxis.') || k.startsWith('yaxis.'))) {
        this.plotOptionsService.refreshZoom2d();
      }
    });
  };

  ngOnDestroy(): void {
    // Capture the current camera into the signal before the plot is purged.
    // The parent StudioPageComponent runs its ngOnDestroy after children, so
    // saveViewState() reads camera() as a fallback when getCamera() returns null.
    this.plotOptionsService.refreshCamera();
    this.plotOptionsService.refreshZoom2d();
    this.plotService.purgePlot();
  }
}
