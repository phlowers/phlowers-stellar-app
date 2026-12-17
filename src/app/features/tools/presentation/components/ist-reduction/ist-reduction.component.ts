/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ChangeDetectionStrategy, Component, Signal, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, from, map, of } from 'rxjs';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { createNumberControl } from '@shared/helpers/numberValidators';
import { toNumberInputErrorSignal } from '@shared/helpers/formErrors.signals';
import { CablesService } from '@shared/catalog/services/cables.service';
import { LinesService } from '@shared/catalog/services/lines.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { COMMENT_MAX_LENGTH } from '@features/tools/presentation/tools-shared.constantes';
import {
  AMBIENT_TEMPERATURE_LIMITS,
  DEFAULT_AMBIENT_TEMPERATURE,
  DEFAULT_SOLAR_FLUX,
  DEFAULT_THERMAL_LIMIT,
  DEFAULT_WIND_SPEED,
  IST_RESULT_FORMAT,
  IST_SEASONS,
  MEASURED_INTENSITY_LIMITS,
  MEASURED_TEMPERATURE_DELTA_LIMITS,
  SOLAR_FLUX_LIMITS,
  THERMAL_LIMIT_LIMITS,
  WIND_SPEED_LIMITS
} from './ist-reduction.constantes';
import { createSeasonForm, toIstInputs, toIstReductionResult, toUniqueSortedOptions } from './ist-reduction.helpers';
import { IstReductionForm, IstReductionResult } from './ist-reduction.interfaces';

/**
 * "IST reduction" tool (US.OUT.IST): computes the reduced IST of a cable for the winter, intermediate season and
 * summer from the conditions observed during a visit. No study is needed: the cable, the link and the LIT come from the
 * catalog. The calculation is a stateless engine task (mocked until the Python implementation is delivered); its results
 * are shown rounded to the integer, with a comment of the user kept out of the form.
 */
