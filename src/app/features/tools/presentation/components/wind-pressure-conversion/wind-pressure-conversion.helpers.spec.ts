/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { WindPressureFormValue } from './wind-pressure-conversion.interfaces';
import {
  getWindDiagramSrc,
  toWindPressureInputs,
  translateWindPressureOptions
} from './wind-pressure-conversion.helpers';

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

describe('translateWindPressureOptions', () => {
  it('AC4: adds the translated label and keeps the value and the key of each option', () => {
    const options = [{ value: 'II', labelKey: 'a.key' }] as const;

    expect(translateWindPressureOptions(options, (key) => `t:${key}`)).toEqual([
      { value: 'II', labelKey: 'a.key', label: 't:a.key' }
    ]);
  });
});

describe('toWindPressureInputs', () => {
  const filled: WindPressureFormValue = {
    gustSpeed: 100,
    windIncidence: 90,
    terrainRoughness: 'II',
    supportHeight: 42.5,
    constructionVoltage: '225-400',
    forceCoefficient: 'weak'
  };

  it('AC10: returns the task inputs of a complete form value', () => {
    expect(toWindPressureInputs(filled)).toEqual(filled);
  });

  it.each(['gustSpeed', 'windIncidence', 'terrainRoughness', 'supportHeight'] as const)(
    'AC9: returns null while %s is empty',
    (field) => {
      expect(toWindPressureInputs({ ...filled, [field]: null })).toBeNull();
    }
  );

  it('keeps a 0 value (valid bound, not an empty field)', () => {
    expect(toWindPressureInputs({ ...filled, gustSpeed: 0 })?.gustSpeed).toBe(0);
  });
});
