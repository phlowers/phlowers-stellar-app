/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FieldMeasure } from '@features/studio/field-measuring/domain/types';

/** Key of the parameter help diagram per calculation method: names the `img/parameter-help-<key>-<lang>.svg` files and the i18n entries. */
export const PARAMETER_HELP_KEY_BY_METHOD: Record<FieldMeasure['calculationMethod'], string> = {
  papoto: 'papoto',
  'tangente-aiming': 'tangent-aiming-support',
  'tangente-aiming-exterior': 'tangent-aiming-exterior',
  'tangente-aiming-interior': 'tangent-aiming-interior',
  pep: 'pep'
};
