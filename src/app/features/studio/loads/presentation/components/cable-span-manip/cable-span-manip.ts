import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { v4 as uuidv4 } from 'uuid';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputText } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { ChainsService } from '@shared/catalog/services/chains.service';
import { AnchoringType, CableManipMethod, CableManipType, CableSpanManipulation } from '@shared/domain';
import { CableSpanManipService } from '../../services/cableSpanManip.service';
import { CABLE_SPAN_MANIP_DEFAULTS, CableSpanManipFormControls } from './cable-span-manip.interfaces';
import {
  ALTITUDE_MAX,
  ALTITUDE_MIN,
  LATERAL_DISTANCE_MAX,
  LATERAL_DISTANCE_MIN,
  LONGITUDINAL_DISTANCE_MAX,
  LONGITUDINAL_DISTANCE_MIN,
  SLING_LENGTH_DEFAULT,
  SLING_LENGTH_MAX,
  SLING_LENGTH_MIN
} from './cable-span-manip.constantes';
import { maxDecimalsValidator } from '@shared/helpers/numberValidators';
import { getControlErrorIds } from '@shared/helpers/formErrors.helpers';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';
import { LoadFormsService } from '../../services/loadForms.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { buildCableSpanManipDistanceInputs } from './cable-span-manip.helpers';

