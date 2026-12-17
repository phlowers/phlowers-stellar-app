/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  input,
  OnDestroy,
  signal,
  untracked
} from '@angular/core';
import { DecimalPipe, DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { from, map, of, startWith, switchMap } from 'rxjs';
import { CatalogObstacleWindZoneEntity } from '@infrastructure/database/entities/catalog-obstacle-wind-zone.entity';
import { ObstacleConformityType } from '@infrastructure/database/entities/catalog-obstacle-configuration.entity';
import { OBSTACLE_CONFORMITY_CONFIG_KEY } from '@infrastructure/database';
import { CatalogObstacleDistanceEntity, CatalogObstacleRuleDefinitionEntity } from '@infrastructure/database/entities';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { MultiSelectModule } from 'primeng/multiselect';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputText } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ObstacleFormService } from '@services/obstacles-form/obstaclesForm.service';
import { ObstaclesService } from '@services/obstacles/obstacles.service';
import { maxDecimalsValidator } from '@shared/helpers/numberValidators';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import {
  CONFORMITY_BOUNDS,
  CONFORMITY_TASK_TIMEOUT_MS,
  getAltitudeTypeLabels,
  getConformityCableTrackRows,
  getConformityCommonRows,
  getLateralDistanceTypeLabels
} from './conformity.constantes';
import { ConformityOption, ConformityRuleResult, ResultRow } from './conformity.model';
import {
  computeOverhangZoneWidth,
  getConformityHelpImage,
  getEffectiveWindPressure,
  getElectricTensionLabel,
  getVisibleConformityCommonRows,
  hasConformityHelp
} from './conformity.helpers';
import { ConformityPlotResponse } from './conformity-plot.model';
import {
  createConformityPlot,
  CONFORMITY_PLOT_ID,
  purgeConformityPlot,
  resizeConformityPlot
} from './helpers/createConformityPlot';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotService } from '@services/plot/plot.service';
import { FileExportService } from '@core/services/file-export/file-export.service';
import { buildConformityExportFilename, buildConformityExportJson } from './conformity-export.helpers';
import {
  CONFORMITY_EXPORT_FILE_PICKER_TYPES,
  CONFORMITY_EXPORT_UNIT_I18N_KEYS,
  CONFORMITY_EXPORT_UNITS
} from './conformity-export.constantes';
import { ConformityCalculatedInputs, ConformityExportUnits } from './conformity-export.interfaces';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { StorageService } from '@services/storage/storage.service';
import { NotificationService } from '@services/notification/notification.service';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { ConformityReportService } from '@features/studio/obstacles/presentation/services/conformity-report/conformity-report.service';
import { buildStudyCartouche } from '@shared/pdf/pdf-primitives.helpers';
import { Task, TaskInputs } from '@services/worker_python/tasks/types';

