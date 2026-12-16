/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { formatNumber } from '@angular/common';
import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { getDateLocale } from '@shared/helpers/modification-date.helpers';

/**
 * Formats a number with the separators of the active Transloco language (`1,234.5` in English, `1 234,5` in French).
 * The `number` pipe cannot be used for that: it follows `LOCALE_ID`, which stays `en-US` whatever the active language.
 *
 * The pipe is impure so that it follows a language change; the `transloco` pipe usually present in the same template
 * already marks an OnPush view for check on such a change.
 *
 * @example
 * {{ result.parameter | localizedNumber }} {{ 'common.meter' | transloco }}
 */
@Pipe({
  name: 'localizedNumber',
  pure: false
})
export class LocalizedNumberPipe implements PipeTransform {
  private readonly transloco = inject(TranslocoService);

  /**
   * @param value - The number to format
   * @param digitsInfo - Same format as the `number` pipe (`minInt.minFraction-maxFraction`); no decimal by default
   * @returns The formatted number, or `null` when the value is empty or not a finite number
   */
  transform(value: number | null | undefined, digitsInfo = '1.0-0'): string | null {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    return formatNumber(value, getDateLocale(this.transloco.getActiveLang()), digitsInfo);
  }
}
