/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgxSliderModule, Options } from '@angular-slider/ngx-slider';
import { describe, expect, it } from 'vitest';
import { SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS } from '@shared/helpers/supportSliderLabel.constantes';
import { translateSupportSliderValue } from '@shared/helpers/supportSliderLabel.helpers';

@Component({
  selector: 'app-slider-host',
  imports: [NgxSliderModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ngx-slider [value]="selection().start" [highValue]="selection().end" [options]="options" />'
})
class SliderHostComponent {
  readonly supportsCount = signal(5);
  readonly selection = signal({ start: 0, end: 4 });

  // Same shape as the Studio slider: static options, selection read when `translate` is called
  readonly options: Options = {
    floor: 0,
    ceil: 4,
    step: 1,
    showTicks: true,
    showTicksValues: true,
    translate: (value, label) =>
      translateSupportSliderValue(value, label, {
        supportNumber: `S${value}`,
        supportsCount: this.supportsCount(),
        selection: { start: this.selection().start, end: this.selection().end }
      })
  };
}

describe('support slider ticks with the real ngx-slider', () => {
  const setup = async (supportsCount: number) => {
    const fixture = TestBed.createComponent(SliderHostComponent);
    fixture.componentInstance.supportsCount.set(supportsCount);
    fixture.componentInstance.options.ceil = supportsCount - 1;
    fixture.detectChanges();
    await fixture.whenStable();
    const tickTexts = () =>
      Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.ngx-slider-tick-value')).map((el) =>
        (el.textContent ?? '').trim()
      );
    const select = async (start: number, end: number) => {
      fixture.componentInstance.selection.set({ start, end });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { tickTexts, select };
  };

  it('refreshes the labelled ticks when the selection changes, below the threshold', async () => {
    const { tickTexts, select } = await setup(5);
    expect(tickTexts()).toEqual(['S0', 'S1', 'S2', 'S3', 'S4']);

    await select(1, 3);

    expect(tickTexts()).toEqual(['', 'S1', 'S2', 'S3', '']);
  });

  it('refreshes the labelled ticks when the selection changes, above the threshold', async () => {
    const { tickTexts, select } = await setup(SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS + 1);
    await select(2, 5);

    expect(tickTexts().slice(0, 7)).toEqual(['', '', 'S2', '', '', 'S5', '']);
  });
});
