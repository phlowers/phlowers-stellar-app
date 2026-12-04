/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { computed, Injectable, signal } from '@angular/core';
import { STELLAR_PLUGIN_CLOSE_CLEANUP_DELAY_MS } from './stellar-plugin.constantes';
import { StellarPluginEntry } from './stellar-plugin.interfaces';

/** State of the dialog hosting the active plugin, shared by the home page and the studio. */
@Injectable({ providedIn: 'root' })
export class PluginDialogService {
  readonly activeEntry = signal<StellarPluginEntry | null>(null);
  readonly isOpen = signal(false);

  /** Identifier of the current opening, incremented on every `open()` (even for the same plugin). */
  readonly sessionId = computed(() => this.#sessionId());

  readonly #sessionId = signal(0);
  #cleanupTimeout: ReturnType<typeof setTimeout> | null = null;

  /** Opens `entry` and starts a new session, which invalidates the `STELLAR_PLUGIN_API` of any previous opening. */
  open(entry: StellarPluginEntry): void {
    this.#cancelPendingCleanup();
    this.#sessionId.update((id) => id + 1);
    this.activeEntry.set(entry);
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
    this.#cancelPendingCleanup();
    this.#cleanupTimeout = setTimeout(() => {
      this.#cleanupTimeout = null;
      this.activeEntry.set(null);
    }, STELLAR_PLUGIN_CLOSE_CLEANUP_DELAY_MS);
  }

  #cancelPendingCleanup(): void {
    if (this.#cleanupTimeout !== null) {
      clearTimeout(this.#cleanupTimeout);
      this.#cleanupTimeout = null;
    }
  }
}
