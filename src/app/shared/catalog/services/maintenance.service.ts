/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Injectable } from '@angular/core';
import { CatalogBaseService } from '@shared/catalog/services/catalog-base.service';

/**
 * Service for managing maintenance team catalog data.
 *
 * @remarks
 * Delegates CSV import to the shared `CsvImportClientService` which
 * streams `maintenance-teams.csv` through a dedicated Web Worker.
 *
 * @category Services
 */
@Injectable({
  providedIn: 'root'
})
export class MaintenanceService extends CatalogBaseService {
  protected readonly csvKey = 'maintenance';

  /** Retrieve all maintenance team records from the catalog. */
  async getMaintenance() {
    return this.storageService.db?.catMaintenance.toArray();
  }
}
