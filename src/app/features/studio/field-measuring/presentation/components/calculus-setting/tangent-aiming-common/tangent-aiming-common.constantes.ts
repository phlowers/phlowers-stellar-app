/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  LeftSupportState,
  TangentAimingCalculationType,
  TangentAimingFieldRule,
  TangentAimingRuleField
} from '@features/studio/field-measuring/presentation/components/calculus-setting/tangent-aiming-common/tangent-aiming-common.interfaces';

/** Bounds, decimals and default of each kind of numeric input, shared by every tangent aiming form. */
export const TANGENT_AIMING_FIELD_RULES: Record<TangentAimingRuleField, TangentAimingFieldRule> = {
  spanLength: { min: 0, max: 5000, decimals: 2, default: 0 },
  hAccDistance: { min: 0, max: 1000, decimals: 2, default: 0 },
  verticalAccAngle: { min: -200, max: 200, decimals: 3, default: 0 },
  parameter: { min: 20, max: 5000, decimals: 0, default: 20 },
  tangentAngle: { min: -200, max: 200, decimals: 3, default: 0 }
};

/** Default calculation type of a tangent aiming form: the parameter is the result, computed from the tangent angle. */
export const TANGENT_AIMING_CALCULATION_TYPE: TangentAimingCalculationType = 'parametre';

/** Transloco key of the label of each calculation type, named after its result: shared by the form selector, the report and the export. */
export const TANGENT_AIMING_CALCULATION_TYPE_LABEL_KEYS: Record<TangentAimingCalculationType, string> = {
  parametre: 'common.parameter-label',
  tangente: 'common.calculation-type-tangent'
};

/** Left support tracking before any resolution. */
export const INITIAL_LEFT_SUPPORT_STATE: LeftSupportState = { previous: null, memory: {} };
