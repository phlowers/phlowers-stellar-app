/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FormControl, FormGroup } from '@angular/forms';
import {
  ConvertWindSpeedToPressureOutput,
  WindConstructionVoltage,
  WindForceCoefficient,
  WindTerrainRoughness
} from '@services/worker_python/tasks/types';

/** Option of a selector of the wind conversion form: stable id sent to the task, translated label. */
export interface WindPressureOption<T extends string> {
  value: T;
  labelKey: string;
}

/** Option with its label already translated: PrimeNG uses it for type-to-select and the accessible name. */
export interface WindPressureTranslatedOption<T extends string> extends WindPressureOption<T> {
  label: string;
}

export type WindRoughnessOption = WindPressureOption<WindTerrainRoughness>;
export type WindConstructionVoltageOption = WindPressureOption<WindConstructionVoltage>;
export type WindForceCoefficientOption = WindPressureOption<WindForceCoefficient>;

/** Value range and precision of a numeric field of the wind conversion. */
export interface WindPressureNumberLimits {
  min: number;
  max: number;
  /** Maximum number of decimals. */
  decimals: number;
}

/** Raw value of the wind conversion form: empty fields are `null`, the comment is not part of it. */
export interface WindPressureFormValue {
  gustSpeed: number | null;
  windIncidence: number | null;
  terrainRoughness: WindTerrainRoughness | null;
  supportHeight: number | null;
  constructionVoltage: WindConstructionVoltage;
  forceCoefficient: WindForceCoefficient;
}

/** Results shown after a successful calculation (raw values, rounded by the display). */
export type WindPressureResult = ConvertWindSpeedToPressureOutput;

/** Typed form of the wind conversion (the comment of the results is a separate control). */
export type WindPressureForm = FormGroup<{
  [K in keyof WindPressureFormValue]: FormControl<WindPressureFormValue[K]>;
}>;
