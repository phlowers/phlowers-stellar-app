/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ChargeData, ClimateCharge } from '@shared/domain/models/charge.model';
import { defaultClimaticCharge } from '@shared/domain/helpers/climate.helpers';

/**
 * Creates the data of a charge without any load nor manipulation.
 * @param climate - Climate of the charge (defaults to `defaultClimaticCharge`); copied, never shared
 * @returns A new `ChargeData` with the given climate and empty load / manipulation lists
 */
export const createEmptyChargeData = (climate: ClimateCharge = defaultClimaticCharge): ChargeData => ({
  climate: { ...climate },
  spanLoads: [],
  cableModifParams: [],
  supportManipParams: [],
  spanManipParams: []
});
