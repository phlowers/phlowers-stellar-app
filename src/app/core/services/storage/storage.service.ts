/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Injectable, inject } from '@angular/core';
import { LoggerService } from '@core/services/logger/logger.service';
import { BehaviorSubject, Observable } from 'rxjs';
import { AppDatabase } from '@infrastructure/database';

@Injectable({
  providedIn: 'root'
})
/**
 * Service that manages the IndexedDB-backed local database (`AppDatabase`).
 * Provides lifecycle methods for creating, resetting, and configuring persistent storage.
 */
export class StorageService {
  private readonly _ready = new BehaviorSubject<boolean>(false);
  /** The Dexie `AppDatabase` instance used for all local data access. */
  public db!: AppDatabase;
  private readonly logger = inject(LoggerService);

  /** Observable that emits `true` once the database is created and ready. */
  get ready$(): Observable<boolean> {
    return this._ready.asObservable();
  }

  /**
   * Activate the browser persistent storage mode.
   * Only available on an https connection
   */
  async setPersistentStorage(): Promise<void> {
    // Request persistent storage for site
    if (navigator?.storage?.persist) {
      const isPersisted = await navigator.storage.persisted();
      if (!isPersisted) {
        await navigator.storage.persist();
      }
    }
  }

  /**
   * Creates and initialises the `AppDatabase` instance.
   * Emits `true` on the `ready$` observable upon success.
   * Creation is synchronous; a promise is returned to keep the awaitable contract of callers.
   */
  createDatabase(): Promise<void> {
    try {
      this.db = new AppDatabase();
      this._ready.next(true);
      return Promise.resolve();
    } catch (error) {
      this.logger.error('StorageService createDatabase - error:', error);
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /**
   * Reset the database
   */
  async resetDatabase() {
    await this.db?.delete();
    await this.createDatabase();
  }
}
