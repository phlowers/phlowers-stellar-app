/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { CatalogBaseService } from '@shared/catalog/services/catalog-base.service';
import { CatalogImporter } from '@shared/catalog/services/catalog-update.interfaces';

/**
 * Service for managing electrical transmission line catalog data.
 *
 * @remarks
 * Delegates CSV import to the shared `CsvImportClientService` which
 * streams `lines.csv` through a dedicated Web Worker. Dedup-by-voltage is
 * performed inside the worker's config finalize hook.
 *
 * @category Services
 */
@Injectable({
  providedIn: 'root'
})
export class LinesService extends CatalogBaseService {
  protected readonly csvKey = 'lines';

  /** Emits after each successful `importFromFile()` call. */
  private readonly _imported$ = new Subject<void>();
  readonly imported$ = this._imported$.asObservable();

  /** Get the total count of lines in the catalog. */
  async getLinesCount() {
    return this.storageService.db?.catLines.count();
  }

  /** Retrieve all lines from the catalog. */
  async getLines() {
    return this.storageService.db?.catLines.toArray();
  }

  override async importFromFile(...args: Parameters<CatalogImporter>): Promise<void> {
    await super.importFromFile(...args);
    this._imported$.next();
  }
}
