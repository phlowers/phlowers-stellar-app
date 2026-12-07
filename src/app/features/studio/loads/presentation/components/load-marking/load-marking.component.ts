import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  Signal,
  signal,
  untracked
} from '@angular/core';
import { FormBuilder, FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputText } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotOptionsService } from '@services/plot/plot-options.service';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { LoadFormsService } from '../../services/loadForms.service';
import { emptySpanLoad, resetSpanLoad } from '../../helpers';
import { LoadType, SpanLoad } from '@shared/domain/models/charge.model';
import { maxDecimalsValidator } from '@shared/helpers/numberValidators';
import { getControlErrorIds } from '@shared/helpers/formErrors.helpers';
import { toSignal } from '@angular/core/rxjs-interop';
import { LoadControlName, SpanFormControls, SupportOption } from './load-marking.interfaces';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { FreePositioningToggleComponent } from '@features/studio/core/presentation/components/free-positioning-toggle/free-positioning-toggle.component';

@Component({
  selector: 'app-load-marking',
  imports: [
    ReactiveFormsModule,
    InputText,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    MessageModule,
    ButtonComponent,
    IconComponent,
    ToggleSwitchModule,
    FormsModule,
    TranslocoModule,
    FreePositioningToggleComponent
  ],
  templateUrl: './load-marking.component.html',
  styleUrl: './load-marking.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Component for configuring span-level loads including type, weight, and position relative to supports. */
export class LoadMarkingComponent {
  private readonly fb = inject(FormBuilder);
  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  readonly plotOptionsService = inject(PlotOptionsService);
  readonly loadFormsService = inject(LoadFormsService);
  private readonly translocoService = inject(TranslocoService);
  readonly chargeUuid = input<string | null>(null);
  readonly form = this.fb.group<SpanFormControls>({
    spanSelect: new FormControl<string | null>(null, {
      validators: [Validators.required]
    }),
    referenceSupport: new FormControl<'LEFT' | 'RIGHT' | null>(
      { value: null, disabled: true },
      {
        validators: [Validators.required]
      }
    ),
    type: new FormControl<LoadType>(LoadType.PUNCTUAL, {
      nonNullable: true,
      validators: [Validators.required]
    }),
    loadPosition: new FormControl<number>(0, { nonNullable: true, validators: [maxDecimalsValidator(1)] }),
    loadWeight: new FormControl<number>(0, { nonNullable: true, validators: [maxDecimalsValidator(1)] })
  });

  readonly spansOptions = computed(() => {
    return this.spanService.getSpanOptions();
  });
  readonly isCalculatingLoad = signal(false);

  readonly supportsOptions = signal<SupportOption[]>([]);

  private readonly spanSelectSignal = toSignal(this.form.controls.spanSelect.valueChanges, {
    initialValue: this.form.controls.spanSelect.value
  });
  readonly spanSelectValue = computed(() => this.spanSelectSignal());

  /** Index of the span currently selected in the tab; frozen when free positioning is switched on. */
  readonly selectedSpanIndex = computed(() => {
    const uuid = this.spanSelectValue();
    if (!uuid) {
      return null;
    }
    const index = this.spanService.getSupportIndex(uuid);
    return index >= 0 ? index : null;
  });

  private readonly loadControlSignals: Record<LoadControlName, Signal<unknown>> = {
    loadPosition: toSignal(this.form.controls.loadPosition.valueChanges, {
      initialValue: this.form.controls.loadPosition.value,
      equal: () => false
    }),
    loadWeight: toSignal(this.form.controls.loadWeight.valueChanges, {
      initialValue: this.form.controls.loadWeight.value,
      equal: () => false
    }),
    type: toSignal(this.form.controls.type.valueChanges, {
      initialValue: this.form.controls.type.value,
      equal: () => false
    }),
    referenceSupport: toSignal(this.form.controls.referenceSupport.valueChanges, {
      initialValue: this.form.controls.referenceSupport.value,
      equal: () => false
    })
  };

  private readonly spanSelectEffect = effect(() => {
    const value = this.spanSelectSignal();
    this.onSpanSelectChange(value ?? null);
    this.loadFormsService.activeSpanSupportUuid.set(value ?? null);
  });

  private readonly chargeChangeEffect = effect(() => {
    this.chargeUuid(); // Tracking: when the UUID changes, the effect rerun
    untracked(() => {
      this.resetLoadFields({ emitEvent: false });
      this.applySelectedLoadValues();
    });
  });

  // Back to the saved values once a failed calculation restored the load case
  private readonly restoredLoadCaseEffect = effect(() => {
    if (!this.loadFormsService.restoredLoadCase()) return;
    untracked(() => {
      this.resetLoadFields({ emitEvent: false });
      this.applySelectedLoadValues();
    });
  });

  private readonly externalSpanSelectionEffect = effect(() => {
    const uuid = this.loadFormsService.selectedSpanSupportUuid();
    if (uuid) {
      this.form.controls.spanSelect.setValue(uuid);
      this.loadFormsService.selectedSpanSupportUuid.set(null);
    }
  });

  private readonly externalLoadPositionEffect = effect(() => {
    const pos = this.loadFormsService.activeLoadPosition();
    if (pos !== null && pos !== undefined) {
      this.form.controls.loadPosition.setValue(pos);
      this.loadFormsService.activeLoadPosition.set(null);
    }
  });

  private readonly loadPositionEffect = effect(() => {
    const value = this.loadControlSignals.loadPosition();
    if (value !== undefined) this.onLoadControlChange('loadPosition', value);
  });

  private readonly loadWeightEffect = effect(() => {
    const value = this.loadControlSignals.loadWeight();
    if (value !== undefined) this.onLoadControlChange('loadWeight', value);
  });

  private readonly typeEffect = effect(() => {
    const value = this.loadControlSignals.type();
    if (value !== undefined) this.onLoadControlChange('type', value);
  });

  private readonly referenceSupportEffect = effect(() => {
    const value = this.loadControlSignals.referenceSupport();
    if (value !== undefined) this.onLoadControlChange('referenceSupport', value);
  });

  loadTypeOptions = [
    { label: this.translocoService.translate('common.punctual-load-label'), value: 'punctual' },
    { label: this.translocoService.translate('common.marking-label'), value: 'marking' }
  ];

  resetForm() {
    this.resetLoadFields({ emitEvent: true });
  }

  /**
   * Recalculates and saves the load case with the span load of the selected span reset, then resets the form. If the
   * recalculation fails, nothing is saved and the form goes back to the saved values.
   */
  async deleteCharge(): Promise<void> {
    const supportUuid = this.form.controls.spanSelect.value;
    if (!supportUuid) return;
    const deleted = await this.loadFormsService.saveTemporaryLoadDataInSection({
      mutate: (data) => resetSpanLoad(data, supportUuid)
    });
    if (!deleted) return;
    this.form.reset();
    this.form.controls.referenceSupport.disable();
  }

  /** Calculates the load case, then saves it in the study once the calculation succeeds (done by the shared save). */
  async calculateLoadCase() {
    if (this.form.invalid) return;
    this.isCalculatingLoad.set(true);
    try {
      await this.loadFormsService.saveTemporaryLoadDataInSection();
    } finally {
      this.isCalculatingLoad.set(false);
    }
  }

  isFormInvalid(): boolean {
    return this.form.invalid;
  }

  getErrorIds(controlName: keyof SpanFormControls, errorTypes: string[]): string | null {
    return getControlErrorIds(this.form, controlName, errorTypes);
  }

  zoomToSpan(): void {
    const uuid = this.form.controls.spanSelect.value;
    if (!uuid) return;
    const index = this.spanService.getSupportIndex(uuid);
    if (index < 0) return;
    this.plotService.plotOptionsChange({
      startSupport: index,
      endSupport: index + 1
    });
  }

  private findSelectedLoad(): SpanLoad | undefined {
    const uuidToFind = this.form.controls.spanSelect.value;
    if (!uuidToFind) {
      return undefined;
    }
    return this.plotService.temporaryLoadData?.spanLoads.find((spanLoad) => spanLoad.supportUuid === uuidToFind);
  }

  private onSpanSelectChange(supportUuid: string | null) {
    if (!supportUuid) {
      this.supportsOptions.set([]);
      this.form.controls.referenceSupport.reset();
      this.form.controls.referenceSupport.disable();
      return;
    }

    const index = untracked(() => this.spanService.getSupportIndex(supportUuid));
    if (index < 0) {
      return;
    }

    this.supportsOptions.set(untracked(() => this.spanService.getSupportOptions(supportUuid)));
    this.form.controls.referenceSupport.enable({ emitEvent: false });
    this.applySelectedLoadValues();
  }

  /** Resets every field except the span selection to its default value. */
  private resetLoadFields(options: { emitEvent: boolean }): void {
    const { referenceSupport, type, loadPosition, loadWeight } = this.form.controls;
    const hasSpan = !!this.form.controls.spanSelect.value;
    referenceSupport.reset(emptySpanLoad.referenceSupport, options);
    if (!hasSpan) {
      referenceSupport.disable(options);
    }
    type.reset(emptySpanLoad.type, options);
    loadPosition.reset(emptySpanLoad.loadPosition, options);
    loadWeight.reset(emptySpanLoad.loadWeight, options);
  }

  private applySelectedLoadValues(): void {
    const load = this.findSelectedLoad();
    if (!load) {
      return;
    }
    this.form.controls.referenceSupport.setValue(load.referenceSupport, { emitEvent: false });
    this.form.controls.type.setValue(load.type, { emitEvent: false });
    this.form.controls.loadWeight.setValue(load.loadWeight ?? 0, { emitEvent: false });
    this.form.controls.loadPosition.setValue(load.loadPosition ?? 0, { emitEvent: false });
  }

  private onLoadControlChange(controlName: LoadControlName, value: unknown) {
    const load = this.findSelectedLoad();
    if (!load) {
      return;
    }

    switch (controlName) {
      case 'loadPosition':
        load.loadPosition = typeof value === 'number' ? value : emptySpanLoad.loadPosition;
        break;
      case 'loadWeight':
        load.loadWeight = typeof value === 'number' ? value : emptySpanLoad.loadWeight;
        break;
      case 'type':
        load.type = value === LoadType.MARKING ? LoadType.MARKING : LoadType.PUNCTUAL;
        if (load.type === LoadType.MARKING) {
          load.loadWeight = 0;
          this.form.controls.loadWeight.setValue(0, { emitEvent: false });
        }
        break;
      case 'referenceSupport':
        if (value === 'LEFT' || value === 'RIGHT') {
          load.referenceSupport = value;
        } else {
          load.referenceSupport = emptySpanLoad.referenceSupport;
        }
        break;
    }
  }
}