@Component({
  selector: 'app-conformity',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogModule,
    SelectModule,
    CheckboxModule,
    MultiSelectModule,
    InputText,
    InputGroupModule,
    InputGroupAddonModule,
    MessageModule,
    ButtonComponent,
    DecimalPipe,
    NgTemplateOutlet,
    IconComponent,
    TooltipModule,
    TranslocoModule
  ],
  templateUrl: './conformity.component.html',
  styleUrl: './conformity.component.scss',
  host: { '[class.graph-enlarged]': 'isGraphEnlarged()' },
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConformityComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  readonly obstacleFormService = inject(ObstacleFormService);
  private readonly obstaclesService = inject(ObstaclesService);
  private readonly spanService = inject(PlotSpanService);
  private readonly storageService = inject(StorageService);
  private readonly notificationService = inject(NotificationService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly translocoService = inject(TranslocoService);
  private readonly plotService = inject(PlotService);
  private readonly fileExportService = inject(FileExportService);
  private readonly conformityReportService = inject(ConformityReportService);

  readonly isOpen = input<boolean>(false);

  readonly isCalculating = signal(false);
  readonly calculationError = signal<string | null>(null);

  /** Whether the results graph is enlarged to fill the modal (hiding the form and result table). */
  readonly isGraphEnlarged = signal(false);

  /** Gates the form's collapse/expand animation. Off for the first render so the enter animation
   * doesn't fire (and collapse the form) as the PrimeNG dialog opens; enabled once the view is in
   * place so later enlarge/reduce toggles still animate. */
  readonly animationsReady = signal(false);
  private readonly enableAnimations = afterNextRender(() => this.animationsReady.set(true), {
    injector: this.injector
  });

  /** Keeps the Plotly plot sized to its container while the enlarge/reduce CSS transition runs. */
  private plotResizeObserver?: ResizeObserver;

  private readonly _conformityResults = signal<Record<string, ConformityRuleResult> | null>(null);
  /** Computed results, set only by `calculate`. Null hides the results section. */
  readonly conformityResults = this._conformityResults.asReadonly();

  /** Form and point the displayed results were computed from, so the export matches them even after edits. */
  private readonly calculatedInputs = signal<ConformityCalculatedInputs | null>(null);

  /** Graph data feeding the `#conformity-plot` cross-section, set alongside the results. */
  private readonly _conformityPlotData = signal<ConformityPlotResponse | null>(null);

  /** Zone color per rule type (from the catalog rule definitions), captured at calculation. */
  private readonly _ruleColorsByType = signal<Record<string, string>>({});

  readonly form = this.fb.group({
    selectedPoint: [null as number | null],
    windZone: [null as string | null],
    windMinus: [false],
    redZonePresence: [false],
    repartitionTemperature: [
      null as number | null,
      [
        Validators.required,
        Validators.min(CONFORMITY_BOUNDS.repartitionTemperature.min),
        Validators.max(CONFORMITY_BOUNDS.repartitionTemperature.max),
        maxDecimalsValidator(2)
      ]
    ],
    lateralDistanceTemperature: [
      null as number | null,
      [
        Validators.required,
        Validators.min(CONFORMITY_BOUNDS.lateralDistanceTemperature.min),
        Validators.max(CONFORMITY_BOUNDS.lateralDistanceTemperature.max),
        maxDecimalsValidator(2)
      ]
    ],
    conformity: this.fb.control<string[] | null>(null, Validators.required)
  });

  /** Single source of truth for the form's value — keeps every derived signal in sync, including
   * after programmatic patches (which is why population uses the default `emitEvent`). */
  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  private readonly formStatus = toSignal(this.form.statusChanges.pipe(startWith(this.form.status)), {
    initialValue: this.form.status
  });

  private readonly selectedPointValue = computed(() => this.formValue().selectedPoint ?? null);
  private readonly redZonePresenceValue = computed(() => this.formValue().redZonePresence ?? false);
  private readonly selectedConformityValues = computed(() => this.formValue().conformity ?? null);

  private readonly obstacleUuid = computed(() => this.obstacleFormService.formValue().uuid ?? null);

  readonly obstacleData = computed(() => {
    const uuid = this.obstacleUuid();
    if (!uuid) return null;
    return this.spanService.section()?.obstacles?.find((o) => o.uuid === uuid) ?? null;
  });

  private readonly obstacleType = computed(() => this.obstacleData()?.type ?? null);

  private readonly savedConformityData = computed(() => this.obstacleData()?.conformityData ?? null);

  readonly showRedZonePresence = toSignal(
    toObservable(this.obstacleType).pipe(
      switchMap((type) => {
        if (!type) return of(false);
        const query = this.storageService.db?.catObstacleConfigurations.where('obstacle_type').equals(type).first();
        return from(query ?? Promise.resolve(null)).pipe(map((config) => config?.red_zone ?? false));
      })
    ),
    { initialValue: false }
  );

  readonly conformityType = toSignal(
    toObservable(this.obstacleType).pipe(
      switchMap((type) => {
        if (!type) return of(null as ObstacleConformityType);
        const query = this.storageService.db?.catObstacleConfigurations.where('obstacle_type').equals(type).first();
        return from(query ?? Promise.resolve(null)).pipe(map((config) => config?.conformity ?? null));
      })
    ),
    { initialValue: null as ObstacleConformityType }
  );

  /** Whether the conformity distances help diagram is open. */
  readonly isHelpOpen = signal(false);

  private readonly activeLang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });

  /** Conformity distances diagram matching the active language. */
  readonly helpImageSrc = computed(() => getConformityHelpImage(this.activeLang()));

  /** Whether the results frame shows the help button (`vegetation` and `cable_track` types only). */
  readonly showHelp = computed(() => hasConformityHelp(this.conformityType()));

  readonly positions = computed(() => this.obstacleData()?.positions ?? []);

  readonly hasMultiplePoints = computed(() => this.positions().length > 1);

  readonly pointOptions = computed(() =>
    this.positions().map((_, i) => ({
      label: this.translocoService.translate('common.point-index-label', { index: i + 1 }),
      value: i
    }))
  );

  readonly activePoint = computed(() => {
    const positions = this.positions();
    if (!positions.length) return null;
    if (!this.hasMultiplePoints()) return positions[0] ?? null;
    const index = this.selectedPointValue();
    return index === null ? null : (positions[index] ?? null);
  });

  readonly spanLabel = computed(() => {
    const supportUuid = this.obstacleData()?.supportUuid;
    if (!supportUuid) return '-';
    return this.spanService.getSpanOptions().find((o) => o.value === supportUuid)?.label ?? '-';
  });

  readonly electricTensionLabel = computed(() => {
    return getElectricTensionLabel(this.spanService.section()?.voltage_idr);
  });

  private readonly altitudeTypeLabels = getAltitudeTypeLabels(this.translocoService);
  private readonly lateralDistanceTypeLabels = getLateralDistanceTypeLabels(this.translocoService);

  readonly altitudeTypeLabel = computed(() => {
    const type = this.obstacleData()?.altitudeType;
    return type ? (this.altitudeTypeLabels[type] ?? type) : '-';
  });

  readonly lateralDistanceTypeLabel = computed(() => {
    const type = this.obstacleData()?.lateralDistanceType;
    return type ? (this.lateralDistanceTypeLabels[type] ?? type) : '-';
  });

  readonly referenceSupportLabel = computed(() => {
    const ref = this.obstacleData()?.referenceSupport;
    if (!ref) return '-';
    return this.obstacleFormService.supportsOptions().find((o) => o.value === ref)?.label ?? ref;
  });

  private readonly allCommonRows = getConformityCommonRows(this.translocoService);
  private readonly visibleCommonRows = computed(() =>
    getVisibleConformityCommonRows(this.allCommonRows, this.conformityType())
  );

  /** Signal-backed accessor that keeps the template binding unchanged. */
  get commonRows(): ResultRow[] {
    return this.visibleCommonRows();
  }

  readonly cableTrackRows = getConformityCableTrackRows(this.translocoService);

  readonly BOUNDS = CONFORMITY_BOUNDS;

  readonly repartitionTemperatureErrorId = computed(() => {
    this.formValue();
    const errors = this.form.controls.repartitionTemperature.errors;
    if (errors?.['min']) return 'repartition-temperature-min-error';
    if (errors?.['max']) return 'repartition-temperature-max-error';
    if (errors?.['maxDecimals'] !== undefined) return 'repartition-temperature-maxDecimals-error';
    return null;
  });

  readonly lateralDistanceTemperatureErrorId = computed(() => {
    this.formValue();
    const errors = this.form.controls.lateralDistanceTemperature.errors;
    if (errors?.['min']) return 'lateral-distance-temperature-min-error';
    if (errors?.['max']) return 'lateral-distance-temperature-max-error';
    if (errors?.['maxDecimals'] !== undefined) return 'lateral-distance-temperature-maxDecimals-error';
    return null;
  });

  private readonly windZones = toSignal(
    from(this.storageService.db?.catObstacleWindZones.toArray() ?? Promise.resolve([])),
    { initialValue: [] as CatalogObstacleWindZoneEntity[] }
  );

  private readonly windZoneDefault = toSignal(
    from(
      this.storageService.db?.catObstacleConformityConfig
        .get(OBSTACLE_CONFORMITY_CONFIG_KEY)
        .then((c) => c?.wind_zone_default ?? null) ?? Promise.resolve(null as string | null)
    ),
    { initialValue: null as string | null }
  );

  private readonly repartitionTemperatureDefault = toSignal(
    from(
      this.storageService.db?.catObstacleConformityConfig
        .get(OBSTACLE_CONFORMITY_CONFIG_KEY)
        .then((c) => c?.repartition_temperature_default ?? null) ?? Promise.resolve(null as number | null)
    ),
    { initialValue: null as number | null }
  );

  private readonly intermediatePointsConfig = toSignal(
    from(
      this.storageService.db?.catObstacleConformityConfig
        .get(OBSTACLE_CONFORMITY_CONFIG_KEY)
        .then((c) => c?.intermediate_point_positions ?? []) ?? Promise.resolve([] as number[])
    ),
    { initialValue: [] as number[] }
  );

  private readonly lateralTemperatureConfig = toSignal(
    from(
      (async (): Promise<{ defaultTemp: number | null; message: string | null; ruleName: string | null }> => {
        const db = this.storageService.db;
        if (!db) return { defaultTemp: null, message: null, ruleName: null };
        const config = await db.catObstacleConformityConfig.get(OBSTACLE_CONFORMITY_CONFIG_KEY);
        const message = config?.lateral_temperature_message ?? null;
        const defaultTemp = config?.lateral_temperature_default ?? null;
        if (!config?.lateral_temperature_rule_type)
          return { defaultTemp: defaultTemp ?? null, message, ruleName: null };
        const rule = await db.catObstacleRuleDefinitions.get(config.lateral_temperature_rule_type);
        return {
          defaultTemp: defaultTemp ?? rule?.lateral_point.temperature ?? null,
          message,
          ruleName: rule?.rule_name ?? null
        };
      })()
    ),
    {
      initialValue: { defaultTemp: null, message: null, ruleName: null } as {
        defaultTemp: number | null;
        message: string | null;
        ruleName: string | null;
      }
    }
  );

  readonly lateralTemperatureHint = computed(() => this.lateralTemperatureConfig().message);
  readonly lateralTemperatureRuleName = computed(() => this.lateralTemperatureConfig().ruleName);

  /** Async-loaded default values for the editable form fields. */
  private readonly defaults = computed(() => ({
    windZone: this.windZoneDefault(),
    repartitionTemperature: this.repartitionTemperatureDefault(),
    lateralDistanceTemperature: this.lateralTemperatureConfig().defaultTemp
  }));

  readonly windZoneOptions = computed(() => this.windZones().map((z) => ({ label: z.label, value: z.label })));

  readonly effectiveWindPressure = computed(() => {
    return getEffectiveWindPressure(this.windZones(), this.formValue().windZone, this.redZonePresenceValue());
  });

  readonly conformityOptions = toSignal(
    toObservable(this.obstacleType).pipe(
      switchMap((type) => {
        const db = this.storageService.db;
        if (!type || !db) return of([] as ConformityOption[]);
        return from(db.catObstacleDistances.where('obstacle_type').equals(type).toArray()).pipe(
          switchMap((distances) => {
            const ruleTypes = distances.map((d) => d.rule_type);
            return from(db.catObstacleRuleDefinitions.where('rule_type').anyOf(ruleTypes).toArray()).pipe(
              map((rules) => {
                const nameByType = new Map(rules.map((r) => [r.rule_type, r.rule_name]));
                return distances.map((d) => ({
                  label: nameByType.get(d.rule_type) ?? d.rule_type,
                  value: d.rule_type,
                  active: d.active
                }));
              })
            );
          })
        );
      })
    ),
    { initialValue: [] as ConformityOption[] }
  );

  /** Conformity rules active by default for the current obstacle type. */
  private readonly initialConformity = computed(() =>
    this.conformityOptions()
      .filter((o) => o.active)
      .map((o) => o.value)
  );

  readonly selectedConformityColumns = computed(() => {
    const selected = this.selectedConformityValues();
    if (!selected?.length) return [];
    const opts = this.conformityOptions();
    return selected.map((v) => opts.find((o) => o.value === v)).filter((o): o is ConformityOption => !!o);
  });

  readonly showLateralColumn = computed(() => this.conformityType() !== 'overhang');

  readonly totalColSpan = computed(
    () => 1 + this.selectedConformityColumns().length * (this.showLateralColumn() ? 2 : 1)
  );

  readonly canCalculate = computed(() => {
    if (this.formStatus() !== 'VALID') return false;
    return !this.hasMultiplePoints() || this.selectedPointValue() !== null;
  });

  /**
   * Point selected in the obstacle tab, null when the obstacle has a single point or no valid selection.
   * The index is shared with floors, so it only applies when the selected measure is this obstacle.
   */
  private activeObstaclePointIndex(): number | null {
    const index = this.obstaclesService.activePointIndex();
    if (this.obstacleUuid() !== this.obstaclesService.selectedMeasureUuid()) return null;
    if (!this.hasMultiplePoints() || index === null || index >= this.positions().length) return null;
    return index;
  }

  /** Tracks which obstacle the form was last fully populated for, so async config/options arriving
   * later only fill still-empty fields instead of clobbering user edits. */
  private lastPopulatedUuid: string | null | undefined = undefined;

  /** Identifies the latest calculation; bumped on close/obstacle change so a pending one cannot publish stale results. */
  private calculationRun = 0;

  private invalidatePendingCalculation(): void {
    this.calculationRun++;
    this.isCalculating.set(false);
  }

  /** Populate the form from the saved conformity data (falling back to defaults) when the obstacle
   * changes, and top up still-empty fields as async config/options resolve. */
  private readonly populateForm = effect(() => {
    const uuid = this.obstacleUuid();
    const saved = this.savedConformityData();
    const defaults = this.defaults();
    const conformityFallback = this.initialConformity();

    untracked(() => {
      const isNewObstacle = uuid !== this.lastPopulatedUuid;
      if (isNewObstacle) {
        this.lastPopulatedUuid = uuid;
        this.invalidatePendingCalculation();
        this._conformityResults.set(null);
        this.calculatedInputs.set(null);
        this._conformityPlotData.set(null);
        this._ruleColorsByType.set({});
      }

      const isEmpty = (value: unknown): boolean =>
        value === null || value === undefined || (Array.isArray(value) && value.length === 0);

      // On a new obstacle: reset every field. Otherwise only fill fields still empty, so
      // late-resolving defaults/options populate without overwriting the user's edits.
      const fill = <T>(control: { value: T; setValue: (value: T) => void }, value: T): void => {
        if (isNewObstacle || isEmpty(control.value)) control.setValue(value);
      };

      const c = this.form.controls;
      fill(c.selectedPoint, saved?.selectedPoint ?? this.activeObstaclePointIndex());
      fill(c.windZone, saved?.windZone ?? defaults.windZone);
      fill(c.repartitionTemperature, saved?.repartitionTemperature ?? defaults.repartitionTemperature);
      fill(c.lateralDistanceTemperature, saved?.lateralDistanceTemperature ?? defaults.lateralDistanceTemperature);
      fill(c.conformity, saved?.conformity ?? conformityFallback);
      if (isNewObstacle) {
        c.windMinus.setValue(saved?.windMinus ?? false);
        c.redZonePresence.setValue(saved?.redZonePresence ?? false);
      }
    });
  });

  /**
   * Preselect the point selected in the obstacle tab when opening, unless a saved point exists.
   * Without a valid active point the selection is cleared so a reopen never keeps a stale point.
   */
  private readonly selectActivePointOnOpen = effect(() => {
    if (!this.isOpen()) return;
    untracked(() => {
      if (this.savedConformityData()?.selectedPoint != null) return;
      this.form.controls.selectedPoint.setValue(this.activeObstaclePointIndex());
    });
  });

  /** Clear results (and close the help diagram) when the modal closes so a reopen starts from a clean slate. */
  private readonly clearResultsOnClose = effect(() => {
    if (!this.isOpen())
      untracked(() => {
        this.invalidatePendingCalculation();
        this._conformityResults.set(null);
        this.calculatedInputs.set(null);
        this._conformityPlotData.set(null);
        this._ruleColorsByType.set({});
        this.isGraphEnlarged.set(false);
        this.isHelpOpen.set(false);
      });
  });

  /**
   * Render (or purge) the `#conformity-plot` cross-section. Reacts to the graph data plus the
   * live conformity selection so toggling a rule adds/removes its zone immediately. The plot div
   * lives inside the results `@if`, so defer to `afterNextRender` and re-check its existence.
   */
  private readonly renderPlot = effect(() => {
    const data = this._conformityPlotData();
    const selectedRuleTypes = this.selectedConformityValues() ?? [];
    const ruleColors = this._ruleColorsByType();
    const conformityType = this.conformityType();
    const showLegend = this.isGraphEnlarged();
    const ruleLabels = Object.fromEntries(this.conformityOptions().map((o) => [o.value, o.label]));
    if (!data) {
      untracked(() => {
        this.disconnectPlotResize();
        purgeConformityPlot(this.document);
      });
      return;
    }
    afterNextRender(
      () => {
        if (this.document.getElementById(CONFORMITY_PLOT_ID)) {
          createConformityPlot(this.document, data, {
            selectedRuleTypes,
            ruleColors,
            conformityType,
            ruleLabels,
            cablePointsLabel: this.translocoService.translate('studio.conformity.cable-points-legend'),
            showLegend
          });
          this.observePlotResize();
        }
      },
      { injector: this.injector }
    );
  });

  /** Rules currently displayed (live selection) that have calculated results, so the export matches the table and plot. */
  private readonly exportRules = computed(() => {
    const results = this._conformityResults();
    return results ? this.selectedConformityColumns().filter((option) => results[option.value]) : [];
  });

  /** True while an export is in progress (file picker open or file being written), to prevent double exports. */
  readonly isExporting = signal(false);

  // True while a report is being generated, to prevent double generation
  readonly isGeneratingReport = signal(false);

  // Gates both the export and the report
  readonly canExport = computed(() => this.calculatedInputs() !== null && this.exportRules().length > 0);

  /** Auto-display results when reopening a saved conformity whose inputs are all present. */
  private readonly autoCalculate = effect(() => {
    const open = this.isOpen();
    const saved = this.savedConformityData();
    const canCalc = this.canCalculate();
    if (!open || !saved || !canCalc) return;
    untracked(() => {
      if (this._conformityResults() === null && !this.isCalculating()) void this.calculate();
    });
  });

  async saveConformityData(): Promise<void> {
    if (!this.canCalculate()) return;
    const uuid = this.obstacleFormService.form.value.uuid;
    if (!uuid) return;
    const v = this.form.getRawValue();
    await this.obstacleFormService.saveConformityData(uuid, {
      selectedPoint: v.selectedPoint,
      windZone: v.windZone,
      windMinus: v.windMinus ?? false,
      redZonePresence: v.redZonePresence ?? false,
      repartitionTemperature: v.repartitionTemperature,
      lateralDistanceTemperature: v.lateralDistanceTemperature,
      conformity: v.conformity
    });
  }

  async calculate(): Promise<void> {
    if (!this.canCalculate()) return;
    const obstacle = this.obstacleData();
    if (!obstacle) return;
    const conformityType = this.conformityType();
    if (!conformityType) {
      this.notificationService.error(this.translocoService.translate('studio.conformity.no-conformity-config-error'));
      return;
    }
    const v = this.form.getRawValue();
    const electricTension = this.spanService.section()?.voltage_idr;

    const run = ++this.calculationRun;
    this.isCalculating.set(true);
    this.calculationError.set(null);

    try {
      const { rules, distances } = await this.loadRuleCatalog(obstacle.type ?? '', v.conformity ?? []);
      if (!electricTension) throw new Error('Missing electric tension');

      const conformityInputs = this.buildConformityInputs(
        obstacle,
        conformityType,
        v,
        electricTension,
        rules,
        distances
      );
      const { result: conformityTaskOutput, error: conformityTaskError } =
        await this.workerPythonService.runTaskWithTimeout(
          Task.getConformity,
          conformityInputs,
          CONFORMITY_TASK_TIMEOUT_MS
        );
      if (conformityTaskError || !conformityTaskOutput) {
        throw new Error(conformityTaskError ?? 'Conformity task failed');
      }
      if (run !== this.calculationRun) return;

      this._conformityResults.set(conformityTaskOutput.results);
      this.calculatedInputs.set({ form: v, pointIndex: conformityInputs.pointIndex });
      this._ruleColorsByType.set(Object.fromEntries(rules.map((r) => [r.rule_type, r.color])));
      this._conformityPlotData.set({
        obstacle: conformityTaskOutput.obstacle,
        conformity: conformityTaskOutput.conformity
      });
    } catch (error) {
      if (run !== this.calculationRun) return;
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.calculationError.set(errorMessage);
      this.notificationService.error(
        this.translocoService.translate('studio.conformity.calculation-failed-error', { errorMessage })
      );
    } finally {
      if (run === this.calculationRun) this.isCalculating.set(false);
    }
  }

  /** Reads the catalog distances and rule definitions of the selected rules for the obstacle type. */
  private async loadRuleCatalog(
    obstacleType: string,
    selectedRuleTypes: string[]
  ): Promise<{ rules: CatalogObstacleRuleDefinitionEntity[]; distances: CatalogObstacleDistanceEntity[] }> {
    const db = this.storageService.db;
    const [distances, rules] = await Promise.all([
      db && obstacleType
        ? db.catObstacleDistances
            .where('obstacle_type')
            .equals(obstacleType)
            .filter((d) => selectedRuleTypes.includes(d.rule_type))
            .toArray()
        : Promise.resolve([]),
      db && selectedRuleTypes.length
        ? db.catObstacleRuleDefinitions.where('rule_type').anyOf(selectedRuleTypes).toArray()
        : Promise.resolve([])
    ]);
    return { rules, distances };
  }

  private buildConformityInputs(
    obstacle: NonNullable<ReturnType<ConformityComponent['obstacleData']>>,
    conformityType: NonNullable<ObstacleConformityType>,
    v: ReturnType<ConformityComponent['form']['getRawValue']>,
    electricTension: string,
    rules: CatalogObstacleRuleDefinitionEntity[],
    distances: CatalogObstacleDistanceEntity[]
  ): TaskInputs[Task.getConformity] {
    const zoneWidth =
      conformityType === 'overhang'
        ? computeOverhangZoneWidth(this.spanService.section()?.supports ?? [], obstacle.supportUuid)
        : undefined;
    return {
      obstacle,
      pointIndex: this.hasMultiplePoints() ? (this.selectedPointValue() ?? 0) : 0,
      electricTension,
      form: {
        windZone: v.windZone,
        windPressure: this.effectiveWindPressure(),
        windMinus: v.windMinus ?? false,
        redZonePresence: v.redZonePresence ?? false,
        repartitionTemperature: v.repartitionTemperature,
        lateralDistanceTemperature: v.lateralDistanceTemperature,
        selectedConformityRules: v.conformity ?? [],
        conformity: v.conformity,
        conformityPlot: conformityType,
        intermediatePoints: this.intermediatePointsConfig(),
        zoneWidth
      },
      rulesClimaticConditions: rules.map((r) => ({
        ruleType: r.rule_type,
        ruleName: r.rule_name,
        lateralPoint: r.lateral_point,
        overhangPoint: r.overhang_point
      })),
      rulesDistances: distances.map((d) => ({
        ruleType: d.rule_type,
        lateral: d.lateral,
        overhang: d.overhang
      }))
    };
  }

  // The displayed results with the obstacle point and form values they come from, and the labels and wind options
  // that both the JSON export and the PDF report write. Null when incomplete
  private displayedCalculation() {
    const obstacle = this.obstacleData();
    const results = this._conformityResults();
    const inputs = this.calculatedInputs();
    const point = inputs ? (this.positions()[inputs.pointIndex] ?? null) : null;
    const rules = this.exportRules().map(({ value, label }) => ({ value, label }));
    if (!obstacle || !results || !inputs || !point || !rules.length) return null;
    const labels = {
      pointLabel: this.translocoService.translate('common.point-index-label', { index: inputs.pointIndex + 1 }),
      spanLabel: this.spanLabel(),
      referenceSupportLabel: this.referenceSupportLabel()
    };
    const windOptions = {
      windZone: inputs.form.windZone,
      windMinus: inputs.form.windMinus ?? false,
      redZonePresence: inputs.form.redZonePresence ?? false
    };
    return { obstacle, results, inputs, point, rules, labels, windOptions, conformityType: this.conformityType() };
  }

  /**
   * Generates the PDF report of the displayed results. Does nothing while a report is already being generated,
   * and notifies an error when no complete calculation is displayed.
   */
  async generateReport(): Promise<void> {
    if (this.isGeneratingReport()) return;
    const calculation = this.displayedCalculation();
    const plot = this._conformityPlotData();
    if (!calculation || !plot) {
      this.notificationService.error(this.translocoService.translate('common.failed-to-generate-report'));
      return;
    }
    const { obstacle, results, inputs, point, rules, labels, windOptions, conformityType } = calculation;
    // Altitude and line-axis distance come from the calculated point drawn in the diagram (x = line-axis
    // distance, y = absolute altitude), not from the raw inputs, which depend on the altitude type
    const plotPoint = plot.obstacle.points[0];
    // Read before the first await: the modal can close while the report is being generated
    const data = {
      generatedAt: new Date(),
      cartouche: buildStudyCartouche(this.plotService.study(), this.spanService.section()),
      obstacle: {
        name: obstacle.name,
        typeName: obstacle.type ?? '',
        ...labels,
        distanceToRefSupport: point.x,
        altitude: plotPoint?.y ?? null,
        distanceToLineAxis: plotPoint?.x ?? null
      },
      assumptions: {
        voltage: this.electricTensionLabel(),
        ...windOptions,
        repartitionTemperature: inputs.form.repartitionTemperature,
        lateralDistanceTemperature: inputs.form.lateralDistanceTemperature
      },
      conformityType,
      rules,
      results,
      plot,
      ruleColors: this._ruleColorsByType()
    };
    this.isGeneratingReport.set(true);
    try {
      const type = obstacle.type ? await this.obstaclesService.getObstacleType(obstacle.type) : undefined;
      if (type) data.obstacle.typeName = type.obstacle_type_name;
      await this.conformityReportService.generateReport(data);
    } finally {
      this.isGeneratingReport.set(false);
    }
  }

  async exportConformity(): Promise<void> {
    if (this.isExporting()) return;
    const calculation = this.displayedCalculation();
    if (!calculation) {
      this.notificationService.error(this.translocoService.translate('studio.conformity.export-invalid-data-error'));
      return;
    }
    const { obstacle, results, point, rules, labels, windOptions, conformityType } = calculation;
    const section = this.spanService.section();
    const units: ConformityExportUnits = {
      ...CONFORMITY_EXPORT_UNITS,
      meter: this.translocoService.translate(CONFORMITY_EXPORT_UNIT_I18N_KEYS.meter),
      celsius: this.translocoService.translate(CONFORMITY_EXPORT_UNIT_I18N_KEYS.celsius),
      pascal: this.translocoService.translate(CONFORMITY_EXPORT_UNIT_I18N_KEYS.pascal)
    };
    const json = buildConformityExportJson({
      section,
      study: this.plotService.study(),
      obstacle,
      point,
      ...labels,
      form: windOptions,
      rules,
      results,
      conformityType,
      units
    });
    this.isExporting.set(true);
    try {
      await this.fileExportService.save(json, buildConformityExportFilename(obstacle.name, section?.name ?? null), {
        mimeType: 'application/json',
        pickerTypes: CONFORMITY_EXPORT_FILE_PICKER_TYPES
      });
    } finally {
      this.isExporting.set(false);
    }
  }

  private generateMockResult(isCableTrack: boolean, conformityCompliance: boolean): ConformityRuleResult {
    const result: ConformityRuleResult = {
      overhangCableAltitude: 42,
      lateralCableAltitude: 38,
      overhangCableLineAxisDistance: 150,
      lateralCableLineAxisDistance: 120,
      overhangDistanceToComply: 5,
      lateralDistanceToComply: 3,
      overhangComplianceAltitude: 7,
      lateralComplianceLineAxisDistance: 4,
      conformityCompliance
    };
    if (isCableTrack) {
      result.overhangTemperature = 15;
      result.lateralTemperature = -5;
      result.overhangWindPressure = 500;
      result.lateralWindPressure = 450;
      result.overhangMinimalDistance = 6;
      result.lateralMinimalDistance = 4;
    }
    return result;
  }

  /** Observe the plot container so Plotly follows its animated size (idempotent per plot div). */
  private observePlotResize(): void {
    if (this.plotResizeObserver || typeof ResizeObserver === 'undefined') return;
    const element = this.document.getElementById(CONFORMITY_PLOT_ID);
    if (!element) return;
    this.plotResizeObserver = new ResizeObserver(() => resizeConformityPlot(this.document));
    this.plotResizeObserver.observe(element);
  }

  private disconnectPlotResize(): void {
    this.plotResizeObserver?.disconnect();
    this.plotResizeObserver = undefined;
  }

  ngOnDestroy(): void {
    this.disconnectPlotResize();
    purgeConformityPlot(this.document);
  }

  /** Single accessor for any overhang/lateral result field, replacing the four per-section getters. */
  getValue(ruleValue: string, key: keyof ConformityRuleResult | null): number | null {
    if (!key) return null;
    const value = this._conformityResults()?.[ruleValue]?.[key];
    return typeof value === 'number' ? value : null;
  }

  getConformityCompliance(ruleValue: string): boolean | null {
    return this._conformityResults()?.[ruleValue]?.conformityCompliance ?? null;
  }

  /** Toggle the results graph between its in-flow size and filling the whole modal, then resize
   * the Plotly plot to match its new container once the layout change has been rendered. */
  toggleGraphSize(): void {
    this.isGraphEnlarged.update((enlarged) => !enlarged);
    afterNextRender(() => resizeConformityPlot(this.document), { injector: this.injector });
  }
}
