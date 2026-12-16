/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TextareaModule } from 'primeng/textarea';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { createNumberControl } from '@shared/helpers/numberValidators';
import { toNumberInputErrorSignal } from '@shared/helpers/formErrors.signals';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task, WindConstructionVoltage, WindForceCoefficient } from '@services/worker_python/tasks/types';
import { COMMENT_MAX_LENGTH } from '@features/tools/presentation/tools-shared.constantes';
import {
  CABLE_PRESSURE_FORMAT,
  CONSTRUCTION_VOLTAGE_OPTIONS,
  DEFAULT_CONSTRUCTION_VOLTAGE,
  DEFAULT_FORCE_COEFFICIENT,
  ENGINEERING_SPEED_FORMAT,
  FORCE_COEFFICIENT_OPTIONS,
  GUST_SPEED_LIMITS,
  METEO_FRANCE_URL,
  ROUGHNESS_OPTIONS,
  SUPPORT_HEIGHT_LIMITS,
  WIND_INCIDENCE_LIMITS
} from './wind-pressure-conversion.constantes';
import {
  getWindDiagramSrc,
  toWindPressureInputs,
  translateWindPressureOptions
} from './wind-pressure-conversion.helpers';
import { WindPressureForm, WindPressureFormValue, WindPressureResult } from './wind-pressure-conversion.interfaces';

/**
 * "Wind speed / pressure conversion" tool (US.OUT.VEN): converts a gust measured in open country into the engineering
 * wind speed and the pressure on the cables. No study is needed: the conversion is a stateless engine task, mocked
 * until the Python implementation is delivered.
 */
@Component({
  selector: 'app-wind-pressure-conversion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    TranslocoModule,
    SelectModule,
    SelectButtonModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    MessageModule,
    TextareaModule,
    IconComponent,
    ButtonComponent
  ],
  templateUrl: './wind-pressure-conversion.component.html',
  styleUrl: './wind-pressure-conversion.component.scss'
})
export class WindPressureConversionComponent {
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly notificationService = inject(NotificationService);
  private readonly logger = inject(LoggerService);
  private readonly translocoService = inject(TranslocoService);

  readonly gustLimits = GUST_SPEED_LIMITS;
  readonly incidenceLimits = WIND_INCIDENCE_LIMITS;
  readonly heightLimits = SUPPORT_HEIGHT_LIMITS;
  // PrimeNG options inputs are mutable arrays
  readonly voltageOptions = [...CONSTRUCTION_VOLTAGE_OPTIONS];
  readonly forceCoefficientOptions = [...FORCE_COEFFICIENT_OPTIONS];
  readonly commentMaxLength = COMMENT_MAX_LENGTH;
  readonly engineeringSpeedFormat = ENGINEERING_SPEED_FORMAT;
  readonly cablePressureFormat = CABLE_PRESSURE_FORMAT;
  readonly meteoFranceUrl = METEO_FRANCE_URL;

  readonly form: WindPressureForm = new FormGroup({
    gustSpeed: createNumberControl(GUST_SPEED_LIMITS.min, GUST_SPEED_LIMITS.max, GUST_SPEED_LIMITS.decimals),
    windIncidence: createNumberControl(
      WIND_INCIDENCE_LIMITS.min,
      WIND_INCIDENCE_LIMITS.max,
      WIND_INCIDENCE_LIMITS.decimals
    ),
    terrainRoughness: new FormControl<WindPressureFormValue['terrainRoughness']>(null, Validators.required),
    supportHeight: createNumberControl(
      SUPPORT_HEIGHT_LIMITS.min,
      SUPPORT_HEIGHT_LIMITS.max,
      SUPPORT_HEIGHT_LIMITS.decimals
    ),
    constructionVoltage: new FormControl<WindConstructionVoltage>(DEFAULT_CONSTRUCTION_VOLTAGE, {
      nonNullable: true
    }),
    forceCoefficient: new FormControl<WindForceCoefficient>(DEFAULT_FORCE_COEFFICIENT, { nonNullable: true })
  });

  /** Comment of the results: kept out of the form, typing it does not hide the results. */
  readonly commentControl = new FormControl('', {
    nonNullable: true,
    validators: Validators.maxLength(COMMENT_MAX_LENGTH)
  });

  readonly isCalculating = signal(false);

  /** Raw answer of the task; null hides the results frame. */
  readonly results = signal<WindPressureResult | null>(null);

  private readonly formValid = toSignal(this.form.statusChanges.pipe(map(() => this.form.valid)), {
    initialValue: this.form.valid
  });
  private readonly formValue = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue()
  });
  private readonly activeLang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });

  // The tool opens outside a study, possibly before Pyodide is loaded: a task posted to the worker before it listens is
  // never answered (timeout)
  private readonly workerReady = toSignal(this.workerPythonService.ready$, { initialValue: false });

  /** The conversion needs the 6 fields and the Python worker: "Calculate" stays inactive until both are ready. */
  readonly canCalculate = computed(
    () =>
      this.workerReady() && this.formValid() && toWindPressureInputs(this.formValue()) !== null && !this.isCalculating()
  );

  readonly gustError = toNumberInputErrorSignal(this.form.controls.gustSpeed);
  readonly incidenceError = toNumberInputErrorSignal(this.form.controls.windIncidence);
  readonly heightError = toNumberInputErrorSignal(this.form.controls.supportHeight);

  readonly diagramSrc = computed(() => getWindDiagramSrc(this.activeLang()));

  /** Roughness options with translated labels, recomputed on language change (type-to-select, accessible names). */
  readonly roughnessOptions = computed(() => {
    this.activeLang();
    return translateWindPressureOptions(ROUGHNESS_OPTIONS, (key) => this.translocoService.translate(key));
  });
  readonly commentLength = toSignal(this.commentControl.valueChanges.pipe(map((comment) => comment.length)), {
    initialValue: 0
  });

  constructor() {
    // results only match the inputs they were calculated from
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.results.set(null));
  }

  async calculate(): Promise<void> {
    this.form.markAllAsTouched();
    const inputs = this.canCalculate() ? toWindPressureInputs(this.formValue()) : null;
    if (!inputs) return;

    this.isCalculating.set(true);
    this.setFormLocked(true);
    try {
      const { result, error } = await this.workerPythonService.runTask(Task.convertWindSpeedToPressure, inputs);
      if (error || !result) {
        this.handleFailure(error);
        return;
      }
      this.results.set(result);
    } catch (error) {
      this.handleFailure(error);
    } finally {
      this.setFormLocked(false);
      this.isCalculating.set(false);
    }
  }

  private handleFailure(error: unknown): void {
    this.logger.error('Failed to convert the wind speed into pressure', error);
    this.results.set(null);
    this.notificationService.error(this.translocoService.translate('tools.wind-pressure.calculation-failed'));
  }

  // without event: the form value and validity are unchanged, the results must stay while the form is locked
  private setFormLocked(locked: boolean): void {
    for (const control of Object.values(this.form.controls)) {
      if (locked) {
        control.disable({ emitEvent: false });
      } else {
        control.enable({ emitEvent: false });
      }
    }
  }
}
