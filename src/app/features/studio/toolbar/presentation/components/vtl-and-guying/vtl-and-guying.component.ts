import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  viewChild,
  computed,
  effect,
  inject,
  signal,
  DestroyRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { ToolbarDialogService } from '../../services/toolbar-dialog.service';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { CardComponent } from '@shared/components/atoms/card/card.component';
import { Task, TaskInputs } from '@services/worker_python/tasks/types';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { VtlAndGuying } from '@shared/domain';
import { SectionService } from '@services/section/section.service';
import { MessageService } from 'primeng/api';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LoggerService } from '@core/services/logger/logger.service';
import { TranslocoService, TranslocoModule } from '@jsverse/transloco';
import { VtlGuyingReportService } from '../../services/vtl-guying-report/vtl-guying-report.service';
import { VtlGuyingReportData } from '../../services/vtl-guying-report/vtl-guying-report.interfaces';
import { maxDecimalsValidator } from '@shared/helpers/numberValidators';
import { NotificationService } from '@services/notification/notification.service';
import { FileExportService } from '@core/services/file-export/file-export.service';
import { CSV_EXPORT_MIME_TYPE } from '@shared/helpers/csv-export.constantes';
import { VTL_GUYING_EXPORT_PICKER_TYPES } from '../../services/vtl-guying-export/vtl-guying-export.constantes';
import {
  buildVtlAndGuyingCsv,
  buildVtlAndGuyingFilename,
  buildVtlWithoutGuyingCsv,
  buildVtlWithoutGuyingFilename,
  getSpanExportLabel,
  getSupportExportLabel
} from '../../services/vtl-guying-export/vtl-guying-export.helpers';
import { VtlGuyingExportData } from '../../services/vtl-guying-export/vtl-guying-export.interfaces';

/** Option for selecting a reference support direction. */
interface SupportOption {
  /** Support number label. */
  label: string;
  /** Left or right side of the span. */
  value: 'LEFT' | 'RIGHT';
}

