/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { getWindDiagramSrc } from './wind-pressure-conversion.helpers';

describe('getWindDiagramSrc', () => {
  it.each([
    ['fr', 'img/convert-wind_v2.svg'],
    ['en', 'img/convert-wind_v2.en.svg'],
    ['de', 'img/convert-wind_v2.en.svg'],
    ['', 'img/convert-wind_v2.en.svg']
  ])('AC6: returns the diagram of the "%s" language (falls back to English)', (lang, expected) => {
    expect(getWindDiagramSrc(lang)).toBe(expected);
  });
});
