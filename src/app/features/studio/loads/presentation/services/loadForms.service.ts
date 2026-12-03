import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotOptionsService } from '@services/plot/plot-options.service';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { cloneDeep, omit } from 'lodash';
import { ChargesService } from '@services/charges/charges.service';
import { recheckSpanLoads } from '@shared/domain/helpers/span-loads.helpers';
import { mergeCableSupportManips } from '@shared/domain/helpers/cable-support-manip.helpers';
import { resetSpanLoad } from '../helpers';
import { getBaseClimate } from '@shared/domain/helpers/climate.helpers';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import {
  LengthCableInputs,
  SpanManipInputs,
  SupportManipInputs,
  Task,
  TaskError,
  DataError
} from '@services/worker_python/tasks/types';
import { LoggerService } from '@core/services/logger/logger.service';
import { Section } from '@shared/domain';
import { ObstacleStateService } from '@services/obstacle-state/obstacle-state.service';
import { mapFloorToObstacle } from '@shared/domain/floor/floor-form.helpers';
import { ChargeData } from '@src/app/shared/domain/models/charge.model';
import { SaveLoadCaseOptions } from './load-forms.interfaces';

@Injectable({
  providedIn: 'root'
})
/** Service coordinating load form state, persisting charge data, and triggering load calculations via the Python worker. */
export class LoadFormsService {
  /** Active tab value for the load p-tabs panel ("0" = Climate, "1" = Load/Marking). */
  readonly activeLoadTab = signal<string>('0');

  /** UUID of the span support to select in the span form, set when clicking a load annotation. Cleared after consumption. */
  readonly selectedSpanSupportUuid = signal<string | null>(null);

  /** UUID of the span currently selected in the load-marking form's `spanSelect` control. Kept for the span form; free positioning now reads its frozen span from `PlotOptionsService.frozenSpan`. */
  readonly activeSpanSupportUuid = signal<string | null>(null);

  /** Position updated from free positioning plot click. */
  readonly activeLoadPosition = signal<number | null>(null);

  /** Plot abscissa (from the left support) of the last free-positioning click, cleared once calculated. */
  readonly pendingLoadAlongSpan = signal<number | null>(null);

  /** Sets load position from free positioning, updating temporary load data and notifying subscribers. */
  setLoadPosition(position: number): void {
    const spanIndex = this.getActiveSpanIndex();
    const temporaryLoadData = this.plotService.temporaryLoadData;
    const spanLoad = temporaryLoadData?.spanLoads?.[spanIndex];
    // The plot click abscissa is measured from the left support, while loadPosition is stored
    // relative to the load's reference support. Convert for a RIGHT reference so the stored
    // position stays consistent with the icon location.
    const spanLength = this.plotService.litData()?.output_parameters?.span_length?.[spanIndex];
    const referenceRelativePosition =
      spanLoad?.referenceSupport === 'RIGHT' && typeof spanLength === 'number' && !Number.isNaN(spanLength)
        ? spanLength - position
        : position;
    if (spanLoad) {
      spanLoad.loadPosition = referenceRelativePosition;
    }
    this.activeLoadPosition.set(referenceRelativePosition);
    this.pendingLoadAlongSpan.set(position);
  }

  /** Resolves the span index frozen for free positioning, snapshotted when the mode was switched on. */
  private getActiveSpanIndex(): number {
    return this.plotOptionsService.frozenSpan();
  }

  /** UUID of the charge case last pushed to the Python engine — prevents redundant setLoads on section updates. */
  private readonly lastLoadedChargeUuid = signal<string | null>(null);

  /**
   * Bumped each time `saveTemporaryLoadDataInSection` restored the load case from storage after a failure: the forms
   * re-populate from `PlotService.temporaryLoadData` (or storage) when it changes.
   */
  readonly restoredLoadCase = signal(0);

  /**
   * Error of the last calculation of `saveTemporaryLoadDataInSection`, null once one succeeds. Kept because the
   * restoration that follows a failure redraws the plot, which clears `PlotService.error`.
   */
  readonly calculationError = signal<TaskError | DataError | null>(null);

