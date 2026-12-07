/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ConvertWindSpeedToPressureInput } from '@services/worker_python/tasks/types';
import {
  WindPressureFormValue,
  WindPressureOption,
  WindPressureTranslatedOption
} from './wind-pressure-conversion.interfaces';
import { WIND_DIAGRAM_FALLBACK_LANG, WIND_DIAGRAM_SRC_BY_LANG } from './wind-pressure-conversion.constantes';

/** Path of the wind diagram for the active language, falling back to the English one when it has none. */
export function getWindDiagramSrc(lang: string): string {
  return WIND_DIAGRAM_SRC_BY_LANG[lang] ?? WIND_DIAGRAM_SRC_BY_LANG[WIND_DIAGRAM_FALLBACK_LANG];
}

/** Options with their `label` translated (mutable array: PrimeNG `options` input), to recompute on language change. */
export function translateWindPressureOptions<T extends string>(
  options: readonly WindPressureOption<T>[],
  translate: (key: string) => string
): WindPressureTranslatedOption<T>[] {
  return options.map((option) => ({ ...option, label: translate(option.labelKey) }));
}

/** Task inputs of the form value, or null while a field is still empty. */
export function toWindPressureInputs(value: WindPressureFormValue): ConvertWindSpeedToPressureInput | null {
  const { gustSpeed, windIncidence, terrainRoughness, supportHeight, constructionVoltage, forceCoefficient } = value;
  if (gustSpeed === null || windIncidence === null || terrainRoughness === null || supportHeight === null) {
    return null;
  }
  return { gustSpeed, windIncidence, terrainRoughness, supportHeight, constructionVoltage, forceCoefficient };
}