@Component({
  selector: 'app-vtl-and-guying-tool',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    SelectModule,
    InputNumberModule,
    CheckboxModule,
    TextareaModule,
    ProgressSpinnerModule,
    ButtonComponent,
    IconComponent,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    CardComponent,
    TranslocoModule
  ],
  templateUrl: './vtl-and-guying.component.html',
  styleUrls: ['./vtl-and-guying.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Dialog component for computing VTL (Vertical/Transverse/Longitudinal) forces and guying parameters. */
export class VhlAndGuyingComponent {
  readonly headerTemplate = viewChild<TemplateRef<unknown>>('header');
  readonly footerTemplate = viewChild<TemplateRef<unknown>>('footer');

  private readonly toolbarDialogService = inject(ToolbarDialogService);
  private readonly sectionService = inject(SectionService);
  private readonly messageService = inject(MessageService);
  public readonly plotService = inject(PlotService);
  readonly spanService = inject(PlotSpanService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly fb = inject(FormBuilder);
  private readonly logger = inject(LoggerService);
  private readonly vtlGuyingReportService = inject(VtlGuyingReportService);
  private readonly translocoService = inject(TranslocoService);
  private readonly notificationService = inject(NotificationService);
  private readonly fileExportService = inject(FileExportService);

  form: FormGroup<{
    selectedSpan: FormControl<VtlAndGuying['inputs']['selectedSpan']>;
    selectedSupport: FormControl<VtlAndGuying['inputs']['selectedSupport']>;
    altitude: FormControl<VtlAndGuying['inputs']['altitude']>;
    horizontalDistance: FormControl<VtlAndGuying['inputs']['horizontalDistance']>;
    hasPulley: FormControl<VtlAndGuying['inputs']['hasPulley']>;
    comment: FormControl<VtlAndGuying['comment']>;
  }>;

  readonly supportType = signal<string | null>(null);
  readonly supportOptions = signal<SupportOption[]>([]);
  readonly vtlWithoutGuying = signal<{
    chargeV: number | undefined;
    chargeH: number | undefined;
    chargeL: number | undefined;
    resultant: number | undefined;
  } | null>(null);

  results = signal<{
    tensionInGuy: number | null;
    guyAngle: number | null;
    chargeVUnderConsole: number | null;
    chargeHUnderConsole: number | null;
    chargeLIfPulley: number | null;
  } | null>(null);

  readonly loading = computed(() => this.plotService.loading() || !this.plotService.litData());
  readonly isCalculating = signal(false);
  /** True while a CSV export is being saved, to prevent a second export from starting. */
  readonly isExporting = signal(false);
  /** True once a reference support is selected: it is the only requirement of the export without guying. */
  readonly hasReferenceSupport = computed(() => this.vtlWithoutGuying() !== null);

  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.form = this.fb.group({
      selectedSpan: this.fb.control<{ index: number; uuid: string } | null>(null),
      selectedSupport: this.fb.control<'LEFT' | 'RIGHT' | null>(
        {
          value: null,
          disabled: true
        },
        [Validators.required]
      ),
      altitude: this.fb.control<number | null>(null, [Validators.required, Validators.min(0), maxDecimalsValidator(2)]),
      horizontalDistance: this.fb.control<number | null>(null, [
        Validators.required,
        Validators.min(0),
        maxDecimalsValidator(2)
      ]),
      hasPulley: this.fb.control<boolean>(false, { nonNullable: true }),
      comment: this.fb.control<string>('', { nonNullable: true })
    });

    // Update computed values when form values change
    this.form.controls.selectedSpan.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.form.controls.selectedSupport.setValue(null, { emitEvent: false });
      const selectedSpan = this.form.controls.selectedSpan.value;

      // Enable/disable selectedSupport based on selectedSpan value
      if (selectedSpan === null) {
        this.form.controls.selectedSupport.disable({ emitEvent: false });
      } else {
        this.form.controls.selectedSupport.enable({ emitEvent: false });
      }

      this.supportOptions.set(this.spanService.getSupportOptions(selectedSpan?.uuid ?? null));
      this.supportType.set(null);
      this.vtlWithoutGuying.set(null);
      this.results.set(null);
    });

    this.form.controls.selectedSupport.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.updateSupportType();
      this.updateVtlWithoutGuying();
      this.results.set(null);
    });

    // Also update when plotService data changes
    effect(() => {
      this.plotService.litData();
      this.updateVtlWithoutGuying();
    });

    this.form.controls.altitude.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.results.set(null);
    });

    this.form.controls.horizontalDistance.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.results.set(null);
    });

    this.form.controls.hasPulley.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.results.set(null);
    });

    // Initialize computed values
    this.updateSupportOptions();

    effect(() => {
      const header = this.headerTemplate();
      const footer = this.footerTemplate();
      if (header && footer) {
        this.toolbarDialogService.setTemplates({ header, footer });
        this.setFormValuesFromSection();
      }
    });
  }

  private updateSupportOptions(): void {
    const selectedSpan = this.form.controls.selectedSpan.value;
    this.supportOptions.set(this.spanService.getSupportOptions(selectedSpan?.uuid ?? null));
  }

  private updateSupportType(): void {
    const support = this.form.controls.selectedSupport.value;
    const span = this.form.controls.selectedSpan.value;
    const spanIndex = span?.index ?? 0;
    const supportIndex = support === 'LEFT' ? spanIndex : spanIndex + 1;
    if (support === null) {
      this.supportType.set(null);
      return;
    }
    const supportType =
      this.spanService.section()?.supports[supportIndex].chainV === true
        ? this.translocoService.translate('studio.vtl-and-guying.suspension-label')
        : this.translocoService.translate('studio.vtl-and-guying.anchor-label');
    this.supportType.set(supportType);
  }

  private updateVtlWithoutGuying(): void {
    const support = this.form.controls.selectedSupport.value;
    const span = this.form.controls.selectedSpan.value;
    const spanIndex = span?.index ?? 0;
    const supportIndex = support === 'LEFT' ? spanIndex : spanIndex + 1;
    if (support === null) {
      this.vtlWithoutGuying.set(null);
      return;
    }
    const vtlUnderChain = this.plotService.litData()?.output_parameters.vtl_under_chain;
    const rUnderChain = this.plotService.litData()?.output_parameters.r_under_chain;
    this.vtlWithoutGuying.set({
      chargeV: vtlUnderChain?.[0][supportIndex],
      chargeH: vtlUnderChain?.[1][supportIndex],
      chargeL: vtlUnderChain?.[2][supportIndex],
      resultant: rUnderChain?.[supportIndex]
    });
  }

  setFormValuesFromSection(): void {
    const section = this.spanService.section();
    if (!section) {
      return;
    }
    const inputs = section.vtl_and_guying?.inputs;
    const outputs = section.vtl_and_guying?.outputs;
    if (!inputs) {
      return;
    }
    const controls = this.form.controls;
    controls.selectedSpan.setValue(inputs.selectedSpan ?? null);
    controls.selectedSupport.setValue(inputs.selectedSupport ?? null);
    controls.altitude.setValue(inputs.altitude ?? null);
    controls.horizontalDistance.setValue(inputs.horizontalDistance ?? null);
    controls.hasPulley.setValue(inputs.hasPulley ?? false);
    controls.comment.setValue(section.vtl_and_guying?.comment ?? '');
    this.results.set(outputs ?? null);
  }

  onVisibleChange(visible: boolean) {
    if (!visible) {
      this.toolbarDialogService.closeTool();
    }
  }

  onCalculate = async (): Promise<void> => {
    if (!this.isFormValid()) {
      return;
    }
    const inputs = this.buildGuyingInputs();
    const contextKey = this.getCalculationContextKey(inputs);
    this.isCalculating.set(true);
    try {
      const { result, error } = await this.workerPythonService.runTask(Task.calculateGuying, inputs);
      if (error) {
        this.logger.error(error);
        return;
      }
      // The form edits clear the results: a response computed for other inputs or another section must not restore them
      if (this.getCalculationContextKey(this.buildGuyingInputs()) !== contextKey) {
        return;
      }
      this.results.set(result);
    } finally {
      this.isCalculating.set(false);
    }
  };

  private buildGuyingInputs(): TaskInputs[Task.calculateGuying] {
    const formValue = this.form.value;
    return {
      altitude: formValue.altitude!,
      horizontalDistance: formValue.horizontalDistance!,
      hasPulley: formValue.hasPulley ?? false,
      selectedSpanIndex: formValue.selectedSpan?.index || 0,
      selectedSupport: formValue.selectedSupport || null
    };
  }

  /** Identity of a calculation request: a result only belongs to the section and inputs it was computed from. */
  private getCalculationContextKey(inputs: TaskInputs[Task.calculateGuying]): string {
    return JSON.stringify([this.spanService.section()?.uuid, inputs]);
  }

  /**
   * Exports the state without guying as a CSV file. The dialog stays open.
   * Notifies an error when a value is missing, or when the file cannot be saved.
   */
  async onExportVhl(): Promise<void> {
    const data = this.buildExportData();
    await this.exportCsv(buildVtlWithoutGuyingCsv(data), buildVtlWithoutGuyingFilename);
  }

  /**
   * Exports both states (without then with guying) as a CSV file. The dialog stays open.
   * Notifies an error when a value or a result is missing, or when the file cannot be saved.
   */
  async onExport(): Promise<void> {
    const data = this.buildExportData();
    await this.exportCsv(buildVtlAndGuyingCsv(data), buildVtlAndGuyingFilename);
  }

  // Display label of the selected span, e.g. "12 - 13"
  private selectedSpanLabel(): string | undefined {
    const selectedSpan = this.form.value.selectedSpan;
    return this.spanService.getSpanOptionsWithIndex().find((opt) => opt.value?.uuid === selectedSpan?.uuid)?.label;
  }

  private referenceSupportLabel(): string | undefined {
    return this.supportOptions().find((o) => o.value === this.form.value.selectedSupport)?.label;
  }

  // Current form state, as read by the CSV exports; the attachment comes from the section data of the reference support.
  // The span and support identifiers use the full support numbers, not the truncated display labels.
  private buildExportData(): VtlGuyingExportData {
    const formValue = this.form.value;
    const results = this.results();
    const vtl = this.vtlWithoutGuying();
    const supports = this.spanService.section()?.supports ?? [];
    const spanIndex = formValue.selectedSpan?.index ?? 0;
    const supportIndex = formValue.selectedSupport === 'LEFT' ? spanIndex : spanIndex + 1;
    const support = formValue.selectedSupport ? supports[supportIndex] : undefined;
    return {
      guyingSpan: formValue.selectedSpan ? getSpanExportLabel(supports, spanIndex) : '',
      referenceSupport: formValue.selectedSupport ? getSupportExportLabel(support, supportIndex) : '',
      supportType: this.supportType() ?? '',
      attachmentSet: support?.attachmentSet ?? null,
      attachmentPosition: support?.attachmentPosition ?? null,
      altitude: formValue.altitude ?? null,
      horizontalDistance: formValue.horizontalDistance ?? null,
      hasPulley: formValue.hasPulley ?? false,
      vtlChargeV: vtl?.chargeV ?? null,
      vtlChargeH: vtl?.chargeH ?? null,
      vtlChargeL: vtl?.chargeL ?? null,
      vtlResultant: vtl?.resultant ?? null,
      tensionInGuy: results?.tensionInGuy ?? null,
      chargeVUnderConsole: results?.chargeVUnderConsole ?? null,
      chargeHUnderConsole: results?.chargeHUnderConsole ?? null,
      chargeLIfPulley: results?.chargeLIfPulley ?? null,
      comment: formValue.comment ?? ''
    };
  }

  // Saves the CSV through the "Save as" picker. A null content (invalid data) is notified and nothing is written
  private async exportCsv(
    csv: string | null,
    buildFilename: (studyName: string, sectionName: string) => string
  ): Promise<void> {
    if (csv === null) {
      this.logger.warn('VHL & Guying export aborted: data is missing or invalid');
      this.notificationService.error(this.translocoService.translate('studio.vtl-and-guying.export-invalid-data'));
      return;
    }
    this.isExporting.set(true);
    try {
      await this.fileExportService.save(
        csv,
        buildFilename(this.plotService.study()?.title ?? '-', this.spanService.section()?.name ?? '-'),
        { mimeType: CSV_EXPORT_MIME_TYPE, pickerTypes: VTL_GUYING_EXPORT_PICKER_TYPES }
      );
    } catch (error) {
      this.logger.error('VHL & Guying export failed', error);
      this.notificationService.error(this.translocoService.translate('common.export-failed'));
    } finally {
      this.isExporting.set(false);
    }
  }

  async onReport(): Promise<void> {
    const study = this.plotService.study();
    const section = this.spanService.section();
    const formValue = this.form.value;
    const results = this.results();

    if (!study || !section || !results) {
      return;
    }

    const selectedCharge = section.charges.find((c) => c.uuid === section.selected_charge_uuid);
    const initialCondition = section.initial_conditions.find(
      (ic) => ic.uuid === section.selected_initial_condition_uuid
    );
    const diagramImageBase64 = await this.vtlGuyingReportService.getDiagramImageBase64();

    const today = new Date();
    const dateStr = today.toLocaleDateString('fr-FR');

    const data: VtlGuyingReportData = {
      author: study.author_email ?? '-',
      date: dateStr,
      studyTitle: study.title ?? '-',
      studyDescription: study.description ?? '',
      sectionName: section.name ?? '-',
      sectionComment: section.comment ?? '',
      initialConditionName: initialCondition?.name ?? '-',
      chargeName: selectedCharge?.name ?? '-',
      chargeDescription: selectedCharge?.description ?? '',
      guyingSpan: this.selectedSpanLabel() ?? '-',
      referenceSupport: this.referenceSupportLabel() ?? '-',
      supportType: this.supportType() ?? '-',
      altitude: formValue.altitude ?? null,
      horizontalDistance: formValue.horizontalDistance ?? null,
      hasPulley: formValue.hasPulley ?? false,
      vtlChargeV: this.vtlWithoutGuying()?.chargeV ?? null,
      vtlChargeH: this.vtlWithoutGuying()?.chargeH ?? null,
      vtlChargeL: this.vtlWithoutGuying()?.chargeL ?? null,
      vtlResultant: this.vtlWithoutGuying()?.resultant ?? null,
      tensionInGuy: results.tensionInGuy,
      guyAngle: results.guyAngle,
      chargeVUnderConsole: results.chargeVUnderConsole,
      chargeHUnderConsole: results.chargeHUnderConsole,
      chargeLIfPulley: results.chargeLIfPulley,
      comment: formValue.comment ?? '',
      diagramImageBase64
    };

    await this.vtlGuyingReportService.generateReport(data);
  }

  onSave(): void {
    const formValue = this.form.value;
    const study = this.plotService.study();
    const section = this.spanService.section();
    if (!study || !section) {
      return;
    }
    const vtlAndGuying: VtlAndGuying = {
      inputs: {
        selectedSpan: formValue.selectedSpan ?? null,
        selectedSupport: formValue.selectedSupport ?? null,
        altitude: formValue.altitude ?? null,
        horizontalDistance: formValue.horizontalDistance ?? null,
        hasPulley: formValue.hasPulley ?? false
      },
      outputs: this.results()
        ? {
            tensionInGuy: this.results()?.tensionInGuy ?? null,
            guyAngle: this.results()?.guyAngle ?? null,
            chargeVUnderConsole: this.results()?.chargeVUnderConsole ?? null,
            chargeHUnderConsole: this.results()?.chargeHUnderConsole ?? null,
            chargeLIfPulley: this.results()?.chargeLIfPulley ?? null
          }
        : null,
      comment: formValue.comment ?? ''
    };
    section.vtl_and_guying = vtlAndGuying;
    this.sectionService.createOrUpdateSection(study, section).catch((error: unknown) => {
      this.logger.error('Failed to save VTL and guying', error);
      this.notificationService.error(this.translocoService.translate('shared.global-error-handler.unexpected-error'));
    });
    this.messageService.add({
      severity: 'success',
      summary: this.translocoService.translate('common.success'),
      detail: this.translocoService.translate('studio.vtl-and-guying.saved-detail'),
      life: 3000
    });
    this.toolbarDialogService.closeTool();
  }

  isFormValid(): boolean {
    const formValue = this.form.value;
    return (
      formValue.altitude !== null &&
      formValue.horizontalDistance !== null &&
      formValue.selectedSupport !== null &&
      this.form.controls.altitude.valid &&
      this.form.controls.horizontalDistance.valid
    );
  }

  resetForm(): void {
    this.form.reset({
      selectedSpan: null,
      selectedSupport: null,
      altitude: null,
      horizontalDistance: null,
      hasPulley: false,
      comment: ''
    });
    this.supportOptions.set([]);
    this.supportType.set(null);
    this.vtlWithoutGuying.set(null);
    this.results.set(null);
  }
}