  /** Engine study the charge case was last pushed to — a rebuilt study (studio reopened) needs it again. */
  private readonly lastLoadedEngineStudyId = signal(0);
  // Load case switches in flight, counted because a quick switch overlaps the previous one. The engine outputs
  // (distances…) still belong to the previous load case until the last one is projected, and `plotService.loading`
  // only covers the final projection, not the engine tasks before it
  private readonly pendingLoadCases = signal(0);
  readonly isApplyingLoadCase = computed(() => this.pendingLoadCases() > 0);
  // Bumped each time a load case change leaves the engine, whatever its outcome
  private readonly loadCaseRevision = signal(0);

  /**
   * Whether the engine holds the study of the current section with its selected load case applied: the section is
   * published before the study is built and the load case pushed, so it alone does not tell the engine is ready.
   */
  readonly isEngineSynchronized = computed(() => {
    const studyId = this.plotService.engineStudyId();
    const section = this.spanService.section();
    if (!studyId || this.plotService.engineStudySectionUuid() !== section?.uuid) return false;
    if (this.isApplyingLoadCase()) return false;
    const chargeUuid = section.selected_charge_uuid;
    // Without a (known) selected charge there is no load case to push: the base climate of the study applies
    if (!chargeUuid || !section.charges?.some((charge) => charge.uuid === chargeUuid)) return true;
    return this.lastLoadedChargeUuid() === chargeUuid && this.lastLoadedEngineStudyId() === studyId;
  });

  /** Identifies the state of the engine study and load case: engine results of another revision are outdated. */
  readonly engineRevision = computed(() => `${this.plotService.engineStudyId()}:${this.loadCaseRevision()}`);

  private beginLoadCaseChange(): void {
    this.pendingLoadCases.update((count) => count + 1);
  }

  private endLoadCaseChange(): void {
    this.pendingLoadCases.update((count) => count - 1);
    this.loadCaseRevision.update((revision) => revision + 1);
  }

  // Number of the latest request applying a load case to the engine
  private latestRequest = 0;

  // The returned check tells whether a newer request, or a newer engine study, has replaced this one: its remaining
  // tasks must then not be sent, and the marker, error and loading state no longer belong to it
  private startRequest(): () => boolean {
    const request = ++this.latestRequest;
    const engineStudyId = this.plotService.engineStudyId();
    return () => request !== this.latestRequest || engineStudyId !== this.plotService.engineStudyId();
  }

