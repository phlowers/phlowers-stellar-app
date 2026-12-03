import { ChangeDetectionStrategy, Component, computed, effect, inject, Signal, signal, untracked } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputText } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { CableModification } from '@shared/domain';
import { ChargeData } from '@shared/domain/models/charge.model';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotOptionsService } from '@services/plot/plot-options.service';
import {
  CableLengthChangeFormControls,
  CableWidthType,
  CableModificationControlName
} from './cable-length-change.interfaces';
import { CableModificationsService } from '../../services/cableModifications.service';
import { LoadFormsService } from '../../services/loadForms.service';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';
import { maxDecimalsValidator } from '@shared/helpers/numberValidators';
import { getControlErrorIds } from '@shared/helpers/formErrors.helpers';
import { CABLE_LENGTH_CHANGE_FORM_BOUNDS, CABLE_LENGTH_CHANGE_FORM_DEFAULTS } from './cable-length-change.constantes';

@Component({
  selector: 'app-cable-length-change',
  imports: [
    ReactiveFormsModule,
    InputText,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    MessageModule,
    ButtonComponent,
    IconComponent,
    TranslocoModule
  ],
  templateUrl: './cable-length-change.html',
  styleUrl: './cable-length-change.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Component for configuring cable length modifications (shortening or lengthening) on a span. */
export class CableLengthChangeComponent {
  private readonly fb = inject(FormBuilder);
  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  private readonly plotOptionsService = inject(PlotOptionsService);
  private readonly cableModificationsService = inject(CableModificationsService);
  private readonly loadFormsService = inject(LoadFormsService);
  private readonly translocoService = inject(TranslocoService);
  private readonly logger = inject(LoggerService);
  private readonly notificationService = inject(NotificationService);

  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  /** Whether the form has been modified since the last save (a successful Calculate saves; RG.LON-CAB.ENR-BTN.1). */
  readonly isDirtySinceLastSave = signal(false);

  readonly form = this.fb.group<CableLengthChangeFormControls>({
    spanUuid: new FormControl<string | null>(null, { validators: [Validators.required] }),
    supportRef: new FormControl<'LEFT' | 'RIGHT' | null>(
      { value: null, disabled: true },
      { validators: [Validators.required] }
    ),
    modificationType: new FormControl<CableWidthType | null>('lengthening', { validators: [Validators.required] }),
    modifiedLengthCable: new FormControl<number | null>(CABLE_LENGTH_CHANGE_FORM_DEFAULTS.modifiedLengthCable, {
      validators: [
        Validators.required,
        Validators.min(CABLE_LENGTH_CHANGE_FORM_BOUNDS.modifiedLengthCableMin),
        Validators.max(CABLE_LENGTH_CHANGE_FORM_BOUNDS.modifiedLengthCableMax),
        maxDecimalsValidator(CABLE_LENGTH_CHANGE_FORM_BOUNDS.maxDecimals)
      ]
    }),
    distanceSupportRef: new FormControl<number | null>(CABLE_LENGTH_CHANGE_FORM_DEFAULTS.distanceSupportRef, {
      validators: [
        Validators.required,
        Validators.min(CABLE_LENGTH_CHANGE_FORM_BOUNDS.distanceSupportRefMin),
        Validators.max(CABLE_LENGTH_CHANGE_FORM_BOUNDS.distanceSupportRefMax),
        maxDecimalsValidator(CABLE_LENGTH_CHANGE_FORM_BOUNDS.maxDecimals)
      ]
    })
  });

  private readonly scopeSignal = toSignal(this.form.controls.spanUuid.valueChanges, {
    initialValue: this.form.controls.spanUuid.value
  });

  readonly scopeValue = computed(() => this.scopeSignal());

  /** Span options per RG.LON-CAB.POR.1. */
  readonly spansOptions = this.spanService.getSpanOptions;

  readonly supportRefOptions = signal<{ label: string; value: 'LEFT' | 'RIGHT' }[]>([]);

  readonly modificationTypeOptions = [
    {
      label: this.translocoService.translate('shared.studio.cable-mod-lengthening'),
      value: 'lengthening' as CableWidthType
    },
    {
      label: this.translocoService.translate('shared.studio.cable-mod-shortening'),
      value: 'shortening' as CableWidthType
    }
  ];

  hasSavedModification = signal<boolean>(true);
  readonly hasActiveModification = computed(() => {
    return this.hasSavedModification();
  });

  private previousSectionUuid: string | null = null;
  private previousChargeUuid: string | null | undefined = undefined;

  private readonly cableModificationControlSignals: Record<CableModificationControlName, Signal<unknown>> = {
    supportRef: toSignal(this.form.controls.supportRef.valueChanges, {
      initialValue: this.form.controls.supportRef.value,
      equal: () => false
    }),
    modificationType: toSignal(this.form.controls.modificationType.valueChanges, {
      initialValue: this.form.controls.modificationType.value,
      equal: () => false
    }),
    modifiedLengthCable: toSignal(this.form.controls.modifiedLengthCable.valueChanges, {
      initialValue: this.form.controls.modifiedLengthCable.value,
      equal: () => false
    }),
    distanceSupportRef: toSignal(this.form.controls.distanceSupportRef.valueChanges, {
      initialValue: this.form.controls.distanceSupportRef.value,
      equal: () => false
    })
  };

  private readonly scopeEffect = effect(() => {
    this.onScopeChange(this.scopeSignal() ?? null);
  });

  private readonly supportRefEffect = effect(() => {
    const value = this.cableModificationControlSignals.supportRef();
    if (value !== null) {
      this.onCableModificationControlChange('supportRef', value);
    }
  });

  private readonly modificationTypeEffect = effect(() => {
    const value = this.cableModificationControlSignals.modificationType();
    if (value !== null) {
      this.onCableModificationControlChange('modificationType', value);
    }
  });

  private readonly modifiedLengthCableEffect = effect(() => {
    const value = this.cableModificationControlSignals.modifiedLengthCable();
    if (value !== null) {
      this.onCableModificationControlChange('modifiedLengthCable', value);
    }
  });

  private readonly distanceSupportRefEffect = effect(() => {
    const value = this.cableModificationControlSignals.distanceSupportRef();
    if (value !== null) {
      this.onCableModificationControlChange('distanceSupportRef', value);
    }
  });

  constructor() {
    // Track dirty state when user edits content fields (RG.LON-CAB.ENR-BTN.1)
    merge(
      this.form.controls.modificationType.valueChanges,
      this.form.controls.modifiedLengthCable.valueChanges,
      this.form.controls.distanceSupportRef.valueChanges,
      this.form.controls.supportRef.valueChanges
    )
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.isDirtySinceLastSave.set(true);
      });

    // Auto-select the currently visible span when section loads or changes (RG.LON-CAB.POR.5)
    effect(() => {
      const section = this.spanService.section();
      if (!section) {
        untracked(() => {
          this.resetForm();
          this.previousSectionUuid = null;
        });
        return;
      }
      if (section.uuid === this.previousSectionUuid) return;
      this.previousSectionUuid = section.uuid;

      const startIndex = untracked(() => this.plotOptionsService.plotOptions().startSupport);
      const defaultUuid = section.supports?.[startIndex]?.uuid ?? section.supports?.[0]?.uuid ?? null;
      untracked(() => {
        this.form.controls.spanUuid.setValue(defaultUuid);
        if (defaultUuid) this.onScopeChange(defaultUuid);
      });
    });

    // Back to the saved values once a failed calculation restored the load case
    effect(() => {
      if (!this.loadFormsService.restoredLoadCase()) return;
      untracked(() => this.onScopeChange(this.form.controls.spanUuid.value));
    });

    // Re-populate the form for the current span when the active load case changes
    effect(() => {
      const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
      if (chargeUuid === this.previousChargeUuid) return;
      this.previousChargeUuid = chargeUuid;
      untracked(() => this.onScopeChange(this.form.controls.spanUuid.value));
    });

    // React to a span pre-selection triggered by clicking the cable modification
    // annotation on the section plot. Patches the scope control and re-runs the
    // existing pre-fill flow, then clears the signal so it can fire again.
    effect(() => {
      // spanUuid is misleading: is actually same thing as supportUuid
      const spanUuid = this.cableModificationsService.selectedSpanUuid();
      if (!spanUuid) return;
      untracked(() => {
        this.form.controls.spanUuid.setValue(spanUuid);
        this.onScopeChange(spanUuid);
        this.cableModificationsService.clearSelectedSpan();
      });
    });
  }

  onScopeChange(uuid: string | null): void {
    // The preview belongs to the previously-edited span; drop it so the icon
    // falls back to whatever (if anything) was saved for the new scope.
    this.cableModificationsService.clearPreview();
    if (!uuid) {
      this.supportRefOptions.set([]);
      this.form.controls.supportRef.reset();
      this.form.controls.supportRef.disable({ emitEvent: false });
      this.isDirtySinceLastSave.set(false);
      return;
    }
    const index = untracked(() => this.spanService.getSupportIndex(uuid));
    if (index < 0) return;

    this.supportRefOptions.set(untracked(() => this.spanService.getSupportOptions(uuid)));
    this.form.controls.supportRef.enable({ emitEvent: false });

    const savedMod = untracked(() => this.findCableModification(uuid));
    if (savedMod) {
      this.hasSavedModification.set(false);
      this.form.patchValue(
        {
          supportRef: savedMod.supportRef,
          modificationType: savedMod.modificationType,
          modifiedLengthCable: savedMod.modifiedLengthCable,
          distanceSupportRef: savedMod.distanceSupportRef
        },
        { emitEvent: false }
      );
    } else {
      this.form.patchValue(
        {
          supportRef: 'LEFT',
          modificationType: 'lengthening',
          modifiedLengthCable: CABLE_LENGTH_CHANGE_FORM_DEFAULTS.modifiedLengthCable,
          distanceSupportRef: CABLE_LENGTH_CHANGE_FORM_DEFAULTS.distanceSupportRef
        },
        { emitEvent: false }
      );
      this.hasSavedModification.set(true);
    }
    this.statesFormControls();
    this.isDirtySinceLastSave.set(false);
  }

  zoomToSpan(): void {
    const uuid = this.form.controls.spanUuid.value;
    if (!uuid) return;
    const index = this.spanService.getSupportIndex(uuid);
    if (index < 0) return;
    this.plotService.plotOptionsChange({ startSupport: index, endSupport: index + 1 });
  }

  resetForm(): void {
    this.cableModificationsService.clearPreview();
    const defaults = {
      supportRef: 'LEFT' as const,
      modificationType: 'lengthening' as const,
      modifiedLengthCable: CABLE_LENGTH_CHANGE_FORM_DEFAULTS.modifiedLengthCable,
      distanceSupportRef: CABLE_LENGTH_CHANGE_FORM_DEFAULTS.distanceSupportRef
    };
    this.form.patchValue(defaults, { emitEvent: false });
    const cableModification = this.findSelectedCableModification();
    if (cableModification) {
      Object.assign(cableModification, defaults);
    }
    this.statesFormControls();
    this.isDirtySinceLastSave.set(false);
  }

  private statesFormControls() {
    this.form.controls.modificationType.markAsPristine();
    this.form.controls.modificationType.markAsUntouched();
    this.form.controls.modifiedLengthCable.markAsPristine();
    this.form.controls.modifiedLengthCable.markAsUntouched();
    this.form.controls.distanceSupportRef.markAsPristine();
    this.form.controls.distanceSupportRef.markAsUntouched();
    this.form.controls.supportRef.markAsPristine();
    this.form.controls.supportRef.markAsUntouched();
  }

  /** Reload section from DB and update spanService.section signal */
  private async reloadSectionFromDb(): Promise<void> {
    const studyUuid = this.plotService.study()?.uuid;
    const sectionUuid = this.spanService.section()?.uuid;
    if (!studyUuid || !sectionUuid) return;
    const study = await this.cableModificationsService.getStudy(studyUuid);
    if (!study) return;
    const section = study.sections.find((s) => s?.uuid === sectionUuid);
    if (section) {
      this.spanService.section.set(section);
    }
  }

  /**
   * Saves the load case in the study once its calculation succeeds, then reloads the section. On failure nothing is
   * saved, the error is shown, and the form goes back to the saved values (restored by the load forms service).
   */
  async calculateCableLength(): Promise<void> {
    if (this.form.invalid) return;
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const saved = await this.loadFormsService.saveTemporaryLoadDataInSection();
      if (saved) {
        this.hasSavedModification.set(false);
        await this.reloadSectionFromDb();
        this.isDirtySinceLastSave.set(false);
      }
      // After a failure, the restored plot no longer holds the error
      const workerError = saved ? this.plotService.error() : this.loadFormsService.calculationError();
      this.error.set(workerError ? String(workerError) : null);
    } finally {
      this.isLoading.set(false);
    }
  }

  /**
   * Recalculates the load case without the modification of the selected span, then deletes its record and saves the
   * load case. If the recalculation fails, nothing is deleted and the form goes back to the saved values.
   */
  async deleteForm(): Promise<void> {
    const spanUuid = this.form.controls.spanUuid.value;
    const uuid = spanUuid ? (this.findCableModification(spanUuid)?.uuid ?? null) : null;

    this.isLoading.set(true);
    try {
      const deleted = await this.loadFormsService.saveTemporaryLoadDataInSection({
        mutate: (data) => {
          if (spanUuid) this.removeCableModification(data, spanUuid);
        },
        persistSectionChanges: async () => {
          if (!uuid) return;
          await this.cableModificationsService.delete(uuid);
          await this.reloadSectionFromDb();
        }
      });
      if (!deleted) return;
      this.form.patchValue(
        {
          supportRef: 'LEFT',
          modificationType: 'lengthening',
          modifiedLengthCable: CABLE_LENGTH_CHANGE_FORM_DEFAULTS.modifiedLengthCable,
          distanceSupportRef: CABLE_LENGTH_CHANGE_FORM_DEFAULTS.distanceSupportRef
        },
        { emitEvent: false }
      );
      this.cableModificationsService.clearPreview();
      this.hasSavedModification.set(true);
      if (spanUuid) {
        this.cableModificationsService.clearPersistedFormData(spanUuid);
      }
    } catch (error: unknown) {
      this.logger.error('Failed to delete cable modification', error);
      this.notificationService.error(this.translocoService.translate('shared.global-error-handler.unexpected-error'));
    } finally {
      this.isLoading.set(false);
    }
  }

  isFormInvalid(): boolean {
    return this.form.invalid;
  }

  getErrorIds(controlName: string, errorTypes: string[]): string | null {
    return getControlErrorIds(this.form, controlName, errorTypes);
  }

  private findCableModification(spanUuid: string): CableModification | undefined {
    return (
      this.plotService.temporaryLoadData?.cableModifParams?.find(
        (cableModification) => cableModification.spanUuid === spanUuid
      ) ??
      this.spanService
        .section()
        ?.cable_modifications?.find((cableModification) => cableModification.spanUuid === spanUuid)
    );
  }

  private findSelectedCableModification(): CableModification | undefined {
    const spanUuid = this.form.controls.spanUuid.value;
    return this.plotService.temporaryLoadData?.cableModifParams?.find(
      (cableModification) => cableModification.spanUuid === spanUuid
    );
  }
  // could be removed if recheckCableModif() is used (initTemporaryLoadData() in loadForms.service.ts)
  private ensureSelectedCableModification(): CableModification | undefined {
    const spanUuid = this.form.controls.spanUuid.value;
    const temporaryLoadData = this.plotService.temporaryLoadData;
    if (!spanUuid || !temporaryLoadData) {
      return undefined;
    }

    const selectedCableModification = this.findSelectedCableModification();
    if (selectedCableModification) {
      return selectedCableModification;
    }

    const fallbackCableModification = this.spanService
      .section()
      ?.cable_modifications?.find((cableModification) => cableModification.spanUuid === spanUuid);
    const nextCableModification: CableModification = fallbackCableModification
      ? { ...fallbackCableModification }
      : {
          uuid: uuidv4(),
          spanUuid,
          supportRef: this.form.controls.supportRef.value ?? 'LEFT',
          modificationType: this.form.controls.modificationType.value ?? 'lengthening',
          modifiedLengthCable:
            this.form.controls.modifiedLengthCable.value ?? CABLE_LENGTH_CHANGE_FORM_DEFAULTS.modifiedLengthCable,
          distanceSupportRef:
            this.form.controls.distanceSupportRef.value ?? CABLE_LENGTH_CHANGE_FORM_DEFAULTS.distanceSupportRef
        };

    temporaryLoadData.cableModifParams = [...(temporaryLoadData.cableModifParams ?? []), nextCableModification];
    return nextCableModification;
  }

  private removeCableModification(data: ChargeData, spanUuid: string): void {
    data.cableModifParams = (data.cableModifParams ?? []).filter(
      (cableModification) => cableModification.spanUuid !== spanUuid
    );
  }

  private onCableModificationControlChange(controlName: CableModificationControlName, value: unknown): void {
    const cableModification = this.ensureSelectedCableModification();
    if (!cableModification) {
      return;
    }

    switch (controlName) {
      case 'supportRef':
        cableModification.supportRef = value === 'RIGHT' ? 'RIGHT' : 'LEFT';
        break;
      case 'modificationType':
        cableModification.modificationType = value === 'shortening' ? 'shortening' : 'lengthening';
        break;
      case 'modifiedLengthCable':
        cableModification.modifiedLengthCable =
          typeof value === 'number' ? value : CABLE_LENGTH_CHANGE_FORM_DEFAULTS.modifiedLengthCable;
        break;
      case 'distanceSupportRef':
        cableModification.distanceSupportRef =
          typeof value === 'number' ? value : CABLE_LENGTH_CHANGE_FORM_DEFAULTS.distanceSupportRef;
        break;
    }
  }
}
