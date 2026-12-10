/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { PARAMETER_HELP_KEY_BY_METHOD } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help.constantes';

/**
 * Returns the path of the parameter help diagram matching a calculation method and a language.
 * @param method Calculation method (the tangent aiming variants each have their own diagram).
 * @param lang Active language code (e.g. `fr`, `en`).
 * @returns The French diagram for `fr`, the English one for any other language.
 */
export const getParameterHelpImage = (method: FieldMeasure['calculationMethod'], lang: string): string =>
  `img/parameter-help-${PARAMETER_HELP_KEY_BY_METHOD[method]}-${lang === 'fr' ? 'fr' : 'en'}.svg`;

/**
 * Returns the i18n key of the parameter help diagram title of a calculation method. The same title is shown in the
 * header of the help dialog and in the tooltip of the button opening it.
 * @param method Calculation method (the tangent aiming variants each have their own title).
 */
export const getParameterHelpTitleKey = (method: FieldMeasure['calculationMethod']): string =>
  `field-measuring.parameter-help.titles.${PARAMETER_HELP_KEY_BY_METHOD[method]}`;
