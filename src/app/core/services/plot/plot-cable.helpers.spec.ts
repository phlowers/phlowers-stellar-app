/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { CatalogCableEntity } from '@infrastructure/database';
import { DataError } from '@services/worker_python/tasks/types';
import { checkCable } from './plot-cable.helpers';

describe('checkCable', () => {
  it('returns NO_CABLE_FOUND when the cable is missing from the catalog', () => {
    expect(checkCable(undefined)).toEqual({ error: DataError.NO_CABLE_FOUND });
  });

  it('returns NON_LINEAR_CABLE_NOT_SUPPORTED for a polynomial cable', () => {
    expect(checkCable({ is_polynomial: true } as CatalogCableEntity)).toEqual({
      error: DataError.NON_LINEAR_CABLE_NOT_SUPPORTED
    });
  });

  it('returns the cable without error for a linear cable', () => {
    const cable = { is_polynomial: false } as CatalogCableEntity;
    expect(checkCable(cable)).toEqual({ error: null, cable });
  });
});