  /**
   * Initialize the temporary load data by getting the selected charge case and checking the span loads,
   * then push all span loads into the Python engine via setLoads.
   */
  initTemporaryLoadData = async () => {
    const section = this.spanService.section();
    const currentChargeUuid = section?.selected_charge_uuid;
    if (!currentChargeUuid) {
      this.plotService.temporaryLoadData = null;
      this.lastLoadedChargeUuid.set(null);
      return;
    }

    // Skip entirely when re-entering for the same charge case
    // (e.g. after save writes back to IndexedDB and liveQuery re-fires).
    const engineStudyId = this.plotService.engineStudyId();
    const isAlreadyLoaded = untracked(
      () => currentChargeUuid === this.lastLoadedChargeUuid() && engineStudyId === this.lastLoadedEngineStudyId()
    );
    if (isAlreadyLoaded) return;

    const charge = section?.charges?.find((c) => c.uuid === currentChargeUuid);
    if (!charge) {
      this.plotService.temporaryLoadData = null;
      return;
    }
    const newData = cloneDeep(charge.data);
    const rawSpanLoads = newData.spanLoads || [];
    const rawCableModif = newData.cableModifParams || [];
    const spanManipParams = (newData.spanManipParams || []).filter((manip) => manip.chargeUuid === currentChargeUuid);
    newData.spanLoads = recheckSpanLoads(rawSpanLoads, section?.supports ?? []);

    // ideally, we want to call recheckCableModif and create an initial state,
    // but this cause inconsistencies with python task that only calls manipulations one by one
    // can refacto ensureSelectedCableModification when initial state is created
    // ponytail: merge persisted section.cable_modifications into charge params on import
    newData.cableModifParams = [
      ...rawCableModif,
      ...(section?.cable_modifications?.filter((mod) => !rawCableModif.some((p) => p.spanUuid === mod.spanUuid)) ?? [])
    ];
    newData.supportManipParams = mergeCableSupportManips(
      newData.supportManipParams,
      section?.cable_support_manipulations,
      currentChargeUuid
    );
    newData.spanManipParams = [
      ...spanManipParams,
      ...(section?.cable_span_manipulations?.filter(
        (spanManip) =>
          // A manipulation saved without a load case belongs to the selected one
          (spanManip.chargeUuid ?? currentChargeUuid) === currentChargeUuid &&
          !spanManipParams.some((p) => p.spanUuid === spanManip.spanUuid)
      ) ?? [])
    ];
    this.plotService.temporaryLoadData = newData;
    // Set before async calls so the effect guard prevents concurrent re-entrant
    // invocations (e.g. liveQuery re-firing while setLoads is still in-flight).
    this.lastLoadedChargeUuid.set(currentChargeUuid);
    this.lastLoadedEngineStudyId.set(engineStudyId);

    // The cached distances belong to the previous load case: a switch that fails before the projection must not
    // leave them behind, and a successful projection replaces them
    this.obstacleStateService.setDistances([]);
    const isSuperseded = this.startRequest();
    this.beginLoadCaseChange();
    try {
      // When there are no saved span loads, pass an empty array so the Python engine
      // takes its "no loads" code path instead of receiving zero-weight placeholder
      // entries created by recheckSpanLoads (which would have the wrong array size).
      // await this.applyCableModifications(newData.cableModifParams ?? []);
      const manipulations = await this.setManipulations(this.plotService.temporaryLoadData);
      if (isSuperseded()) return;
      if (manipulations.error) {
        this.lastLoadedChargeUuid.set(null); // Allow retry on next signal change
        this.plotService.error.set(manipulations.error);
        this.plotService.diagnostics.set(manipulations.diagnostics);
        this.plotService.loading.set(false);
        return;
      }
      await this.workerPythonService.runTask(Task.setLoads, {
        spanLoads: rawSpanLoads.length > 0 ? newData.spanLoads : []
      });
      if (isSuperseded()) return;
      await this.workerPythonService.runTask(Task.changeState, { climate: newData.climate });
      if (isSuperseded()) return;
      await this.resyncObstacles(section);
      if (isSuperseded()) return;
      await this.plotService.refreshProjection();
    } catch (err) {
      this.logger.error('initTemporaryLoadData failed', err);
      if (isSuperseded()) return;
      this.lastLoadedChargeUuid.set(null); // Allow retry on next signal change
      this.plotService.error.set(TaskError.CALCULATION_ERROR);
      // A new studio engine study is only projected once its load case is applied (see initSectionStudio): without
      // this, the plot would stay on the loading spinner instead of showing the error
      this.plotService.loading.set(false);
    } finally {
      this.endLoadCaseChange();
    }
  };

  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  private readonly plotOptionsService = inject(PlotOptionsService);
  private readonly chargesService = inject(ChargesService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly logger = inject(LoggerService);
  private readonly obstacleStateService = inject(ObstacleStateService);

  constructor() {
    effect(() => {
      // The section preview (manual section modal) also builds engine studies: charge cases belong to the studio only
      if (!this.plotService.workerReady() || !this.plotService.isStudioActive()) return;
      // Wait for initSectionStudio to complete: before that, a stale projection can set litData, and the base
      // climate applied at the end of initSectionStudio would overwrite the charge pushed here.
      if (!this.plotService.engineStudyId()) return;
      void this.initTemporaryLoadData();
    });
  }

  /**
   * Calculates the load case, then persists it: `options.persistSectionChanges` first (section records), then the
   * load case itself, with the data captured before the calculation.
   * Nothing is persisted when the calculation fails (engine error, rejected input, time-out): the load case is then
   * restored from storage (data, engine and plot back to the last saved values, see `restoredLoadCase`), and the error
   * is kept in `calculationError`. The same restoration follows a rejected `options.persistSectionChanges`. A time-out
   * or a rejected write rejects. A calculation replaced by a newer request persists and restores nothing.
   * `options.mutate` is applied to the load case data before the calculation.
   * @returns whether the load case was calculated and persisted
   */
  saveTemporaryLoadDataInSection = async (options: SaveLoadCaseOptions = {}): Promise<boolean> => {
    const temporaryLoadData = this.plotService.temporaryLoadData;
    const studyUuid = this.plotService.study()?.uuid;
    const sectionUuid = this.spanService.section()?.uuid;
    if (!studyUuid || !sectionUuid || !temporaryLoadData) {
      return false;
    }
    const currentCharge = await this.chargesService.getSelectedChargeCase(studyUuid, sectionUuid);
    if (!currentCharge) {
      return false;
    }
    this.calculationError.set(null);
    options.mutate?.(temporaryLoadData);
    const isSuperseded = this.startRequest();
    let applied: boolean;
    try {
      applied = await this.calculate(isSuperseded);
      if (applied) await options.persistSectionChanges?.();
    } catch (error) {
      if (!isSuperseded()) await this.restoreSavedLoadCase();
      throw error;
    }
    if (!applied) {
      if (!isSuperseded()) {
        this.calculationError.set(this.plotService.error());
        await this.restoreSavedLoadCase();
      }
      return false;
    }
    await this.chargesService.createOrUpdateCharge(studyUuid, sectionUuid, {
      ...currentCharge,
      data: temporaryLoadData
    });
    return true;
  };

  /** Rebuilds the load case data from storage, pushes it to the engine and redraws, then notifies the forms. */
  private async restoreSavedLoadCase(): Promise<void> {
    this.lastLoadedChargeUuid.set(null);
    await this.initTemporaryLoadData();
    this.restoredLoadCase.update((revision) => revision + 1);
  }

  private async setManipulations(temporaryLoadData: ChargeData) {
    // Manipulations stay saved when their support is deleted, and the engine rejects an unknown index: they are
    // skipped. A span starts from its left support, so the last support has none
    const spanCount = (this.spanService.section()?.supports?.length ?? 0) - 1;
    const cableModifPythonInputs: LengthCableInputs[] = [];
    for (const cableModif of temporaryLoadData.cableModifParams) {
      const spanIndex = this.spanService.getSupportIndex(cableModif.spanUuid);
      if (spanIndex < 0 || spanIndex >= spanCount) continue;
      const inputs = { ...omit(cableModif, ['uuid', 'spanUuid']), spanIndex };
      cableModifPythonInputs.push(inputs);
    }
    const supportManipPythonInputs: SupportManipInputs[] = [];
    for (const supportManip of temporaryLoadData.supportManipParams) {
      const supportIndex = this.spanService.getSupportIndex(supportManip.supportUuid);
      if (supportIndex < 0) continue;
      const inputs = { ...omit(supportManip, ['uuid', 'supportUuid', 'chargeUuid']), supportIndex };
      supportManipPythonInputs.push(inputs);
    }

    const spanManipPythonInputs: SpanManipInputs[] = [];
    for (const spanManip of temporaryLoadData.spanManipParams) {
      const spanIndex = this.spanService.getSupportIndex(spanManip.spanUuid);
      if (spanIndex < 0 || spanIndex >= spanCount) continue;
      const inputs = { ...omit(spanManip, ['uuid', 'spanUuid', 'chargeUuid', 'chainName']), spanIndex };
      spanManipPythonInputs.push(inputs);
    }

    const manipPythonInputs = {
      cableModifParams: cableModifPythonInputs,
      supportManipParams: supportManipPythonInputs,
      spanManipParams: spanManipPythonInputs
    };
    return this.workerPythonService.runTask(Task.applyManipulations, manipPythonInputs);
  }

  /**
   * Re-register all saved obstacles (and floors, treated as obstacles) in the Python engine.
   *
   */
  private async resyncObstacles(section: Section | null | undefined): Promise<void> {
    const floorObstacles = (section?.floors ?? []).map((floor) =>
      mapFloorToObstacle(floor, section?.supports.findIndex((support) => support.uuid === floor.supportUuid) ?? -1)
    );
    const obstacles = [...(section?.obstacles ?? []), ...floorObstacles];
    if (obstacles.length > 0) {
      await this.obstacleStateService.syncObstacles(obstacles, this.plotOptionsService.plotOptions());
    }
  }

  /**
   * Calculate the load by running the changeState task, then re-sync all saved obstacles on top.
   * @returns whether the load case was applied to the engine and projected; false on an engine error, an
   * unsuccessful state change, missing load case data, or once a newer request replaced it. A time-out rejects.
   */
  calculateLoad = async (): Promise<boolean> => {
    if (!this.plotService.temporaryLoadData) {
      return false;
    }
    return this.calculate(this.startRequest());
  };

  private async calculate(isSuperseded: () => boolean): Promise<boolean> {
    const temporaryLoadData = this.plotService.temporaryLoadData;
    if (!temporaryLoadData) {
      return false;
    }
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    let applied = false;
    this.plotOptionsService.refreshCamera();
    this.plotService.loading.set(true);
    this.beginLoadCaseChange();
    try {
      const currentSection = this.spanService.section();
      const checkedSpanLoads = recheckSpanLoads(temporaryLoadData.spanLoads, currentSection?.supports ?? []);
      this.plotService.temporaryLoadData = {
        ...temporaryLoadData,
        spanLoads: checkedSpanLoads
      };

      const manipulations = await this.setManipulations(this.plotService.temporaryLoadData);
      if (isSuperseded()) return false;
      if (manipulations.error) {
        this.plotService.error.set(manipulations.error);
        this.plotService.diagnostics.set(manipulations.diagnostics);
        return false;
      }

      const loads = await this.workerPythonService.runTask(Task.setLoads, {
        spanLoads: checkedSpanLoads
      });
      if (isSuperseded()) return false;
      if (loads.error) {
        this.plotService.error.set(loads.error);
        this.plotService.diagnostics.set(loads.diagnostics);
        return false;
      }

      const {
        result: changeResult,
        error,
        diagnostics
      } = await this.workerPythonService.runTask(Task.changeState, {
        climate: temporaryLoadData.climate
      });
      if (isSuperseded()) return false;

      if (error) {
        this.plotService.error.set(error);
        this.plotService.diagnostics.set(diagnostics);
        return false;
      }

      if (!changeResult?.success) {
        return false;
      }

      await this.resyncObstacles(currentSection);
      if (isSuperseded()) return false;

      // refreshProjection gets all data (litData, baseLitData, obstacles, distances)
      await this.plotService.refreshProjection();
      if (isSuperseded()) return false;
      applied = true;
      this.pendingLoadAlongSpan.set(null);
      return true;
    } finally {
      if (!isSuperseded()) {
        this.lastLoadedChargeUuid.set(applied ? chargeUuid : null);
        this.lastLoadedEngineStudyId.set(this.plotService.engineStudyId());
        this.plotService.loading.set(false);
      }
      this.endLoadCaseChange();
    }
  }

  /**
   * Reset the span load for the given support UUID in the temporary load data. The engine is not touched.
   * No longer used by the forms, which pass `resetSpanLoad` as the `mutate` option of `saveTemporaryLoadDataInSection`
   * (see `deadcode.md`).
   */
  deleteSpanLoad(supportUuid: string): void {
    const temporaryLoadData = this.plotService.temporaryLoadData;
    if (temporaryLoadData) resetSpanLoad(temporaryLoadData, supportUuid);
  }

  /**
   * Clear all loads from the Python engine and reset to the default change state
   * (base climate, no span loads), then refresh the plot.
   * The caller is responsible for deleting the charge from the database.
   */
  async deleteLoad(): Promise<void> {
    const isSuperseded = this.startRequest();
    this.beginLoadCaseChange();
    try {
      await this.workerPythonService.runTask(Task.deleteAllLoads, undefined);
      if (isSuperseded()) return;
      const baseClimate = getBaseClimate(this.spanService.section());
      await this.workerPythonService.runTask(Task.changeState, { climate: baseClimate });
      if (isSuperseded()) return;
      this.plotService.temporaryLoadData = null;
      this.lastLoadedChargeUuid.set(null);
      await this.plotService.refreshProjection();
    } finally {
      // The deletion may have replaced a calculation, which then leaves the loading state to it
      if (!isSuperseded()) {
        this.plotService.loading.set(false);
      }
      this.endLoadCaseChange();
    }
  }
}
