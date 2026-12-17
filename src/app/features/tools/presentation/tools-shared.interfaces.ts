/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Value range and precision of a numeric field of a tool form. */
export interface NumberLimits {
  min: number;
  max: number;
  /** Maximum number of decimals. */
  decimals: number;
}
