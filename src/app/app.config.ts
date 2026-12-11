/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ApplicationConfig, DOCUMENT, ErrorHandler, inject, provideAppInitializer } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, TitleStrategy, withInMemoryScrolling } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { appRoutes } from './app.routes';
import { primengPreset } from '../styles/primeng-preset';
import { provideMarkdown } from 'ngx-markdown';
import { StorageService } from '@services/storage/storage.service';
import { AuthService } from '@services/auth/auth.service';
import { authSessionInterceptor } from '@services/auth/auth-session.interceptor';
import { AppUpdateService } from '@services/app-update/app-update.service';
import { APP_UPDATE_ENABLED } from '@services/app-update/app-update.constantes';
import { GlobalErrorHandler } from '@core/handlers/global-error-handler';
import { TranslocoTitleStrategy } from '@core/strategies/transloco-title.strategy';
import { LoggerService } from '@services/logger/logger.service';
import { environment } from '@src/environments/environment';
import { AppConfigService } from '@core/config/app-config.service';
import { STELLAR_PLUGIN_PROVIDERS } from '@shared/plugin/stellar-plugins.providers';
import { getAndClearBootstrapErrors } from '../bootstrap-logger';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

/**
 * Application initializer factory.
 *
 * Enforces the V2 startup sequence:
 * 1. StorageService.createDatabase() — called before any await, so that
 *    `StorageService.db` is defined before any other startup code can read it.
 * 2. StorageService.setPersistentStorage() — not awaited: the browser's answer
 *    gates nothing at startup, and a failure must not stop the app from booting.
 * 3. AuthService.initialize() — cache-first: resolves instantly when a
 *    previously-authenticated OIDC user is cached, running the network
 *    resync in the background (does not block this initializer).
 * In parallel with steps 1-3: AppConfigService.loadDefaultLang() resolves the
 * runtime-configured language, here with a static configuration at startup (from assets/config/app-config.json, regenerated
 * at Docker build time from the DEFAULT_LANGUAGE build arg) and sets it active.
 * The TranslocoService.load()
 * HTTP fetch itself is NOT awaited — first render must never wait on it (i18n
 * assets go through mod_auth_openidc like any other protected route and can
 * stall for as long as an OIDC renegotiation takes). Components read
 * translations reactively through the `transloco` pipe/directive, which loads
 * on demand and re-renders once the data arrives, so nothing is blocked.
 * Running both branches in parallel (rather than sequentially) avoids adding
 * extra bootstrap latency.
 * 4. AppUpdateService.start() — started in the background, not awaited:
 *    registering the service worker is not part of the critical first-render
 *    path and must never delay it.
 *
 * Steps 5 (setupData) and 6 (WorkerPythonService.setup) are handled by AppComponent.ngOnInit
 * after this initializer completes, with an explicit try/catch so step 6 always runs.
 *
 * Exported (rather than inlined) so it can be unit-tested in isolation.
 */
export async function initializeApp(): Promise<void> {
  const logger = inject(LoggerService);
  logger.info(`Welcome to ${environment.appName} v${environment.version} hash ${environment.gitHash}`);
  const storageService = inject(StorageService);
  const authService = inject(AuthService);
  const appUpdateService = inject(AppUpdateService);
  const appUpdateEnabled = inject(APP_UPDATE_ENABLED);
  const translocoService = inject(TranslocoService);
  const appConfigService = inject(AppConfigService);
  const document = inject(DOCUMENT);

  // Flush any errors that occurred during bootstrap phase (e.g., Service Worker registration)
  const bootstrapErrors = getAndClearBootstrapErrors();
  for (const err of bootstrapErrors) {
    logger.error(`Bootstrap error [${err.context}]`, err.error);
  }

  await Promise.all([
    (async () => {
      // Before any await: nothing else in startup may find StorageService.db undefined.
      await storageService.createDatabase();
      storageService.setPersistentStorage().catch((err) => {
        logger.warn('StorageService: persistent storage request failed', err);
      });
      await authService.initialize();
    })(),
    (async () => {
      const defaultLang = await appConfigService.loadDefaultLang();
      translocoService.setActiveLang(defaultLang);
      document.documentElement.lang = defaultLang;
      // Fire-and-forget: the `transloco` pipe loads reactively on its own once
      // components request keys, so first render never waits on this fetch.
      firstValueFrom(translocoService.load(defaultLang)).catch((err) => {
        logger.warn('AppConfig: translations failed to load in the background', err);
      });
    })()
  ]);
  if (appUpdateEnabled) {
    void appUpdateService.start();
  }
}

/** Root Angular application configuration with routing, HTTP, PrimeNG theme, and markdown support. */
export const appConfig: ApplicationConfig = {
  providers: [
    // Non-blocking initial navigation (the default): the root component, with its toasts and the catalog import
    // progress, is drawn before the route guards run. A blocking one would keep the page blank while
    // catalogReadyGuard waits for the startup catalog imports.
    provideRouter(
      appRoutes,
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled'
      })
    ),
    provideHttpClient(withFetch(), withInterceptors([authSessionInterceptor])),
    providePrimeNG({
      theme: {
        preset: primengPreset,
        options: { darkModeSelector: '.app-dark' }
      }
    }),
    provideMarkdown(),
    MessageService,
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    { provide: TitleStrategy, useClass: TranslocoTitleStrategy },
    ...STELLAR_PLUGIN_PROVIDERS,
    provideAppInitializer(initializeApp)
  ]
};
