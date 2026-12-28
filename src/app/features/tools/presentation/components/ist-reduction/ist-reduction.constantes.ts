/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { NumberLimits } from '@features/tools/presentation/tools-shared.interfaces';
import { IstSeason, IstSeasonItem } from './ist-reduction.interfaces';

/** Intensity (current) during the visit (A), in a single cable: integer. */
export const MEASURED_INTENSITY_LIMITS: NumberLimits = { min: 0, max: 4000, decimals: 0 };

/** Measured temperature delta (°C): at most 2 decimals. */
export const MEASURED_TEMPERATURE_DELTA_LIMITS: NumberLimits = { min: -300, max: 300, decimals: 2 };

/** Thermal limit of the equipment: mandatory, the user story gives no bound nor precision (2 decimals assumed). */
export const THERMAL_LIMIT_LIMITS: NumberLimits = {
  min: Number.NEGATIVE_INFINITY,
  max: Number.POSITIVE_INFINITY,
  decimals: 2
};

/** Wind speed perpendicular to the cable (m/s): at most 1 decimal. */
export const WIND_SPEED_LIMITS: NumberLimits = { min: 0, max: 20, decimals: 1 };

/** Winter outdoor temperature (°C): positive, at most 2 decimals, as written in the user story. */
export const WINTER_TEMPERATURE_LIMITS: NumberLimits = { min: 0, max: 250, decimals: 2 };

/** Intermediate season and summer outdoor temperature (°C): integer. */
export const SEASON_TEMPERATURE_LIMITS: NumberLimits = { min: -50, max: 99, decimals: 0 };

export const AMBIENT_TEMPERATURE_LIMITS: Readonly<Record<IstSeason, NumberLimits>> = {
  winter: WINTER_TEMPERATURE_LIMITS,
  intermediate: SEASON_TEMPERATURE_LIMITS,
  summer: SEASON_TEMPERATURE_LIMITS
};

/** Solar flux (W/m²) of every season: integer. */
export const SOLAR_FLUX_LIMITS: NumberLimits = { min: 0, max: 1500, decimals: 0 };

export const DEFAULT_THERMAL_LIMIT = 100;

export const DEFAULT_WIND_SPEED = 0.6;

/** Default outdoor temperature (°C) per season. */
export const DEFAULT_AMBIENT_TEMPERATURE: Readonly<Record<IstSeason, number>> = {
  winter: 10,
  intermediate: 20,
  summer: 30
};

/**
 * Default solar flux (W/m²) per season. The summer value (30) is the one of the user story (RG.IST.FLU-ETE.2),
 * which differs from the mock-up (800) and looks suspicious: to confirm with the business owner.
 */
export const DEFAULT_SOLAR_FLUX: Readonly<Record<IstSeason, number>> = {
  winter: 400,
  intermediate: 600,
  summer: 30
};

/** Seasons in display order, for the form and the results. */
export const IST_SEASONS: readonly IstSeasonItem[] = [
  { id: 'winter', labelKey: 'common.season-winter' },
  { id: 'intermediate', labelKey: 'common.season-intermediate' },
  { id: 'summer', labelKey: 'common.season-summer' }
];

/** `localizedNumber` format of the results: integers, the raw value is kept and only the display is rounded. */
export const IST_RESULT_FORMAT = '1.0-0';

/** `localizedNumber` format of the default values shown under the fields: up to 2 decimals, none added. */
export const IST_DEFAULT_VALUE_FORMAT = '1.0-2';
