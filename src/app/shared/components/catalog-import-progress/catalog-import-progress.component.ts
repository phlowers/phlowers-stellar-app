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

const BYTES_PER_MB = 1024 * 1024;

/** Full-page progress of the startup catalog imports, shown while the application waits for them. */
@Component({
  selector: 'app-catalog-import-progress',
  imports: [DecimalPipe, TranslocoModule],
  templateUrl: './catalog-import-progress.component.html',
  styleUrl: './catalog-import-progress.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CatalogImportProgressComponent {
  readonly progress = input.required<CatalogImportProgress>();

  protected readonly receivedMb = computed(() => this.progress().receivedBytes / BYTES_PER_MB);
  protected readonly totalMb = computed(() => {
    const { totalBytes } = this.progress();
    return totalBytes === null ? null : totalBytes / BYTES_PER_MB;
  });
  // Null without a known total: the progress element then has no value, which makes it indeterminate.
  protected readonly percent = computed(() => {
    const { receivedBytes, totalBytes } = this.progress();
    return totalBytes ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : null;
  });
}