@Component({
  selector: 'app-ist-reduction',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    TranslocoModule,
    SelectModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    MessageModule,
    TextareaModule,
    IconComponent,
    ButtonComponent
  ],
  templateUrl: './ist-reduction.component.html',
  styleUrl: './ist-reduction.component.scss'
})
export class IstReductionComponent {
  private readonly cablesService = inject(CablesService);
  private readonly linesService = inject(LinesService);
  private readonly logger = inject(LoggerService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly notificationService = inject(NotificationService);
  private readonly translocoService = inject(TranslocoService);

  readonly seasons = IST_SEASONS;
  readonly intensityLimits = MEASURED_INTENSITY_LIMITS;
  readonly temperatureDeltaLimits = MEASURED_TEMPERATURE_DELTA_LIMITS;
  readonly windSpeedLimits = WIND_SPEED_LIMITS;
  readonly ambientTemperatureLimits = AMBIENT_TEMPERATURE_LIMITS;
  readonly solarFluxLimits = SOLAR_FLUX_LIMITS;
  readonly defaultThermalLimit = DEFAULT_THERMAL_LIMIT;
  readonly defaultWindSpeed = DEFAULT_WIND_SPEED;
  readonly defaultAmbientTemperature = DEFAULT_AMBIENT_TEMPERATURE;
  readonly defaultSolarFlux = DEFAULT_SOLAR_FLUX;
  readonly commentMaxLength = COMMENT_MAX_LENGTH;
  readonly resultFormat = IST_RESULT_FORMAT;

  readonly form: IstReductionForm = new FormGroup({
    cableName: new FormControl<string | null>(null, Validators.required),
    linkAdr: new FormControl<string | null>(null),
    litAdr: new FormControl<string | null>(null),
    measuredIntensity: createNumberControl(
      MEASURED_INTENSITY_LIMITS.min,
      MEASURED_INTENSITY_LIMITS.max,
      MEASURED_INTENSITY_LIMITS.decimals
    ),
    measuredTemperatureDelta: createNumberControl(
      MEASURED_TEMPERATURE_DELTA_LIMITS.min,
      MEASURED_TEMPERATURE_DELTA_LIMITS.max,
      MEASURED_TEMPERATURE_DELTA_LIMITS.decimals
    ),
    thermalLimit: createNumberControl(
      THERMAL_LIMIT_LIMITS.min,
      THERMAL_LIMIT_LIMITS.max,
      THERMAL_LIMIT_LIMITS.decimals,
      DEFAULT_THERMAL_LIMIT
    ),
    windSpeed: createNumberControl(
      WIND_SPEED_LIMITS.min,
      WIND_SPEED_LIMITS.max,
      WIND_SPEED_LIMITS.decimals,
      DEFAULT_WIND_SPEED
    ),
    winter: createSeasonForm('winter'),
    intermediate: createSeasonForm('intermediate'),
    summer: createSeasonForm('summer')
  });

  /** Comment of the results: kept out of the form, typing it does not hide the results. */
  readonly commentControl = new FormControl('', {
    nonNullable: true,
    validators: Validators.maxLength(COMMENT_MAX_LENGTH)
  });
  readonly commentLength = toSignal(this.commentControl.valueChanges.pipe(map((comment) => comment.length)), {
    initialValue: 0
  });

  readonly isCalculating = signal(false);

  /** Raw answer of the task (A); null hides the results frame. */
  readonly results = signal<IstReductionResult | null>(null);

  private readonly cables = this.loadCatalog(this.cablesService.getCables(), 'cables');
  private readonly lines = this.loadCatalog(this.linesService.getLines(), 'lines');

  /** Catalog options, loaded once when the tool opens: unique and sorted, without any default selection. */
  readonly cableOptions = computed(() => toUniqueSortedOptions(this.cables(), 'name'));
  readonly linkOptions = computed(() => toUniqueSortedOptions(this.lines(), 'link_adr'));
  readonly litOptions = computed(() => toUniqueSortedOptions(this.lines(), 'lit_adr'));

  private readonly formValid = toSignal(this.form.statusChanges.pipe(map(() => this.form.valid)), {
    initialValue: this.form.valid
  });
  private readonly cableName = toSignal(this.form.controls.cableName.valueChanges, {
    initialValue: this.form.controls.cableName.value
  });

  // The tool opens outside a study, possibly before Pyodide is loaded: a task posted to the worker before it listens is
  // never answered (timeout)
  private readonly workerReady = toSignal(this.workerPythonService.ready$, { initialValue: false });

  /** "Calculate" needs a valid form, a cable of the catalog and the Python worker, and no calculation running. */
  readonly canCalculate = computed(
    () =>
      this.workerReady() &&
      this.formValid() &&
      this.cableOptions().some((option) => option.value === this.cableName()) &&
      !this.isCalculating()
  );

  readonly intensityError = toNumberInputErrorSignal(this.form.controls.measuredIntensity);
  readonly temperatureDeltaError = toNumberInputErrorSignal(this.form.controls.measuredTemperatureDelta);
  readonly thermalLimitError = toNumberInputErrorSignal(this.form.controls.thermalLimit);
  readonly windSpeedError = toNumberInputErrorSignal(this.form.controls.windSpeed);

  readonly temperatureErrors = {
    winter: toNumberInputErrorSignal(this.form.controls.winter.controls.ambientTemperature),
    intermediate: toNumberInputErrorSignal(this.form.controls.intermediate.controls.ambientTemperature),
    summer: toNumberInputErrorSignal(this.form.controls.summer.controls.ambientTemperature)
  };
  readonly solarFluxErrors = {
    winter: toNumberInputErrorSignal(this.form.controls.winter.controls.solarFlux),
    intermediate: toNumberInputErrorSignal(this.form.controls.intermediate.controls.solarFlux),
    summer: toNumberInputErrorSignal(this.form.controls.summer.controls.solarFlux)
  };

  constructor() {
    // results only match the inputs they were calculated from
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.results.set(null));
  }

  async calculate(): Promise<void> {
    this.form.markAllAsTouched();
    if (!this.canCalculate()) return;

    this.isCalculating.set(true);
    this.setFormLocked(true);
    try {
      const formValue = this.form.getRawValue();
      const cable = formValue.cableName ? await this.cablesService.getCable(formValue.cableName) : undefined;
      const inputs = cable ? toIstInputs(formValue, cable) : null;
      if (!inputs) {
        this.handleFailure(new Error(`Cable or inputs unavailable for "${formValue.cableName}"`));
        return;
      }
      const { result, error } = await this.workerPythonService.runTask(Task.calculateReducedIst, inputs);
      if (error || !result) {
        this.handleFailure(error);
        return;
      }
      this.results.set(toIstReductionResult(result));
    } catch (error) {
      this.handleFailure(error);
    } finally {
      this.setFormLocked(false);
      this.isCalculating.set(false);
    }
  }

  private handleFailure(error: unknown): void {
    this.logger.error('Failed to calculate the reduced IST', error);
    this.results.set(null);
    this.notificationService.error(this.translocoService.translate('tools.ist-reduction.calculation-failed'));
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

  private loadCatalog<T>(items: Promise<T[]>, catalog: string): Signal<T[]> {
    return toSignal(
      from(items).pipe(
        catchError((error: unknown) => {
          this.logger.error(`Failed to load the ${catalog} catalog of the IST reduction tool`, error);
          return of([] as T[]);
        })
      ),
      { initialValue: [] as T[] }
    );
  }
}
