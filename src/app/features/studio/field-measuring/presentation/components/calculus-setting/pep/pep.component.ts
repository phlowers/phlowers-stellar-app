import { ChangeDetectionStrategy, Component, computed, inject, model, signal } from '@angular/core';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { MessageModule } from 'primeng/message';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { TooltipModule } from 'primeng/tooltip';
import { LocalizedNumberPipe } from '@shared/pipes/localized-number.pipe';
import { StationImportButtonComponent } from '@features/studio/field-measuring/presentation/components/station-import-button/station-import-button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { ParameterHelpDialogComponent } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help-dialog.component';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { formatPythonError } from '@services/worker_python/tasks/python-error-messages';
import { clearAutoParameter15C } from '@features/studio/field-measuring/presentation/helpers';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import {
  getCalculatedSpanLength,
  getCalculationContextKey
} from '@features/studio/field-measuring/presentation/components/calculus-setting/tangent-aiming-common/tangent-aiming-common.helpers';
import {
  PEP_FIELD_RULES,
  PEP_SIGHTS
} from '@features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.constantes';
import { PepNumericField } from '@features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.interfaces';
import {
  buildPepSupportOptions,
  buildPepTaskInputs,
  getPepFieldError,
  getPepSelectedSpan,
  isPepDataValid
} from '@features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.helpers';

/**
 * Form of the PEP (Points d'Egalisation des Paramètres) calculation, which runs `Task.calculatePep`.
 * Engine errors are shown as a toast.
 */
@Component({
  selector: 'app-pep',
  imports: [
    FormsModule,
    DecimalPipe,
    LocalizedNumberPipe,
    SelectModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    MessageModule,
    IconComponent,
    ButtonComponent,
    ParameterHelpDialogComponent,
    TooltipModule,
    TranslocoModule,
    StationImportButtonComponent
  ],
  templateUrl: './pep.component.html',
  styleUrl: './pep.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PepComponent {
  /** Field measure data model bound two-way. */
  measureData = model.required<FieldMeasure>();

  private readonly spanService = inject(PlotSpanService);
  private readonly plotService = inject(PlotService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly logger = inject(LoggerService);
  private readonly notificationService = inject(NotificationService);
  private readonly translocoService = inject(TranslocoService);

  readonly sights = PEP_SIGHTS;

  /** Visibility of the PEP help dialog. */
  readonly isHelpOpen = signal(false);

  private readonly supports = computed(() => this.spanService.section()?.supports ?? []);

  readonly leftSupportOptions = computed(() => buildPepSupportOptions(this.supports()));

  readonly isCalculating = signal(false);

  readonly isFormValid = computed(() => isPepDataValid(this.measureData()));

  /** Validation error of each numeric input. */
  readonly fieldErrors = computed(() => {
    const data = this.measureData();
    return Object.fromEntries(
      (Object.keys(PEP_FIELD_RULES) as PepNumericField[]).map((field) => [field, getPepFieldError(field, data[field])])
    ) as Record<PepNumericField, ReturnType<typeof getPepFieldError>>;
  });

  /** Span starting at the selected left support, none for the last support of the section. */
  private readonly selectedSpan = computed(() =>
    getPepSelectedSpan(this.measureData().pepLeftSupport, this.supports().length)
  );

  readonly calculatedSpanLength = computed(() =>
    getCalculatedSpanLength(this.selectedSpan(), this.plotService.litData()?.output_parameters.span_length)
  );

  /** Difference between the altitudes of the two supports of the span (same engine output as PAPOTO). */
  readonly calculatedElevation = computed(() =>
    getCalculatedSpanLength(this.selectedSpan(), this.plotService.litData()?.output_parameters.elevation)
  );

  /** Writes an input; the previous result, and the automatic 15°C one derived from it, no longer match the inputs. */
  updateField<K extends keyof FieldMeasure>(field: K, value: FieldMeasure[K]) {
    this.measureData.update((d) =>
      clearAutoParameter15C({ ...d, [field]: value, outputs: { ...d.outputs, pep: null } })
    );
  }

  /**
   * Runs the PEP calculation on the current inputs. The previous result is cleared first. An engine error, or a
   * rejected task, is logged and shown as a toast, and leaves the result empty. A result is dropped when the measure,
   * the left support or an input changed while the engine was computing.
   */
  async calculate() {
    if (!this.isFormValid() || this.isCalculating()) return;
    const contextKey = this.getContextKey(this.measureData());
    this.measureData.update((d) => ({ ...d, outputs: { ...d.outputs, pep: null } }));
    this.isCalculating.set(true);
    try {
      const { result, error, diagnostics } = await this.workerPythonService.runTask(
        Task.calculatePep,
        buildPepTaskInputs(this.measureData())
      );
      if (error || !result) {
        this.logger.error('Failed to calculate the PEP parameter', error);
        this.notifyFailure(diagnostics.find((d) => d.origin === 'exception')?.code ?? null);
        return;
      }
      if (this.getContextKey(this.measureData()) !== contextKey) return;
      this.measureData.update((d) => ({ ...d, outputs: { ...d.outputs, pep: result } }));
    } catch (error) {
      this.logger.error('Failed to calculate the PEP parameter', error);
      this.notifyFailure(null);
    } finally {
      this.isCalculating.set(false);
    }
  }

  /** Identity of a calculation request: a result only belongs to the measure, left support and inputs it was computed from. */
  private getContextKey(data: FieldMeasure): string {
    return getCalculationContextKey(data, JSON.stringify([data.pepLeftSupport, buildPepTaskInputs(data)]));
  }

  /** Toast of the engine error matching the code, or the generic error message. */
  private notifyFailure(code: Parameters<typeof formatPythonError>[0]): void {
    this.notificationService.error(
      formatPythonError(code, this.translocoService) ?? this.translocoService.translate('common.error-occurred-label')
    );
  }
}
