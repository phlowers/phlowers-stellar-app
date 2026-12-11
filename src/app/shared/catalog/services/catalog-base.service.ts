/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { inject, Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { StorageService } from '@services/storage/storage.service';
import { CsvImportClientService, CsvKey } from '@shared/catalog/csv-import';

/** Abstract base service providing the readiness state and the file import shared by every catalog service. */
@Injectable()
export abstract class CatalogBaseService {
  /** BehaviorSubject indicating whether the service is ready to use. */
  public readonly ready = new BehaviorSubject<boolean>(false);

  protected readonly storageService = inject(StorageService);
  private readonly csvImportClient = inject(CsvImportClientService);

  // Selects the import config of the catalog.
  protected abstract readonly csvKey: CsvKey;

  constructor() {
    this.storageService.ready$.subscribe((value) => {
      this.ready.next(value);
    });
  }

  /**
   * Imports the catalog file through the generic Web Worker, which persists it to IndexedDB.
   *
   * @remarks
   * Errors are propagated (never swallowed): the `CatalogUpdateService` orchestrator logs a failure and continues
   * with the other catalogs. Consumers that trigger imports interactively must catch it and notify the user.
   *
   * @param expectedHash - SHA-256 hex digest the downloaded file must match
   * (see `CatalogUpdateService`). Verified by the worker before any Dexie mutation.
   * @param onDownloadProgress - Called after each downloaded chunk with the total bytes received so far.
   */
  async importFromFile(expectedHash?: string, onDownloadProgress?: (receivedBytes: number) => void): Promise<void> {
    await this.csvImportClient.importCsv(this.csvKey, { expectedHash, onDownloadProgress });
  }
}
