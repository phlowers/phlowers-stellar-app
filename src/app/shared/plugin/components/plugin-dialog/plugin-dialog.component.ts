/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  signal,
  Type,
  untracked
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { LoggerService } from '@core/services/logger/logger.service';
import { PluginDialogService } from '../../plugin-dialog.service';
import {
  STELLAR_PLUGIN_API,
  STELLAR_PLUGIN_DEFAULT_DIALOG_STYLE,
  STELLAR_PLUGIN_I18N_KEYS
} from '../../stellar-plugin.constantes';
import { StellarPluginEntry } from '../../stellar-plugin.interfaces';

@Component({
  selector: 'app-plugin-dialog',
  imports: [DialogModule, MessageModule, NgComponentOutlet, TranslocoPipe],
  templateUrl: './plugin-dialog.component.html',
  styleUrl: './plugin-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Dialog lazily loading and rendering the active plugin with its own `STELLAR_PLUGIN_API`. */
export class PluginDialogComponent {
  readonly dialogService = inject(PluginDialogService);
  readonly #injector = inject(Injector);
  readonly #logger = inject(LoggerService);

  readonly i18nKeys = STELLAR_PLUGIN_I18N_KEYS;
  readonly component = signal<Type<unknown> | null>(null);
  readonly isLoading = signal(false);
  readonly hasLoadError = signal(false);

  readonly dialogStyle = computed(
    () => this.dialogService.activeEntry()?.plugin.dialogStyle ?? STELLAR_PLUGIN_DEFAULT_DIALOG_STYLE
  );

  /** Injector of the current opening, providing its own `STELLAR_PLUGIN_API`; set once the plugin is loaded. */
  readonly pluginInjector = signal<Injector>(this.#injector);

  constructor() {
    effect(() => {
      const entry = this.dialogService.activeEntry();
      const sessionId = this.dialogService.sessionId();
      untracked(() => void this.#load(entry, sessionId));
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.dialogService.isOpen()) this.dialogService.close();
    });
  }

  onVisibleChange(visible: boolean): void {
    if (!visible) this.dialogService.close();
  }

  /**
   * Loads the plugin component and, in parallel, `StellarPluginApiService` through a dynamic import: it depends on
   * the studio plot services (plotly), which must stay out of the chunk of the pages hosting this dialog.
   * Results of an obsolete opening (another entry, or the same entry reopened) are ignored.
   */
  async #load(entry: StellarPluginEntry | null, sessionId: number): Promise<void> {
    const isCurrent = () => this.dialogService.activeEntry() === entry && this.dialogService.sessionId() === sessionId;
    this.component.set(null);
    this.hasLoadError.set(false);
    this.isLoading.set(entry !== null);
    if (!entry) return;
    try {
      const [component, { StellarPluginApiService }] = await Promise.all([
        entry.plugin.loadComponent(),
        import('../../stellar-plugin-api.service')
      ]);
      if (!isCurrent()) return;
      const api = this.#injector.get(StellarPluginApiService).create(entry.plugin, sessionId);
      this.pluginInjector.set(
        Injector.create({ providers: [{ provide: STELLAR_PLUGIN_API, useValue: api }], parent: this.#injector })
      );
      this.component.set(component);
    } catch (error) {
      this.#logger.error(`Plugin "${entry.plugin.id}" could not be loaded.`, error);
      if (isCurrent()) this.hasLoadError.set(true);
    } finally {
      if (isCurrent()) this.isLoading.set(false);
    }
  }
}
