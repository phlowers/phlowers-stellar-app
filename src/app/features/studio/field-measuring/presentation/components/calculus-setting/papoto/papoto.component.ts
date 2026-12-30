import { ChangeDetectionStrategy, Component, input, model, signal, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TooltipModule } from 'primeng/tooltip';
import { ParameterHelpDialogComponent } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help-dialog.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { CommonModule } from '@angular/common';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { formatSupportNumber } from '@shared/helpers/formatSupportNumber';
import { truncateNumberToOneDecimal } from '@shared/helpers/truncateDecimals';
import { buildPapotoTaskInputs, isPapotoDataValid } from '@features/studio/field-measuring/presentation/helpers';
import { getCalculationContextKey } from '@features/studio/field-measuring/presentation/components/calculus-setting/tangent-aiming-common/tangent-aiming-common.helpers';
import { TranslocoModule } from '@jsverse/transloco';
import { LocalizedNumberPipe } from '@shared/pipes/localized-number.pipe';
import { StationImportButtonComponent } from '@features/studio/field-measuring/presentation/components/station-import-button/station-import-button.component';

@Component({
  selector: 'app-papoto',
  imports: [
    FormsModule,
    SelectModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    IconComponent,
    ButtonComponent,
    ParameterHelpDialogComponent,
    CommonModule,
    TooltipModule,
    TranslocoModule,
    LocalizedNumberPipe,
    StationImportButtonComponent
  ],
  templateUrl: './papoto.component.html',
  styleUrl: './papoto.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Component for PAPOTO parameter calculation from field measurement angles and distances. */
export class PapotoComponent {
  /** Available support options for the left support selector. */
  leftSupportOption = input.required<{ label: string; value: string }[]>();
  /** Field measure data model bound two-way. */
  measureData = model.required<FieldMeasure>();

  private readonly plotService = inject(PlotService);
  private readonly spanService = inject(PlotSpanService);
  private readonly workerPythonService = inject(WorkerPythonService);

  // Compute the dynamic left support options based on selectedSpan
  retrievedLeftSupportOptions = computed(() => {
    const span = this.measureData().span;
    if (span?.length !== 2) {
      return [];
    }

    const [leftIndex, rightIndex] = span;
    const supports = this.spanService.section()?.supports ?? [];
    const leftNum = supports[leftIndex]?.number;
    const rightNum = supports[rightIndex]?.number;
    const leftLabel = leftNum ? formatSupportNumber(leftNum) : String(leftIndex + 1);
    const rightLabel = rightNum ? formatSupportNumber(rightNum) : String(rightIndex + 1);
    return [
      { label: leftLabel, value: leftLabel },
      { label: rightLabel, value: rightLabel }
    ];
  });

  // Helper function to get calculated value from litData
  private getCalculatedValue(field: 'horizontal_distance' | 'elevation'): number | null {
    const span = this.measureData().span;
    const litData = this.plotService.litData();

    if (span?.length !== 2 || !litData?.output_parameters[field]) {
      return null;
    }

    const [leftIndex] = span;
    const value = litData.output_parameters[field][leftIndex];

    return value ?? null;
  }

  // Computed property for calculated horizontal distance between cable attachments
  calculatedHorizontalDistance = computed(() => this.getCalculatedValue('horizontal_distance'));

  // Computed property for calculated elevation difference
  calculatedElevation = computed(() => this.getCalculatedValue('elevation'));

  papotoHelpDialog = signal<boolean>(false);

  papotoError = signal<boolean>(false);
  readonly isCalculating = signal(false);

  isFormValid = computed(() => isPapotoDataValid(this.measureData()));

  updateField<K extends keyof FieldMeasure>(field: K, value: FieldMeasure[K]) {
    this.measureData.update((d) => ({ ...d, [field]: value }));
  }

  truncate1Decimal(value: number | undefined | null): number | null {
    if (value == null) return null;
    return truncateNumberToOneDecimal(value);
  }

  openHelp() {
    this.papotoHelpDialog.set(true);
  }

  /** Calculates PAPOTO. A result only belongs to the measure, span, left support and inputs it was computed from. */
  async calculatePapoto() {
    const data = this.measureData();
    const contextKey = this.getContextKey(data);
    this.papotoError.set(false);
    this.measureData.update((d) => ({
      ...d,
      outputs: { ...d.outputs, papoto: null }
    }));
    this.isCalculating.set(true);
    try {
      const { result, error } = await this.workerPythonService.runTask(
        Task.calculatePapoto,
        buildPapotoTaskInputs(data)
      );
      // An import or an edit made meanwhile replaced the inputs: this outcome is stale
      if (this.getContextKey(this.measureData()) !== contextKey) return;
      if (error) {
        this.papotoError.set(true);
      }
      this.measureData.update((d) => ({
        ...d,
        outputs: { ...d.outputs, papoto: result }
      }));
    } finally {
      this.isCalculating.set(false);
    }
  }

  /** Identity of a calculation request: measure, span, left support and PAPOTO inputs. */
  private getContextKey(data: FieldMeasure): string {
    return getCalculationContextKey(data, JSON.stringify([data.leftSupport, buildPapotoTaskInputs(data)]));
  }
}
