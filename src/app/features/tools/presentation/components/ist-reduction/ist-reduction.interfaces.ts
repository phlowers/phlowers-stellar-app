/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FormControl, FormGroup } from '@angular/forms';
import { CalculateReducedIstOutput } from '@services/worker_python/tasks/types';

/** Season of the reduced IST calculation, also the key of its conditions and of its result. */
export type IstSeason = keyof CalculateReducedIstOutput;

/** Season displayed in the form and the results, with the translation key of its name. */
export interface IstSeasonItem {
  id: IstSeason;
  labelKey: string;
}

/** Option of a catalog selector (cable, link, LIT): the displayed text is the stored value. */
export interface IstListOption {
  label: string;
  value: string;
}

/** Raw conditions of one season: empty fields are `null`. */
export interface IstSeasonFormValue {
  ambientTemperature: number | null;
  solarFlux: number | null;
}

/** Raw value of the reduced IST form: empty fields are `null`, the comment is not part of it. */
export interface IstReductionFormValue {
  /** Name of the selected catalog cable. */
  cableName: string | null;
  /** Optional, informative only: not sent to the task. */
  linkAdr: string | null;
  /** Optional, informative only: not sent to the task. */
  litAdr: string | null;
  measuredCurrent: number | null;
  measuredTemperatureDelta: number | null;
  thermalLimit: number | null;
  windSpeed: number | null;
  winter: IstSeasonFormValue;
  intermediate: IstSeasonFormValue;
  summer: IstSeasonFormValue;
}

/** Results shown after a successful calculation (raw values, rounded by the display). */
export type IstReductionResult = CalculateReducedIstOutput;

/** Typed sub-form of the conditions of one season. */
export type IstSeasonForm = FormGroup<{
  ambientTemperature: FormControl<number | null>;
  solarFlux: FormControl<number | null>;
}>;

/** Typed form of the reduced IST (the comment of the results is a separate control). */
export type IstReductionForm = FormGroup<{
  cableName: FormControl<string | null>;
  linkAdr: FormControl<string | null>;
  litAdr: FormControl<string | null>;
  measuredCurrent: FormControl<number | null>;
  measuredTemperatureDelta: FormControl<number | null>;
  thermalLimit: FormControl<number | null>;
  windSpeed: FormControl<number | null>;
  winter: IstSeasonForm;
  intermediate: IstSeasonForm;
  summer: IstSeasonForm;
}>;
