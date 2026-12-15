/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { LabelType } from '@angular-slider/ngx-slider';
import { describe, expect, it } from 'vitest';
import { SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS } from '@shared/helpers/supportSliderLabel.constantes';
import {
  getSupportSliderFullLabel,
  getSupportSliderTickLabel,
  translateSupportSliderValue
} from '@shared/helpers/supportSliderLabel.helpers';

const SELECTION = { start: 2, end: 6 };
const labels = (supportsCount: number) =>
  Array.from({ length: supportsCount }, (_, index) =>
    getSupportSliderTickLabel({ index, supportNumber: `S${index}`, supportsCount, selection: SELECTION })
  );

describe('getSupportSliderTickLabel', () => {
  it('labels every selected support when the support count is at the threshold', () => {
    expect(labels(SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS).slice(2, 7)).toEqual(['S2', 'S3', 'S4', 'S5', 'S6']);
  });

  it('labels only the selection ends above the threshold', () => {
    expect(labels(SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS + 1).slice(2, 7)).toEqual(['S2', '', '', '', 'S6']);
  });

  it('leaves supports outside the selection unlabelled', () => {
    const result = labels(SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS);
    expect(result.slice(0, 2)).toEqual(['', '']);
    expect(result.slice(7).every((label) => label === '')).toBe(true);
  });

  it('falls back to the one-based index without a support number', () => {
    expect(getSupportSliderTickLabel({ index: 2, supportNumber: null, supportsCount: 5, selection: SELECTION })).toBe(
      '3'
    );
  });

  it('labels the last support when the selection end is beyond the slider ceiling', () => {
    const supportsCount = SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS + 1;
    const result = Array.from({ length: supportsCount }, (_, index) =>
      getSupportSliderTickLabel({
        index,
        supportNumber: `S${index}`,
        supportsCount,
        selection: { start: 0, end: supportsCount }
      })
    );

    expect(result[0]).toBe('S0');
    expect(result[supportsCount - 1]).toBe(`S${supportsCount - 1}`);
    expect(result.slice(1, -1).every((label) => label === '')).toBe(true);
  });

  it('truncates the support number to 5 characters', () => {
    expect(
      getSupportSliderTickLabel({ index: 2, supportNumber: '1234567', supportsCount: 5, selection: SELECTION })
    ).toBe('12345');
  });
});

describe('getSupportSliderFullLabel', () => {
  it('is never empty', () => {
    expect(getSupportSliderFullLabel(0, undefined)).toBe('1');
    expect(getSupportSliderFullLabel(0, 'AB')).toBe('AB');
  });
});

describe('translateSupportSliderValue', () => {
  const params = { supportNumber: 'S0', supportsCount: SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS + 1, selection: SELECTION };

  it('applies the tick rule to tick values', () => {
    expect(translateSupportSliderValue(4, LabelType.TickValue, params)).toBe('');
    expect(translateSupportSliderValue(2, LabelType.TickValue, params)).toBe('S0');
  });

  it('keeps handle, floor and ceil labels complete', () => {
    for (const label of [LabelType.Low, LabelType.High, LabelType.Floor, LabelType.Ceil]) {
      expect(translateSupportSliderValue(4, label, params)).toBe('S0');
    }
  });
});
