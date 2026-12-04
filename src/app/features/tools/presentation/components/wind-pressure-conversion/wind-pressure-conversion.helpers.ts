/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { WIND_DIAGRAM_FALLBACK_LANG, WIND_DIAGRAM_SRC_BY_LANG } from './wind-pressure-conversion.constantes';

/** Path of the wind diagram for the active language, falling back to the English one when it has none. */
export function getWindDiagramSrc(lang: string): string {
  return WIND_DIAGRAM_SRC_BY_LANG[lang] ?? WIND_DIAGRAM_SRC_BY_LANG[WIND_DIAGRAM_FALLBACK_LANG];
}
