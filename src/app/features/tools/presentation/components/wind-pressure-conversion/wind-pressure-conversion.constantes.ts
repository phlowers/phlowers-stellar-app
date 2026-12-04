/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { WindConstructionVoltage, WindForceCoefficient } from '@services/worker_python/tasks/types';
import {
  WindConstructionVoltageOption,
  WindForceCoefficientOption,
  WindPressureNumberLimits,
  WindRoughnessOption
} from './wind-pressure-conversion.interfaces';

/** Gust (km/h) measured by "Météo France" in open country: integer. */
export const GUST_SPEED_LIMITS: WindPressureNumberLimits = { min: 0, max: 300, decimals: 0 };

/** Wind incidence on the cable (°, 90 = perpendicular): integer. */
export const WIND_INCIDENCE_LIMITS: WindPressureNumberLimits = { min: 0, max: 90, decimals: 0 };

/** Total height (m) of the highest support of the studied area: at most 2 decimals. */
export const SUPPORT_HEIGHT_LIMITS: WindPressureNumberLimits = { min: 0, max: 200, decimals: 2 };

/** Engineering wind speed (m/s) displayed with 1 decimal; the task answer is never clamped. */
export const ENGINEERING_SPEED_DECIMALS = 1;

/** Cable pressure (Pa) displayed without decimal; the task answer is never clamped. */
export const CABLE_PRESSURE_DECIMALS = 0;

/** `DecimalPipe` formats showing exactly the displayed number of decimals. */
export const ENGINEERING_SPEED_FORMAT = `1.${ENGINEERING_SPEED_DECIMALS}-${ENGINEERING_SPEED_DECIMALS}`;
export const CABLE_PRESSURE_FORMAT = `1.${CABLE_PRESSURE_DECIMALS}-${CABLE_PRESSURE_DECIMALS}`;

/** Maximum length of the comment of the results. */
export const COMMENT_MAX_LENGTH = 1000;

/** Roughness categories, in display order; no default selection. */
export const ROUGHNESS_OPTIONS: readonly WindRoughnessOption[] = [
  { value: '0', labelKey: 'tools.wind-pressure.roughness-options.sea' },
  { value: 'II', labelKey: 'tools.wind-pressure.roughness-options.open-country' },
  { value: 'IIIa', labelKey: 'tools.wind-pressure.roughness-options.hedged-country' },
  { value: 'IIIb', labelKey: 'tools.wind-pressure.roughness-options.urban-or-dense-bocage' },
  { value: 'IV', labelKey: 'tools.wind-pressure.roughness-options.city-or-forest' }
];

export const CONSTRUCTION_VOLTAGE_OPTIONS: readonly WindConstructionVoltageOption[] = [
  { value: '225-400', labelKey: 'tools.wind-pressure.voltage-options.225-400' },
  { value: '63-90', labelKey: 'tools.wind-pressure.voltage-options.63-90' }
];

export const FORCE_COEFFICIENT_OPTIONS: readonly WindForceCoefficientOption[] = [
  { value: 'strong', labelKey: 'tools.wind-pressure.force-coefficient-options.strong' },
  { value: 'weak', labelKey: 'tools.wind-pressure.force-coefficient-options.weak' }
];

export const DEFAULT_CONSTRUCTION_VOLTAGE: WindConstructionVoltage = '225-400';

export const DEFAULT_FORCE_COEFFICIENT: WindForceCoefficient = 'weak';

/** Wind diagram (static, identical whatever the incidence) per language; see `getWindDiagramSrc`. */
export const WIND_DIAGRAM_SRC_BY_LANG: Readonly<Record<string, string>> = {
  fr: 'img/convert-wind_v2.svg',
  en: 'img/convert-wind_v2.en.svg'
};

/** Language of the diagram used when the active language has no dedicated diagram. */
export const WIND_DIAGRAM_FALLBACK_LANG = 'en';

// TODO: placeholder, the "Météo France" page to link is still to be provided.
export const METEO_FRANCE_URL = 'https://meteofrance.fr';
