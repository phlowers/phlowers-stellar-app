/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { CatalogCableEntity } from '@infrastructure/database';
import { DataError } from '@services/worker_python/tasks/types';

export type CableCheck = { error: DataError; cable?: undefined } | { error: null; cable: CatalogCableEntity };

/**
 * Checks that a section's cable can be used to initialize the studio: either `{ error }` explaining why not, or
 * `{ error: null, cable }` with the cable narrowed to a defined value.
 *
 * @remarks
 * mechaphlowers has no deformation model for polynomial (non-linear) cables: `initLit` would only fail with a
 * generic calculation error, so they are rejected up front with a dedicated one.
 */
export const checkCable = (cable: CatalogCableEntity | undefined): CableCheck => {
  if (!cable) return { error: DataError.NO_CABLE_FOUND };
  if (cable.is_polynomial) return { error: DataError.NON_LINEAR_CABLE_NOT_SUPPORTED };
  return { error: null, cable };
};
