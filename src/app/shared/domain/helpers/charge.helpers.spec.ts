/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { describe, expect, it } from 'vitest';
import { ClimateCharge, SymmetryType } from '@shared/domain/models/charge.model';
import { defaultClimaticCharge } from '@shared/domain/helpers/climate.helpers';
import { createEmptyChargeData } from './charge.helpers';

describe('createEmptyChargeData', () => {
  it('uses the default climate and empty lists', () => {
    expect(createEmptyChargeData()).toEqual({
      climate: defaultClimaticCharge,
      spanLoads: [],
      cableModifParams: [],
      supportManipParams: [],
      spanManipParams: []
    });
  });

  it('copies the given climate instead of sharing it', () => {
    const climate: ClimateCharge = { ...defaultClimaticCharge, symmetryType: SymmetryType.DIS_SYMMETRIC };
    const data = createEmptyChargeData(climate);

    expect(data.climate).toEqual(climate);
    expect(data.climate).not.toBe(climate);
    expect(createEmptyChargeData().climate).not.toBe(defaultClimaticCharge);
  });

  it('returns independent lists on every call', () => {
    expect(createEmptyChargeData().spanLoads).not.toBe(createEmptyChargeData().spanLoads);
  });
});
