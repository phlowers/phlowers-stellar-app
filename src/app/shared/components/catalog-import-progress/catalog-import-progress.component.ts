/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TranslocoModule } from '@jsverse/transloco';
import type { CatalogImportProgress } from '@shared/catalog/services/catalog-update.interfaces';
import { BYTES_PER_MEGABYTE } from './catalog-import-progress.constantes';

/** Full-page progress of the startup catalog check and imports, shown while the application waits for them. */
@Component({
  selector: 'app-catalog-import-progress',
  imports: [DecimalPipe, TranslocoModule],
  templateUrl: './catalog-import-progress.component.html',
  styleUrl: './catalog-import-progress.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CatalogImportProgressComponent {
  // Null while the catalog manifest is fetched: nothing is known to import yet.
  readonly progress = input.required<CatalogImportProgress | null>();

  protected readonly titleKey = computed(() =>
    this.progress() ? 'shared.catalog-import-progress.title' : 'shared.catalog-import-progress.checking-title'
  );
  protected readonly receivedMb = computed(() => (this.progress()?.receivedBytes ?? 0) / BYTES_PER_MEGABYTE);
  protected readonly totalMb = computed(() => {
    const totalBytes = this.progress()?.totalBytes ?? null;
    return totalBytes === null ? null : totalBytes / BYTES_PER_MEGABYTE;
  });
  // Null without a known total: the progress element then has no value, which makes it indeterminate.
  protected readonly percent = computed(() => {
    const progress = this.progress();
    return progress?.totalBytes
      ? Math.min(100, Math.round((progress.receivedBytes / progress.totalBytes) * 100))
      : null;
  });
}
