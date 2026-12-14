/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { LocalizedNumberPipe } from '@shared/pipes/localized-number.pipe';

describe('LocalizedNumberPipe', () => {
  let pipe: LocalizedNumberPipe;
  let activeLang: string;

  beforeEach(() => {
    activeLang = 'en';
    TestBed.configureTestingModule({
      providers: [LocalizedNumberPipe, { provide: TranslocoService, useValue: { getActiveLang: () => activeLang } }]
    });
    pipe = TestBed.inject(LocalizedNumberPipe);
  });

  it('should round to whole numbers by default, with the English separators', () => {
    expect(pipe.transform(2000.79)).toBe('2,001');
    expect(pipe.transform(0.4)).toBe('0');
  });

  it('should use the French separators when the active language is French', () => {
    activeLang = 'fr';
    expect(pipe.transform(2000.79)).toMatch(/^2\s001$/);
  });

  it('should follow a language change without being recreated', () => {
    const english = pipe.transform(1234.5, '1.1-1');
    activeLang = 'fr';
    expect(english).toBe('1,234.5');
    expect(pipe.transform(1234.5, '1.1-1')).toMatch(/^1\s234,5$/);
  });

  it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY])('should return null for %p', (value) => {
    expect(pipe.transform(value)).toBeNull();
  });
});
