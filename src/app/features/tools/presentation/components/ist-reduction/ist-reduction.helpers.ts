/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FormGroup } from '@angular/forms';
import { orderBy, uniqBy } from 'lodash';
import { CalculateReducedIstInput } from '@services/worker_python/tasks/types';
import { CatalogCable } from '@shared/domain';
import { createNumberControl } from '@shared/helpers/numberValidators';
import {
  AMBIENT_TEMPERATURE_LIMITS,
  DEFAULT_AMBIENT_TEMPERATURE,
  DEFAULT_SOLAR_FLUX,
  SOLAR_FLUX_LIMITS
} from './ist-reduction.constantes';
import {
  IstListOption,
  IstReductionFormValue,
  IstSeason,
  IstSeasonForm,
  IstSeasonFormValue
} from './ist-reduction.interfaces';

/** Sub-form of the outdoor temperature and the solar flux of a season, prefilled with its default values. */
export function createSeasonForm(season: IstSeason): IstSeasonForm {
  const temperature = AMBIENT_TEMPERATURE_LIMITS[season];
  return new FormGroup({
    ambientTemperature: createNumberControl(
      temperature.min,
      temperature.max,
      temperature.decimals,
      DEFAULT_AMBIENT_TEMPERATURE[season]
    ),
    solarFlux: createNumberControl(
      SOLAR_FLUX_LIMITS.min,
      SOLAR_FLUX_LIMITS.max,
      SOLAR_FLUX_LIMITS.decimals,
      DEFAULT_SOLAR_FLUX[season]
    )
  });
}

/** Task conditions of a season, or null while one of its fields is still empty. */
function toSeasonConditions(season: IstSeasonFormValue): CalculateReducedIstInput['winter'] | null {
  const { ambientTemperature, solarFlux } = season;
  return ambientTemperature === null || solarFlux === null ? null : { ambientTemperature, solarFlux };
}

/**
 * Task inputs of the form value and of the catalog cable selected by its name, or null while a mandatory field is
 * still empty. The link and the LIT are optional and informative only: they are not part of the task inputs.
 */
export function toIstInputs(value: IstReductionFormValue, cable: CatalogCable): CalculateReducedIstInput | null {
  const { measuredCurrent, measuredTemperatureDelta, thermalLimit, windSpeed } = value;
  const winter = toSeasonConditions(value.winter);
  const intermediate = toSeasonConditions(value.intermediate);
  const summer = toSeasonConditions(value.summer);
  if (
    measuredCurrent === null ||
    measuredTemperatureDelta === null ||
    thermalLimit === null ||
    windSpeed === null ||
    !winter ||
    !intermediate ||
    !summer
  ) {
    return null;
  }
  return { cable, measuredCurrent, measuredTemperatureDelta, thermalLimit, windSpeed, winter, intermediate, summer };
}

/** Options built from the `key` text of the items: empty values ignored, duplicates removed, sorted by text. */
export function toUniqueSortedOptions<K extends string>(items: readonly Record<K, string>[], key: K): IstListOption[] {
  const options = items
    .map((item) => item[key])
    .filter((text) => !!text?.trim())
    .map((text) => ({ label: text, value: text }));
  return orderBy(uniqBy(options, 'value'), 'value');
}
