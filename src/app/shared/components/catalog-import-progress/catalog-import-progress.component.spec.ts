/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { CatalogImportProgressComponent } from './catalog-import-progress.component';
import type { CatalogImportProgress } from '@shared/catalog/services/catalog-update.interfaces';
import { BYTES_PER_MEGABYTE as MB } from '@shared/constants/byte-units.constantes';

describe('CatalogImportProgressComponent', () => {
  let fixture: ComponentFixture<CatalogImportProgressComponent>;

  const getByTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);
  const bar = (): HTMLProgressElement => getByTestId('catalog-import-progress-bar') as HTMLProgressElement;

  const render = (progress: CatalogImportProgress | null): void => {
    fixture.componentRef.setInput('progress', progress);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'shared.catalog-import-progress.title': 'Updating reference data',
              'shared.catalog-import-progress.checking-title': 'Checking reference data',
              'shared.catalog-import-progress.received-of-total': '{{ received }} / {{ total }} MB',
              'shared.catalog-import-progress.received': '{{ received }} MB'
            },
            fr: { 'shared.catalog-import-progress.received-of-total': '{{ received }} / {{ total }} Mo' }
          },
          translocoConfig: { availableLangs: ['en', 'fr'], defaultLang: 'en' },
          preloadLangs: true
        }),
        CatalogImportProgressComponent
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CatalogImportProgressComponent);
  });

  it('shows the megabytes received out of the total, and the matching percentage on the bar', () => {
    render({ receivedBytes: 7.2 * MB, totalBytes: 29 * MB });

    expect(getByTestId('catalog-import-progress-detail')?.textContent?.trim()).toBe('7.2 / 29.0 MB');
    expect(bar().tagName).toBe('PROGRESS');
    expect(bar().getAttribute('value')).toBe('25');
    expect(bar().max).toBe(100);
  });

  it('writes the figures with the decimal separator of the active language', () => {
    render({ receivedBytes: 7.2 * MB, totalBytes: 29 * MB });

    TestBed.inject(TranslocoService).setActiveLang('fr');
    fixture.detectChanges();

    expect(getByTestId('catalog-import-progress-detail')?.textContent?.trim()).toBe('7,2 / 29,0 Mo');
  });

  it('shows an indeterminate bar and only the megabytes received when the total is unknown', () => {
    render({ receivedBytes: 3 * MB, totalBytes: null });

    expect(getByTestId('catalog-import-progress-detail')?.textContent?.trim()).toBe('3.0 MB');
    // A progress element without a value attribute is indeterminate.
    expect(bar().hasAttribute('value')).toBe(false);
  });

  it('is named by its title and described by the figures', () => {
    render({ receivedBytes: 1 * MB, totalBytes: 2 * MB });

    const labelledBy = fixture.nativeElement.querySelector(`#${bar().getAttribute('aria-labelledby')}`);
    const describedBy = fixture.nativeElement.querySelector(`#${bar().getAttribute('aria-describedby')}`);
    expect(labelledBy?.textContent?.trim()).toBe('Updating reference data');
    expect(describedBy?.textContent?.trim()).toBe('1.0 / 2.0 MB');
  });

  it('keeps the changing figures out of any live region, and the title in one', () => {
    render({ receivedBytes: 1 * MB, totalBytes: 2 * MB });

    const liveRegion = '[role="status"], [role="log"], [role="alert"], [aria-live], output';
    // closest() includes the element itself; <output> is implicitly role=status.
    expect(getByTestId('catalog-import-progress-detail')?.closest(liveRegion)).toBeNull();
    expect(getByTestId('catalog-import-progress-title')?.querySelector(liveRegion)?.textContent?.trim()).toBe(
      'Updating reference data'
    );
  });

  it('shows the check title and an indeterminate bar, without figures, while the manifest is fetched', () => {
    render(null);

    expect(getByTestId('catalog-import-progress-title')?.textContent?.trim()).toBe('Checking reference data');
    expect(bar().hasAttribute('value')).toBe(false);
    expect(bar().hasAttribute('aria-describedby')).toBe(false);
    expect(getByTestId('catalog-import-progress-detail')).toBeNull();
  });

  it('never fills the bar past 100 %, even if more bytes arrive than the manifest announced', () => {
    render({ receivedBytes: 31 * MB, totalBytes: 29 * MB });

    expect(bar().getAttribute('value')).toBe('100');
  });
});
