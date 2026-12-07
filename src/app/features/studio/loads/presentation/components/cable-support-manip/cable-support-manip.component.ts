import {
  afterEveryRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  Signal,
  untracked
} from '@angular/core';
import { v4 as uuidv4 } from 'uuid';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputText } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { NotificationService } from '@services/notification/notification.service';
import { formatSupportNumber } from '@shared/helpers/formatSupportNumber';
import { getControlErrorIds } from '@shared/helpers/formErrors.helpers';
import { CableSupportManipService } from '../../services/cableSupportManip.service';
import type { CableSupportManipItem, CableSupportManipulation } from '@shared/domain';
import {
  CABLE_SUPPORT_MANIP_DEFAULTS,
  CableSupportManipFormControls,
  SupportAnchoringType,
  SupportManipType
} from './cable-support-manip.interfaces';
import { CABLE_SUPPORT_MANIP_BOUNDS, conditionalRangeValidators } from './cable-support-manip.constantes';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { LoadFormsService } from '../../services/loadForms.service';

@Component({
  selector: 'app-cable-support-manip',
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
    TranslocoModule
  ],
  templateUrl: './cable-support-manip.component.html',
  styleUrl: './cable-support-manip.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CableSupportManipComponent {
  private readonly fb = inject(FormBuilder);
  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  private readonly loadFormsService = inject(LoadFormsService);
  private readonly cableSupportManipService = inject(CableSupportManipService);
  private readonly notificationService = inject(NotificationService);
  private readonly translocoService = inject(TranslocoService);

  readonly isLoading = signal(false);
  readonly canDelete = signal(false);
  /** Disables manip2 animations for one render cycle during programmatic load-case changes. */
  readonly disableManip2Anim = signal(false);

  readonly form: FormGroup<CableSupportManipFormControls> = this.fb.group<CableSupportManipFormControls>({
    support: new FormControl<string | null>(null, { validators: [Validators.required] }),
    manip1Type: new FormControl<SupportManipType | null>(null, { validators: [Validators.required] }),
    vertDisplacement: new FormControl<number | null>(0, {
      validators: conditionalRangeValidators(
        () => this.manip1TypeSignal?.() === 'crane',
        CABLE_SUPPORT_MANIP_BOUNDS.vertDisplacement
      )
    }),
    anchoring: new FormControl<SupportAnchoringType | null>('without_chain', {
      validators: [
        (ctrl): ValidationErrors | null => (this.manip1TypeSignal?.() === 'crane' ? Validators.required(ctrl) : null)
      ]
    }),
    lateralDistance: new FormControl<number | null>(0, {
      validators: conditionalRangeValidators(
        () => this.manip1TypeSignal?.() === 'crane',
        CABLE_SUPPORT_MANIP_BOUNDS.lateralDistance
      )
    }),
    ropeLength: new FormControl<number | null>(0, {
      validators: conditionalRangeValidators(
        () => this.manip1TypeSignal?.() === 'rope',
        CABLE_SUPPORT_MANIP_BOUNDS.ropeLength
      )
    }),
    shiftingClampLength: new FormControl<number | null>(0, {
      validators: conditionalRangeValidators(
        () => this.manip1TypeSignal?.() === 'shifting',
        CABLE_SUPPORT_MANIP_BOUNDS.shiftingClampLength
      )
    }),
    manip2Type: new FormControl<SupportManipType | null>('shifting'),
    manip2ShiftingClampLength: new FormControl<number | null>(0, {
      validators: conditionalRangeValidators(
        () => this.isManip2Shifting?.(),
        CABLE_SUPPORT_MANIP_BOUNDS.shiftingClampLength
      )
    })
  });

  readonly supportValue = toSignal(this.form.controls.support.valueChanges, {
    initialValue: this.form.controls.support.value
  });

  /** All supports from the current section as select options. */
  readonly supportsOptions = computed<{ label: string; value: string }[]>(() => {
    const supports = this.spanService.section()?.supports ?? [];
    return supports.map((s, i) => ({
      label: s.number ? formatSupportNumber(s.number) : String(i + 1),
      value: s.uuid
    }));
  });

  readonly manip1TypeOptions = [
    {
      label: this.translocoService.translate('loads.cable-support-manip.crane-handling-option'),
      value: 'crane' as SupportManipType
    },
    {
      label: this.translocoService.translate('loads.cable-support-manip.rope-handling-option'),
      value: 'rope' as SupportManipType
    },
    {
      label: this.translocoService.translate('loads.cable-support-manip.shifting-option'),
      value: 'shifting' as SupportManipType
    }
  ];

  readonly anchoringOptions = [
    {
      label: this.translocoService.translate('loads.cable-support-manip.without-chain-option'),
      value: 'without_chain' as SupportAnchoringType
    },
    {
      label: this.translocoService.translate('loads.shared.with-chain-option'),
      value: 'with_chain' as SupportAnchoringType,
      disabled: false
    }
  ];

  private readonly manip1TypeSignal: Signal<SupportManipType | null> = toSignal(
    this.form.controls.manip1Type.valueChanges,
    {
      initialValue: this.form.controls.manip1Type.value
    }
  );

  readonly isCrane = computed(() => this.manip1TypeSignal() === 'crane');
  readonly isRope = computed(() => this.manip1TypeSignal() === 'rope');
  readonly isShifting = computed(() => this.manip1TypeSignal() === 'shifting');

  /** Whether manipulation 2 is currently shown. */
  readonly showManip2 = signal(false);
  /** Whether adding a second manipulation is allowed (crane or rope in manip1). */
  readonly isManip2Available = computed(
    () => this.manip1TypeSignal() === 'crane' || this.manip1TypeSignal() === 'rope'
  );

  readonly manip2TypeOptions = [
    {
      label: this.translocoService.translate('loads.cable-support-manip.shifting-option'),
      value: 'shifting' as SupportManipType
    }
  ];

  private readonly manip2TypeSignal: Signal<SupportManipType | null> = toSignal(
    this.form.controls.manip2Type.valueChanges,
    {
      initialValue: this.form.controls.manip2Type.value
    }
  );

  readonly isManip2Shifting: Signal<boolean> = computed(
    () => this.showManip2() && this.manip2TypeSignal() === 'shifting'
  );

  readonly BOUNDS = CABLE_SUPPORT_MANIP_BOUNDS;

  private readonly _revalidateOnManip1Change = effect(() => {
    this.manip1TypeSignal();
    untracked(() => {
      this.form.controls.vertDisplacement.updateValueAndValidity({ emitEvent: false });
      this.form.controls.anchoring.updateValueAndValidity({ emitEvent: false });
      this.form.controls.lateralDistance.updateValueAndValidity({ emitEvent: false });
      this.form.controls.ropeLength.updateValueAndValidity({ emitEvent: false });
      this.form.controls.shiftingClampLength.updateValueAndValidity({ emitEvent: false });
    });
  });

  /** Hides and resets manip2 when manip1 type no longer allows it. */
  private readonly _clearManip2WhenUnavailable = effect(() => {
    if (!this.isManip2Available()) {
      untracked(() => this.clearManip2());
    }
  });

  private readonly _revalidateManip2ShiftingClamp = effect(() => {
    this.isManip2Shifting();
    untracked(() => this.form.controls.manip2ShiftingClampLength.updateValueAndValidity({ emitEvent: false }));
  });

  private _previousChargeUuid: string | null | undefined = undefined;

  // Back to the saved values once a failed calculation restored the load case
  private readonly _reloadOnRestore = effect(() => {
    if (!this.loadFormsService.restoredLoadCase()) return;
    untracked(() => this.onSupportChange(this.form.controls.support.value));
  });

  // Re-populate the form when the active load case changes so that each
  // (support, charge) pair shows its own saved manipulation.
  private readonly _reloadOnChargeChange = effect(() => {
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    if (chargeUuid === this._previousChargeUuid) return;
    this._previousChargeUuid = chargeUuid;
    // Suppress manip2 animations for this render to prevent overlapping
    // enter/leave transitions when switching load cases rapidly.
    this.disableManip2Anim.set(true);
    untracked(() => this.onSupportChange(this.form.controls.support.value));
  });

  // Pre-select the support whose manipulation icon was clicked on the section plot: patch the support control and
  // re-run the pre-fill flow, then clear the signal so the same support can be selected again
  private readonly _selectSupportFromPlot = effect(() => {
    const supportUuid = this.cableSupportManipService.selectedSupportUuid();
    if (!supportUuid) return;
    untracked(() => {
      this.form.controls.support.setValue(supportUuid);
      this.onSupportChange(supportUuid);
      this.cableSupportManipService.clearSelectedSupport();
    });
  });

  // Re-enable manip2 animations after each render cycle so that
  // user-triggered add/remove interactions still animate normally.
  private readonly _reenableManip2Anim = afterEveryRender(() => {
    if (untracked(() => this.disableManip2Anim())) {
      this.disableManip2Anim.set(false);
    }
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  // effect when any value in the form is modified
  private readonly _syncTemporaryManipulation = effect(() => {
    this.formValue();
    this.showManip2();
    untracked(() => this.syncTemporaryManipulation());
  });

  zoomToSupport(): void {
    const uuid = this.form.controls.support.value;
    if (!uuid) return;
    const supports = this.spanService.section()?.supports ?? [];
    const index = supports.findIndex((s) => s.uuid === uuid);
    if (index < 0) return;
    const start = Math.max(0, index - 1);
    const end = Math.min(supports.length - 1, index + 1);
    this.plotService.plotOptionsChange({ startSupport: start, endSupport: end });
  }

  addManip2(): void {
    this.showManip2.set(true);
  }

  removeManip2(): void {
    this.clearManip2();
  }

  private clearManip2(): void {
    this.showManip2.set(false);
    this.form.controls.manip2Type.reset('shifting');
    this.form.controls.manip2ShiftingClampLength.reset(0, { emitEvent: false });
    this.form.controls.manip2ShiftingClampLength.updateValueAndValidity({ emitEvent: false });
  }

  onSupportChange(uuid: string | null): void {
    if (!uuid) {
      this.canDelete.set(false);
      this.clearManip2();
      this.form.reset({ ...CABLE_SUPPORT_MANIP_DEFAULTS, support: null });
      this.form.controls.manip1Type.updateValueAndValidity();
      return;
    }
    const saved = this.findSupportManipulation(uuid);
    if (saved) {
      this.canDelete.set(true);
      this.showManip2.set(saved.manip2 != null);
      this.form.reset({
        ...CABLE_SUPPORT_MANIP_DEFAULTS,
        support: uuid,
        manip1Type: saved.manip1.type,
        vertDisplacement: saved.manip1.vertDisplacement ?? 0,
        anchoring: saved.manip1.anchoring ?? 'without_chain',
        lateralDistance: saved.manip1.lateralDistance ?? 0,
        ropeLength: saved.manip1.ropeLength ?? 0,
        shiftingClampLength: saved.manip1.shiftingClampLength ?? 0,
        manip2Type: saved.manip2?.type ?? 'shifting',
        manip2ShiftingClampLength: saved.manip2?.shiftingClampLength ?? 0
      });
      this.form.controls.manip1Type.updateValueAndValidity();
    } else {
      this.canDelete.set(false);
      this.clearManip2();
      this.form.reset({ ...CABLE_SUPPORT_MANIP_DEFAULTS, support: uuid });
      this.form.controls.manip1Type.updateValueAndValidity();
    }
  }

  resetForm(): void {
    this.clearManip2();
    this.form.reset({ ...CABLE_SUPPORT_MANIP_DEFAULTS, support: this.form.controls.support.value });
  }

  /**
   * Calculates the load case, then saves the manipulation and the load case in the study. If the calculation fails,
   * nothing is saved, no success notification is shown and the form goes back to the saved values.
   */
  async calculateSupportManip(): Promise<void> {
    if (this.form.invalid) return;
    const chargeUuid = this.spanService.section()?.selected_charge_uuid;
    if (!chargeUuid) {
      return;
    }
    const supportUuid = this.form.controls.support.value;
    this.isLoading.set(true);
    const createdSupportManip = this.createSupportManipFromForm(chargeUuid);
    try {
      const saved = await this.loadFormsService.saveTemporaryLoadDataInSection({
        persistSectionChanges: async () => {
          await this.cableSupportManipService.save(createdSupportManip);
          await this.cableSupportManipService.reloadSection();
        }
      });
      if (!saved) return;
      // Another support or load case may have been selected while saving: its form is left alone
      if (
        this.form.controls.support.value === supportUuid &&
        this.spanService.section()?.selected_charge_uuid === chargeUuid
      ) {
        this.canDelete.set(true);
      }
      this.notificationService.success(this.translocoService.translate('loads.cable-support-manip.saved-notification'));
    } catch {
      this.notificationService.error(
        this.translocoService.translate('loads.cable-support-manip.save-failed-notification')
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  private createSupportManipFromForm(chargeUuid: string) {
    const raw = this.form.getRawValue();
    const manip1 = this.buildManip1(raw);
    const createdSupportManip = {
      supportUuid: raw.support!,
      chargeUuid,
      manip1,
      manip2: this.showManip2()
        ? {
            type: raw.manip2Type!,
            vertDisplacement: null,
            anchoring: null,
            lateralDistance: null,
            ropeLength: null,
            shiftingClampLength: raw.manip2ShiftingClampLength,
            chainName: null,
            chainLength: null,
            chainWeight: null,
            chainSurface: null,
            counterWeight: null
          }
        : null
    };
    return createdSupportManip;
  }

  /**
   * Recalculates the load case without the manipulation of the selected support, then deletes its record (from the
   * section, or from the load case when only saved there) and saves the load case. If the recalculation fails,
   * nothing is deleted and the form goes back to the saved values, so that the deletion can be retried.
   */
  async deleteForm(): Promise<void> {
    const supportUuid = this.form.controls.support.value;
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    const uuid =
      supportUuid && chargeUuid
        ? (this.spanService
            .section()
            ?.cable_support_manipulations?.find((m) => m.supportUuid === supportUuid && m.chargeUuid === chargeUuid)
            ?.uuid ?? null)
        : null;

    this.isLoading.set(true);
    try {
      let removed = false;
      const deleted = await this.loadFormsService.saveTemporaryLoadDataInSection({
        // The engine must be calculated without the deleted manipulation
        mutate: (data) => {
          data.supportManipParams = (data.supportManipParams ?? []).filter((m) => m.supportUuid !== supportUuid);
        },
        persistSectionChanges: async () => {
          if (uuid) {
            await this.cableSupportManipService.delete(uuid);
            removed = true;
          } else if (supportUuid && chargeUuid) {
            // Applied then saved with the load case only: no section entry, but the plot still shows it
            removed = await this.cableSupportManipService.deleteFromCharge(supportUuid, chargeUuid);
          }
          if (removed) {
            await this.cableSupportManipService.reloadSection();
          }
        }
      });
      if (!deleted) return;
      if (removed) {
        this.notificationService.success(
          this.translocoService.translate('loads.cable-support-manip.deleted-notification')
        );
      }
      // Another load case brings its own form and calculation inputs: nothing left to clear
      if ((this.spanService.section()?.selected_charge_uuid ?? null) !== chargeUuid) return;
      // Another support may have been selected in the meantime: its form is left alone
      if (this.form.controls.support.value === supportUuid) {
        this.clearManip2();
        this.form.reset({ ...CABLE_SUPPORT_MANIP_DEFAULTS, support: supportUuid });
        this.canDelete.set(false);
      }
    } catch {
      this.notificationService.error(
        this.translocoService.translate('loads.cable-support-manip.delete-failed-notification')
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  isFormInvalid(): boolean {
    return this.form.invalid;
  }

  private buildManip1(raw: ReturnType<typeof this.form.getRawValue>): CableSupportManipItem {
    if (raw.manip1Type === 'crane') {
      return {
        type: 'crane',
        vertDisplacement: raw.vertDisplacement,
        anchoring: raw.anchoring,
        lateralDistance: raw.lateralDistance,
        ropeLength: null,
        shiftingClampLength: null,
        chainName: null,
        chainLength: null,
        chainWeight: null,
        chainSurface: null,
        counterWeight: null
      };
    }
    if (raw.manip1Type === 'rope') {
      return {
        type: 'rope',
        vertDisplacement: null,
        anchoring: null,
        lateralDistance: null,
        ropeLength: raw.ropeLength,
        shiftingClampLength: null,
        chainName: null,
        chainLength: null,
        chainWeight: null,
        chainSurface: null,
        counterWeight: null
      };
    }
    return {
      type: 'shifting',
      vertDisplacement: null,
      anchoring: null,
      lateralDistance: null,
      ropeLength: null,
      shiftingClampLength: raw.shiftingClampLength,
      chainName: null,
      chainLength: null,
      chainWeight: null,
      chainSurface: null,
      counterWeight: null
    };
  }

  getErrorIds(controlName: keyof CableSupportManipFormControls, errorTypes: string[]): string | null {
    return getControlErrorIds(this.form, controlName, errorTypes);
  }

  private findSupportManipulation(supportUuid: string): CableSupportManipulation | undefined {
    const chargeUuid = this.spanService.section()?.selected_charge_uuid ?? null;
    return (
      this.plotService.temporaryLoadData?.supportManipParams.find(
        (supportManip) => supportManip.supportUuid === supportUuid && supportManip.chargeUuid === chargeUuid
      ) ??
      this.spanService
        .section()
        ?.cable_support_manipulations?.find(
          (manip) => manip.supportUuid === supportUuid && manip.chargeUuid === chargeUuid
        )
    );
  }

  private syncTemporaryManipulation(): void {
    const temporaryLoadData = this.plotService.temporaryLoadData;
    const section = this.spanService.section();
    const chargeUuid = section?.selected_charge_uuid;
    const { support, manip1Type } = this.form.getRawValue();
    if (!temporaryLoadData || !support || !chargeUuid) return;

    const params = temporaryLoadData.supportManipParams ?? [];
    const others = params.filter((m) => m.supportUuid !== support);
    if (manip1Type === null) {
      temporaryLoadData.supportManipParams = others;
      return;
    }

    const uuid =
      params.find((m) => m.supportUuid === support)?.uuid ??
      section.cable_support_manipulations?.find((m) => m.supportUuid === support && m.chargeUuid === chargeUuid)
        ?.uuid ??
      uuidv4();
    temporaryLoadData.supportManipParams = [...others, { ...this.createSupportManipFromForm(chargeUuid), uuid }];
  }
}