@Component({
  selector: 'app-cable-span-manip',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    InputText,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    MessageModule,
    ButtonComponent,
    IconComponent,
    TranslocoModule,
    DecimalPipe
  ],
  templateUrl: './cable-span-manip.html',
  styleUrl: './cable-span-manip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Component for configuring cable span manipulations (crane or temporary support) on a span. */
export class CableSpanManipComponent implements OnInit {
  /**
   * Normalize legacy cable span manipulations that lack chargeUuid.
   * Legacy records (saved before per-charge tracking) are assigned the given chargeUuid
   * only if a valid charge context is available. Returns a normalized array where each
   * record is guaranteed to have a non-null chargeUuid for filtering.
   * @param manipulations Array of manipulations, some of which may lack chargeUuid
   * @param chargeUuid The charge UUID to assign to legacy records (null = skip normalization)
   * @returns Array with legacy records normalized to have chargeUuid, or original if chargeUuid is null
   */
  private static normalizeLegacyManipulations(
    manipulations: (CableSpanManipulation | Partial<CableSpanManipulation>)[] | undefined,
    chargeUuid: string | null
  ): (CableSpanManipulation | Partial<CableSpanManipulation>)[] {
    if (!manipulations || !chargeUuid) return manipulations ?? [];
    // Only normalize if we have a valid charge context (chargeUuid is not null).
    return manipulations.map((m) => ({
      ...m,
      // Legacy records lack chargeUuid; assign the current charge for backwards compatibility.
      // When saved, they are persisted with the new chargeUuid, completing the migration.
      chargeUuid: m.chargeUuid ?? chargeUuid
    }));
  }
  private readonly fb = inject(FormBuilder);
  private readonly loadFormsService = inject(LoadFormsService);
  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  private readonly cableSpanManipService = inject(CableSpanManipService);
  private readonly chainsService = inject(ChainsService);
  private readonly translocoService = inject(TranslocoService);
  private readonly logger = inject(LoggerService);
  private readonly notificationService = inject(NotificationService);
  private readonly workerPythonService = inject(WorkerPythonService);

  readonly isLoading = signal(false);
  /**
   * Indicative 3D distance (m) between the manipulated cable point and the fixed point, `null` until calculated.
   * Never persisted nor sent to Calculate; cleared as soon as an input changes.
   */
  readonly distance = signal<number | null>(null);
  readonly isCalculatingDistance = signal(false);
  // Incremented each time the distance is cleared, so that a response received afterwards is ignored.
  private distanceContext = 0;
  /** Whether the form has been modified since the last save (a successful Calculate saves). */
  readonly isDirtySinceLastSave = signal(false);
  // Whether the selected span has a manipulation to delete, saved in the section or only in the load case
  readonly canDelete = signal(false);

  readonly form = this.fb.group<CableSpanManipFormControls>({
    spanUuid: new FormControl<string | null>(null, { validators: [Validators.required] }),
    referenceSupport: new FormControl<'LEFT' | 'RIGHT' | null>(
      { value: null, disabled: true },
      { validators: [Validators.required] }
    ),
    distanceToRefSupport: new FormControl<number | null>(0),
    cableManipType: new FormControl<CableManipType | null>({ value: 'with_a_crane', disabled: true }),
    cableManipMethod: new FormControl<CableManipMethod | null>({ value: 'clamp', disabled: true }),
    longitudinalDistance: new FormControl<number | null>(0),
    lateralDistance: new FormControl<number | null>(0, {
      validators: [
        Validators.required,
        Validators.min(LATERAL_DISTANCE_MIN),
        Validators.max(LATERAL_DISTANCE_MAX),
        maxDecimalsValidator(2)
      ]
    }),
    altitude: new FormControl<number | null>(0, {
      validators: [
        Validators.required,
        Validators.min(ALTITUDE_MIN),
        Validators.max(ALTITUDE_MAX),
        maxDecimalsValidator(2)
      ]
    }),
    anchoring: new FormControl<AnchoringType | null>({ value: 'with_sling', disabled: true }),
    chainName: new FormControl<string | null>(null),
    chainLength: new FormControl<number | null>(null),
    chainWeight: new FormControl<number | null>(null),
    chainSurface: new FormControl<number | null>(null),
    counterWeight: new FormControl<number | null>(null),
    slingLength: new FormControl<number | null>(SLING_LENGTH_DEFAULT)
  });

  private readonly scopeValueSignal = toSignal(this.form.controls.spanUuid.valueChanges, {
    initialValue: this.form.controls.spanUuid.value
  });
  readonly scopeValue = computed(() => this.scopeValueSignal());

  /** Support data for the currently selected span's left support, reactive to section changes. */
  private readonly selectedSupportData = computed(() => {
    const uuid = this.scopeValueSignal();
    if (!uuid) return null;
    return this.spanService.section()?.supports?.find((s) => s.uuid === uuid) ?? null;
  });

  /** Dynamic min for distanceToRefSupport — reactive to section and scope changes. */
  readonly distRefSupportMin = computed(() => -Math.abs(this.selectedSupportData()?.armLength ?? 0));
  /** Dynamic max for distanceToRefSupport — reactive to section and scope changes. */
  readonly distRefSupportMax = computed(() => {
    const support = this.selectedSupportData();
    return (support?.spanLength ?? 0) + Math.abs(support?.armLength ?? 0);
  });

  readonly spansOptions = this.spanService.getSpanOptions;
  readonly supportRefOptions = signal<{ label: string; value: 'LEFT' | 'RIGHT' }[]>([]);
  readonly chainNameOptions = signal<{ label: string; value: string }[]>([]);

  readonly longitudinalDistanceMin = LONGITUDINAL_DISTANCE_MIN;
  readonly longitudinalDistanceMax = LONGITUDINAL_DISTANCE_MAX;
  readonly lateralDistanceMin = LATERAL_DISTANCE_MIN;
  readonly lateralDistanceMax = LATERAL_DISTANCE_MAX;
  readonly altitudeMin = ALTITUDE_MIN;
  readonly altitudeMax = ALTITUDE_MAX;
  readonly slingLengthMin = SLING_LENGTH_MIN;
  readonly slingLengthMax = SLING_LENGTH_MAX;

  readonly cableManipTypeOptions = [
    {
      label: this.translocoService.translate('loads.cable-span-manip.with-a-crane-option'),
      value: 'with_a_crane' as CableManipType
    },
    {
      label: this.translocoService.translate('loads.cable-span-manip.temporary-support-option'),
      value: 'temporary_support' as CableManipType
    }
  ];

  readonly cableManipMethodOptions = [
    {
      label: this.translocoService.translate('loads.cable-span-manip.clamp-option'),
      value: 'clamp' as CableManipMethod
    },
    {
      label: this.translocoService.translate('loads.cable-span-manip.pulley-option'),
      value: 'pulley' as CableManipMethod
    }
  ];

  readonly anchoringOptions = [
    {
      label: this.translocoService.translate('loads.cable-span-manip.with-sling-option'),
      value: 'with_sling' as AnchoringType
    },
    { label: this.translocoService.translate('loads.shared.with-chain-option'), value: 'with_chain' as AnchoringType }
  ];

  // Signals derived from form values to drive conditional template rendering
  private readonly cableManipTypeSignal = toSignal(this.form.controls.cableManipType.valueChanges, {
    initialValue: this.form.controls.cableManipType.value
  });
  private readonly anchoringSignal = toSignal(this.form.controls.anchoring.valueChanges, {
    initialValue: this.form.controls.anchoring.value
  });

  readonly isWithCrane = computed(() => this.cableManipTypeSignal() === 'with_a_crane');
  readonly isWithChain = computed(() => this.anchoringSignal() === 'with_chain');
  readonly isWithSling = computed(() => this.anchoringSignal() === 'with_sling');

  private _previousChargeUuid: string | null | undefined = undefined;

  // Back to the saved values once a failed calculation restored the load case
  private readonly _reloadOnRestore = effect(() => {
    if (!this.loadFormsService.restoredLoadCase()) return;
    untracked(() => this.onScopeChange(this.form.controls.spanUuid.value));
  });

  // Re-populate the form when the active load case changes so that each
  // (span, charge) pair shows its own saved manipulation.
  private readonly _reloadOnChargeChange = effect(() => {
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    if (chargeUuid === this._previousChargeUuid) return;
    this._previousChargeUuid = chargeUuid;
    untracked(() => this.onScopeChange(this.form.controls.spanUuid.value));
  });

  // Pre-select the span whose manipulation icon was clicked on the section plot: patch the span control and re-run the
  // pre-fill flow, then clear the signal so the same span can be selected again
  private readonly _selectSpanFromPlot = effect(() => {
    const spanUuid = this.cableSpanManipService.selectedSpanUuid();
    if (!spanUuid) return;
    untracked(() => {
      this.form.controls.spanUuid.setValue(spanUuid);
      this.onScopeChange(spanUuid);
      this.cableSpanManipService.clearSelectedSpan();
    });
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  private readonly _syncTemporaryManipulation = effect(() => {
    this.formValue();
    untracked(() => this.syncTemporaryManipulation());
  });

  constructor() {
    // Track dirty state whenever any enabled form field changes.
    // scope changes are corrected immediately by onScopeChange().
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.isDirtySinceLastSave.set(true);
      this.clearDistance();
    });

    // Dynamic range validators that read min/max from signals on each validation run.
    // updateValueAndValidity() is called explicitly in onScopeChange() to re-validate
    // when the selected span changes.
    this.form.controls.distanceToRefSupport.setValidators([
      Validators.required,
      (ctrl) => Validators.min(this.distRefSupportMin())(ctrl),
      (ctrl) => Validators.max(this.distRefSupportMax())(ctrl),
      maxDecimalsValidator(2)
    ]);

    // Dynamic validators for longitudinalDistance — required only when using a crane
    this.form.controls.longitudinalDistance.setValidators([
      (ctrl) => (this.cableManipTypeSignal() === 'with_a_crane' ? Validators.required(ctrl) : null),
      (ctrl) =>
        this.cableManipTypeSignal() === 'with_a_crane' ? Validators.min(LONGITUDINAL_DISTANCE_MIN)(ctrl) : null,
      (ctrl) =>
        this.cableManipTypeSignal() === 'with_a_crane' ? Validators.max(LONGITUDINAL_DISTANCE_MAX)(ctrl) : null,
      maxDecimalsValidator(2)
    ]);
    effect(() => {
      this.cableManipTypeSignal();
      untracked(() => this.form.controls.longitudinalDistance.updateValueAndValidity({ emitEvent: false }));
    });

    // Dynamic validators for anchoring-dependent fields
    const chainFields = ['chainName'] as const;
    for (const field of chainFields) {
      this.form.controls[field].setValidators([
        (ctrl) => (this.anchoringSignal() === 'with_chain' ? Validators.required(ctrl) : null)
      ]);
    }
    const chainNumericFields = ['chainWeight', 'chainSurface', 'counterWeight'] as const;
    for (const field of chainNumericFields) {
      this.form.controls[field].setValidators([
        (ctrl) => (this.anchoringSignal() === 'with_chain' ? Validators.required(ctrl) : null),
        maxDecimalsValidator(2)
      ]);
    }
    this.form.controls.chainLength.setValidators([
      (ctrl) => (this.anchoringSignal() === 'with_chain' ? Validators.required(ctrl) : null),
      maxDecimalsValidator(2)
    ]);
    this.form.controls.slingLength.setValidators([
      (ctrl) => (this.anchoringSignal() === 'with_sling' ? Validators.required(ctrl) : null),
      (ctrl) => (this.anchoringSignal() === 'with_sling' ? Validators.min(SLING_LENGTH_MIN)(ctrl) : null),
      (ctrl) => (this.anchoringSignal() === 'with_sling' ? Validators.max(SLING_LENGTH_MAX)(ctrl) : null),
      maxDecimalsValidator(2)
    ]);
    effect(() => {
      this.anchoringSignal();
      untracked(() => {
        for (const field of chainFields) {
          this.form.controls[field].updateValueAndValidity({ emitEvent: false });
        }
        for (const field of chainNumericFields) {
          this.form.controls[field].updateValueAndValidity({ emitEvent: false });
        }
        this.form.controls.chainLength.updateValueAndValidity({ emitEvent: false });
        this.form.controls.slingLength.updateValueAndValidity({ emitEvent: false });
      });
    });
  }

  ngOnInit(): void {
    void this.loadChains();
  }

  private async loadChains(): Promise<void> {
    const chains = (await this.chainsService.getChains()) ?? [];
    chains.sort((a, b) => a.chain_name.localeCompare(b.chain_name));
    this.chainNameOptions.set(chains.map((c) => ({ label: c.chain_name, value: c.chain_name })));
  }

  onScopeChange(uuid: string | null): void {
    this.clearDistance();
    if (!uuid) {
      this.supportRefOptions.set([]);
      this.form.controls.referenceSupport.reset();
      this.form.controls.referenceSupport.disable({ emitEvent: false });
      this.isDirtySinceLastSave.set(false);
      return;
    }

    const index = this.spanService.getSupportIndex(uuid);
    if (index < 0) return;

    this.supportRefOptions.set(this.spanService.getSupportOptions(uuid));
    this.form.controls.referenceSupport.enable({ emitEvent: false });

    const savedManip = this.findSpanManipulation(uuid);

    if (savedManip) {
      this.canDelete.set(true);
      this.form.reset(
        {
          ...CABLE_SPAN_MANIP_DEFAULTS,
          spanUuid: uuid,
          referenceSupport: savedManip.referenceSupport,
          distanceToRefSupport: savedManip.distanceToRefSupport,
          longitudinalDistance: savedManip.longitudinalDistance ?? 0,
          lateralDistance: savedManip.lateralDistance,
          altitude: savedManip.altitude,
          chainName: savedManip.chainName,
          chainLength: savedManip.chainLength,
          chainWeight: savedManip.chainWeight,
          chainSurface: savedManip.chainSurface,
          counterWeight: savedManip.counterWeight,
          slingLength: savedManip.slingLength
        },
        { emitEvent: false }
      );
    } else {
      this.form.reset({ ...CABLE_SPAN_MANIP_DEFAULTS, spanUuid: uuid }, { emitEvent: false });
      this.canDelete.set(false);
    }

    this.form.controls.distanceToRefSupport.updateValueAndValidity({ emitEvent: false });
    // New manipulation: allow saving defaults immediately. Existing: require a change first.
    this.isDirtySinceLastSave.set(savedManip == null);
  }

  resetForm(): void {
    this.clearDistance();
    this.form.reset(
      { ...CABLE_SPAN_MANIP_DEFAULTS, spanUuid: this.form.controls.spanUuid.value },
      { emitEvent: false }
    );
    this.syncTemporaryManipulation();
    this.isDirtySinceLastSave.set(false);
  }

  zoomToSpan(): void {
    const uuid = this.form.controls.spanUuid.value;
    if (!uuid) return;
    const index = this.spanService.getSupportIndex(uuid);
    if (index < 0) return;
    this.plotService.plotOptionsChange({ startSupport: index, endSupport: index + 1 });
  }

  /**
   * Calculates the load case, then saves the manipulation and the load case in the study. If the calculation fails,
   * nothing is saved and the form goes back to the saved values.
   */
  async calculateSpanManip(): Promise<void> {
    if (this.form.invalid) return;
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    // form.invalid guard above ensures required fields are non-null;
    // disabled controls (cableManipType, cableManipMethod, anchoring) are always initialised.
    if (!chargeUuid) return;
    const spanUuid = this.form.controls.spanUuid.value;
    this.isLoading.set(true);
    const createdSupportManip = this.createSpanManipFromForm(chargeUuid);
    try {
      const saved = await this.loadFormsService.saveTemporaryLoadDataInSection({
        persistSectionChanges: async () => {
          await this.cableSpanManipService.save(createdSupportManip);
          await this.cableSpanManipService.reloadSection();
        }
      });
      if (!saved) return;
      // Another span or load case may have been selected while saving: its form is left alone
      if (
        this.form.controls.spanUuid.value === spanUuid &&
        this.spanService.section()?.selected_charge_uuid === chargeUuid
      ) {
        this.canDelete.set(true);
      }
      this.isDirtySinceLastSave.set(false);
    } finally {
      this.isLoading.set(false);
    }
  }

  private createSpanManipFromForm(chargeUuid: string) {
    const raw = this.form.getRawValue();
    const createdSupportManip = {
      spanUuid: raw.spanUuid!,
      chargeUuid,
      referenceSupport: raw.referenceSupport!,
      distanceToRefSupport: raw.distanceToRefSupport!,
      cableManipType: raw.cableManipType!,
      cableManipMethod: raw.cableManipMethod!,
      longitudinalDistance: raw.longitudinalDistance,
      lateralDistance: raw.lateralDistance!,
      altitude: raw.altitude!,
      anchoring: raw.anchoring!,
      chainName: raw.chainName,
      chainLength: raw.chainLength,
      chainWeight: raw.chainWeight,
      chainSurface: raw.chainSurface,
      counterWeight: raw.counterWeight,
      slingLength: raw.slingLength!
    };
    return createdSupportManip;
  }

  /**
   * Recalculates the load case without the manipulation of the selected span, then deletes its record (from the
   * section, or from the load case when only saved there) and saves the load case. If the recalculation fails,
   * nothing is deleted and the form goes back to the saved values, so that the deletion can be retried.
   */
  async deleteForm(): Promise<void> {
    const spanUuid = this.form.controls.spanUuid.value;
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    // Normalize legacy records (lacking chargeUuid) before filtering.
    const normalizedManips = CableSpanManipComponent.normalizeLegacyManipulations(
      this.spanService.section()?.cable_span_manipulations,
      chargeUuid
    );
    const uuid =
      spanUuid && chargeUuid
        ? (normalizedManips.find((m) => m.spanUuid === spanUuid && m.chargeUuid === chargeUuid)?.uuid ?? null)
        : null;
    if (!spanUuid) {
      this.clearDistance();
      this.form.reset({ ...CABLE_SPAN_MANIP_DEFAULTS, spanUuid }, { emitEvent: false });
      this.canDelete.set(false);
      return;
    }

    this.isLoading.set(true);
    try {
      const deleted = await this.loadFormsService.saveTemporaryLoadDataInSection({
        // The engine must be calculated without the deleted manipulation
        mutate: (data) => {
          data.spanManipParams = (data.spanManipParams ?? []).filter((m) => m.spanUuid !== spanUuid);
        },
        persistSectionChanges: async () => {
          let removed = false;
          if (uuid) {
            await this.cableSpanManipService.delete(uuid);
            removed = true;
          } else if (chargeUuid) {
            // Applied then saved with the load case only: no section entry, but the plot still shows it
            removed = await this.cableSpanManipService.deleteFromCharge(spanUuid, chargeUuid);
          }
          if (removed) {
            await this.cableSpanManipService.reloadSection();
          }
        }
      });
      if (!deleted) return;
      // Another load case brings its own form and calculation inputs: nothing left to clear
      if ((this.spanService.section()?.selected_charge_uuid ?? null) !== chargeUuid) return;
      // Another span may have been selected in the meantime: its form is left alone
      if (this.form.controls.spanUuid.value === spanUuid) {
        this.clearDistance();
        this.form.reset({ ...CABLE_SPAN_MANIP_DEFAULTS, spanUuid }, { emitEvent: false });
        this.canDelete.set(false);
      }
      this.cableSpanManipService.clearPersistedFormData(spanUuid);
    } catch (error: unknown) {
      this.logger.error('Failed to delete cable span manipulation', error);
      this.notificationService.error(this.translocoService.translate('shared.global-error-handler.unexpected-error'));
    } finally {
      this.isLoading.set(false);
    }
  }

  isFormInvalid(): boolean {
    return this.form.invalid;
  }

  // The distance calculation is unavailable while a required input is empty or invalid, or one is running.
  isDistanceCalculationDisabled(): boolean {
    return this.isCalculatingDistance() || this.getDistanceInputs() === null;
  }

  /**
   * Asks the engine for the distance between the manipulated cable point and the fixed point. The result is only
   * displayed: the form, the load case and the saved manipulation are left untouched.
   */
  async calculateDistance(): Promise<void> {
    const inputs = this.getDistanceInputs();
    if (!inputs || this.isCalculatingDistance()) return;
    const context = ++this.distanceContext;
    this.distance.set(null);
    this.isCalculatingDistance.set(true);
    try {
      const { result, error } = await this.workerPythonService.runTask(Task.calculateSpanManipDistance, inputs);
      if (context !== this.distanceContext) return;
      if (error) {
        this.notifyDistanceError(error);
        return;
      }
      this.distance.set(result.distance);
    } catch (error: unknown) {
      if (context !== this.distanceContext) return;
      this.notifyDistanceError(error);
    } finally {
      if (context === this.distanceContext) this.isCalculatingDistance.set(false);
    }
  }

  private getDistanceInputs() {
    const uuid = this.form.controls.spanUuid.value;
    return uuid ? buildCableSpanManipDistanceInputs(this.spanService.getSupportIndex(uuid), this.form.controls) : null;
  }

  // Forgets the displayed distance and invalidates any calculation still running.
  private clearDistance(): void {
    this.distanceContext++;
    this.distance.set(null);
    this.isCalculatingDistance.set(false);
  }

  private notifyDistanceError(error: unknown): void {
    // TODO: surface the Python error returned by the task instead of this generic message.
    this.logger.error('Failed to calculate the distance between the manipulation points', error);
    this.notificationService.error(this.translocoService.translate('shared.global-error-handler.unexpected-error'));
  }

  getErrorIds(controlName: keyof CableSpanManipFormControls, errorTypes: string[]): string | null {
    return getControlErrorIds(this.form, controlName, errorTypes);
  }

  private findSpanManipulation(spanUuid: string): CableSpanManipulation | Partial<CableSpanManipulation> | undefined {
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    // Normalize legacy records (lacking chargeUuid) before filtering.
    const normalizedManips = CableSpanManipComponent.normalizeLegacyManipulations(
      this.spanService.section()?.cable_span_manipulations,
      chargeUuid
    );
    return (
      this.plotService.temporaryLoadData?.spanManipParams.find(
        (manip) => manip.spanUuid === spanUuid && manip.chargeUuid === chargeUuid
      ) ?? normalizedManips.find((m) => m.spanUuid === spanUuid && m.chargeUuid === chargeUuid)
    );
  }

  private syncTemporaryManipulation(): void {
    const temporaryLoadData = this.plotService.temporaryLoadData;
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    const spanUuid = this.form.controls.spanUuid.value;
    if (!temporaryLoadData || !spanUuid || !chargeUuid) return;

    const params = temporaryLoadData.spanManipParams ?? [];
    const uuid =
      params.find((m) => m.spanUuid === spanUuid)?.uuid ??
      CableSpanManipComponent.normalizeLegacyManipulations(
        this.spanService.section()?.cable_span_manipulations,
        chargeUuid
      ).find((m) => m.spanUuid === spanUuid && m.chargeUuid === chargeUuid)?.uuid ??
      uuidv4();
    temporaryLoadData.spanManipParams = [
      ...params.filter((m) => m.spanUuid !== spanUuid),
      { ...this.createSpanManipFromForm(chargeUuid), uuid }
    ];
  }
}
