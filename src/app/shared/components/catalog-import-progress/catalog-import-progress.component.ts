/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { CatalogImportProgress } from '@shared/catalog/services/catalog-update.interfaces';
import { BYTES_PER_MEGABYTE } from '@shared/constants/byte-units.constantes';

/** Full-page progress of the startup catalog check and imports, shown while the application waits for them. */
@Component({
  selector: 'app-catalog-import-progress',
  imports: [TranslocoModule],
  templateUrl: './catalog-import-progress.component.html',
  styleUrl: './catalog-import-progress.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CatalogImportProgressComponent {
  private readonly transloco = inject(TranslocoService);
  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang()
  });
  // Not the number pipe: it follows LOCALE_ID, which stays en-US whatever the active language.
  private readonly megabyteFormat = computed(
    () => new Intl.NumberFormat(this.activeLang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  );

  // Null while the catalog manifest is fetched: nothing is known to import yet.
  readonly progress = input.required<CatalogImportProgress | null>();

  protected readonly titleKey = computed(() =>
    this.progress() ? 'shared.catalog-import-progress.title' : 'shared.catalog-import-progress.checking-title'
  );
  protected readonly receivedMb = computed(() => this.formatMegabytes(this.progress()?.receivedBytes ?? 0));
  protected readonly totalMb = computed(() => {
    const totalBytes = this.progress()?.totalBytes ?? null;
    return totalBytes === null ? null : this.formatMegabytes(totalBytes);
  });
  // Null without a known total: the progress element then has no value, which makes it indeterminate.
  protected readonly percent = computed(() => {
    const progress = this.progress();
    return progress?.totalBytes
      ? Math.min(100, Math.round((progress.receivedBytes / progress.totalBytes) * 100))
      : null;
  });

  private formatMegabytes(bytes: number): string {
    return this.megabyteFormat().format(bytes / BYTES_PER_MEGABYTE);
  }
}
