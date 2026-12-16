/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

// Ticks are spaced by width / (N - 1): with a ~800 px minimum slider width, 5-character labels of ~50 px and a 30 %
// safety margin, floor(800 * 0.7 / 50) = 11 supports stay readable.
export const SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS = 11;
