/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Injectable } from '@angular/core';
import { CatalogCableEntity } from '@infrastructure/database';
import { CatalogBaseService } from '@shared/catalog/services/catalog-base.service';

/**
 * Service for managing electrical cable catalog data.
 *
 * @remarks
 * The CablesService handles loading, storing, and querying cable catalog
 * data from CSV files into the IndexedDB database. The CSV import is
 * delegated to the shared `CsvImportClientService` which streams the
 * file through a dedicated Web Worker.
 *
 * @example
 * ```typescript
 * // Get a specific cable by name
 * const cable = await this.cablesService.getCable('ASTER600');
 * ```
 *
 * @category Services
 */
@Injectable({
  providedIn: 'root'
})
export class CablesService extends CatalogBaseService {
  protected readonly csvKey = 'cables';

  /** Retrieve all cables from the catalog. */
  async getCables() {
    return this.storageService.db?.catCables?.toArray();
  }

  /** Retrieve a specific cable by its name. */
  async getCable(name: string): Promise<CatalogCableEntity | undefined> {
    return this.storageService.db?.catCables?.where('name').equals(name).first();
  }
}
