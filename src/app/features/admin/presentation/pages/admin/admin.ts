/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { displayedAppVersion } from '@core/config/app-config.helpers';
import { AppConfigService } from '@core/config/app-config.service';
import { AppUpdateService } from '@services/app-update/app-update.service';
import { isAppCacheName, offlineStatusKind } from '@services/app-update/app-update.helpers';
import { APP_UPDATE_I18N, OFFLINE_STATUS_I18N_KEYS } from '@services/app-update/app-update.constantes';
import { UpdateDiagnostics } from '@services/app-update/app-update.interfaces';
import { CardComponent } from '@shared/components/atoms/card/card.component';
import { ConfirmationService } from 'primeng/api';
import { StudiesService } from '@services/studies/studies.service';
import { StorageService } from '@services/storage/storage.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { OnlineService } from '@services/online/online.service';
import { MessageModule } from 'primeng/message';
import { LogLevel, Task } from '@services/worker_python/tasks/types';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { WINDOW } from '@core/tokens/window.token';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { TagComponent } from '@shared/components/atoms/tag/tag.component';
import { Rfc9557ToDatePipe } from '@shared/pipes/rfc9557-to-date.pipe';
import { environment } from '@src/environments/environment';
import { DATA_ACTION_FEEDBACK, RESET_APP_RELOAD_DELAY_MS, VERSION_STATUS_TAGS } from './admin.constantes';
import { checkResultKey, refusalReasonKey, toMegabytes, versionStatus } from './admin.helpers';
import { DataAction } from './admin.interfaces';

/**
 * "Version / MAJ" page, served on `/admin`.
 *
 * Shows the application name and version with their update status, the build and offline information (including
 * the Stellar version, even when another application is built on Stellar), and the administrator settings: Python logs, and the deletion of the studies, the database or the cached application.
 */
@Component({
  selector: 'app-admin',
  styleUrl: './admin.scss',
  templateUrl: './admin.html',
  imports: [
    DatePipe,
    FormsModule,
    CardComponent,
    ConfirmDialogModule,
    ButtonComponent,
    IconComponent,
    TagComponent,
    MessageModule,
    ToggleSwitch,
    TranslocoModule,
    Rfc9557ToDatePipe
  ],
  providers: [ConfirmationService, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminComponent implements OnInit {
  readonly appUpdateService = inject(AppUpdateService);
  private readonly onlineService = inject(OnlineService);
  private readonly appConfigService = inject(AppConfigService);
  private readonly studyService = inject(StudiesService);
  private readonly storageService = inject(StorageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly window = inject(WINDOW);
  private readonly translocoService = inject(TranslocoService);
  private readonly datePipe = inject(DatePipe);
  private readonly logger = inject(LoggerService);
  private readonly notificationService = inject(NotificationService);

  readonly appName = environment.appName;
  readonly version = computed(() => displayedAppVersion(this.appConfigService.appVersion()));
  // Stellar's own version (`package.json`), shown in the table whatever application is built on it: unlike
  // `version`, it ignores the `appVersion` override of `app-config.json`.
  readonly stellarVersion = displayedAppVersion(environment.version);
  readonly online = toSignal(this.onlineService.online$, { initialValue: false });
  readonly versionTag = computed(() => {
    const status = versionStatus({
      appState: this.appUpdateService.state(),
      download: this.appUpdateService.updateDownload(),
      online: this.online(),
      lastCheckSucceeded: this.appUpdateService.lastCheckSucceeded()
    });
    return status ? VERSION_STATUS_TAGS[status] : null;
  });
  readonly slowNetworkMessageKey = APP_UPDATE_I18N.updateDeferredNetwork;
  private readonly slowNetworkClicked = signal(false);
  /**
   * Set by a click the network rule refused; lifted by any later check which the rule allows, so a refusal of an
   * automatic check afterwards does not disable the button without a new click.
   */
  readonly checkBlockedBySlowNetwork = computed(
    () => this.slowNetworkClicked() && this.appUpdateService.checkDeferredByNetwork()
  );
  // Ids of the texts under the check button which describe it, in display order; null when none is shown.
  readonly checkButtonDescribedBy = computed(
    () =>
      [
        this.checkBlockedBySlowNetwork() && 'check-update-slow-network',
        this.appUpdateService.lastSuccessfulCheck() && 'version-page-last-check'
      ]
        .filter(Boolean)
        .join(' ') || null
  );
  /** Deletion or reset in progress: every action is disabled meanwhile. */
  readonly runningAction = signal<DataAction | null>(null);

  readonly checking = signal(false);
  readonly diagnostics = signal<UpdateDiagnostics | null>(null);
  readonly offlineLabelKey = computed(() => OFFLINE_STATUS_I18N_KEYS[offlineStatusKind(this.appUpdateService.state())]);
  readonly pendingVersionKey = computed(() =>
    this.appUpdateService.state() === 'update-waiting'
      ? APP_UPDATE_I18N.updateWaitingSummary
      : 'admin.no-pending-version'
  );
  readonly lastRefusalKey = computed(() => {
    const refusal = this.appUpdateService.lastRefusal();
    return refusal ? refusalReasonKey(refusal.reason) : null;
  });
  readonly downlinkText = computed(() => {
    const diagnostics = this.diagnostics();
    if (diagnostics?.downlinkMbps == null) {
      return this.translocoService.translate('admin.not-available');
    }
    return this.translocoService.translate('admin.downlink-value', {
      downlink: diagnostics.downlinkMbps,
      threshold: diagnostics.thresholdMbps
    });
  });
  readonly storageText = computed(() => {
    const usage = toMegabytes(this.diagnostics()?.usageBytes ?? null);
    const quota = toMegabytes(this.diagnostics()?.quotaBytes ?? null);
    if (usage === null || quota === null) {
      return this.translocoService.translate('admin.not-available');
    }
    return this.translocoService.translate('admin.storage-value', { usage, quota });
  });

  constructor() {
    this.activateDebugLogs.set(localStorage.getItem('activateDebugLogs') === 'true');
    // A check the network rule allows ends the refusal the click got; a later deferral is a new one for the user to click on.
    effect(() => {
      if (!this.appUpdateService.checkDeferredByNetwork()) {
        this.slowNetworkClicked.set(false);
      }
    });
  }

  ngOnInit(): void {
    void this.refreshDiagnostics();
  }

  /** Asks for an update check; the download itself happens in the background and is never applied from here. */
  async checkForUpdates(): Promise<void> {
    if (this.checking()) {
      return;
    }
    this.checking.set(true);
    try {
      const decision = await this.appUpdateService.checkForUpdate();
      this.slowNetworkClicked.set(decision.reason === 'deferred-network');
      const feedbackKey = checkResultKey(decision, this.appUpdateService.lastCheckSucceeded() === true);
      if (feedbackKey) {
        this.notificationService.info(this.translocoService.translate(feedbackKey));
      }
    } finally {
      await this.refreshDiagnostics();
      this.checking.set(false);
    }
  }

  private async refreshDiagnostics(): Promise<void> {
    this.diagnostics.set(await this.appUpdateService.readDiagnostics());
  }

  /**
   * Formats a build datetime for display, falling back to the raw value
   * instead of throwing when it is missing/unparsable (e.g. an unsubstituted
   * `{BUILD_TIME}` placeholder left by a build that skipped `set-env-variables`).
   */
  formatBuildDate(value: string | undefined): string | null {
    if (!value) {
      return null;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return value;
    }
    try {
      return this.datePipe.transform(value, 'dd/MM/yyyy HH:mm');
    } catch {
      return value;
    }
  }
  activateDebugLogsOptions = [
    { label: this.translocoService.translate('admin.admin.on'), value: LogLevel.DEBUG },
    { label: this.translocoService.translate('admin.admin.off'), value: LogLevel.WARNING }
  ];
  readonly activateDebugLogs = signal(false);

  deleteAllStudies() {
    this.confirmationService.confirm({
      message: this.translocoService.translate('admin.delete-studies-confirm'),
      accept: () => this.runDataAction('delete-studies', () => this.studyService.deleteAllStudies())
    });
  }

  resetDatabase() {
    this.confirmationService.confirm({
      message: this.translocoService.translate('admin.reset-database-confirm'),
      accept: () => this.runDataAction('reset-database', () => this.storageService.resetDatabase())
    });
  }

  resetApp() {
    this.confirmationService.confirm({
      message: this.translocoService.translate('admin.reset-app-confirm'),
      accept: async () => {
        if (await this.runDataAction('reset-app', () => this.removeCachedApp())) {
          setTimeout(() => {
            this.window.location.assign('/');
          }, RESET_APP_RELOAD_DELAY_MS);
        }
      }
    });
  }

  private async removeCachedApp(): Promise<void> {
    // Unregister all service workers.
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));

    // Delete the application caches (Workbox precache, runtime content, previous update system).
    // IndexedDB (studies, imported catalogs) is preserved.
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.filter(isAppCacheName).map((name) => caches.delete(name)));
  }

  /**
   * Runs a deletion or reset and reports its outcome once it is over.
   *
   * @returns true on success; false on failure, or when another action is already running.
   */
  private async runDataAction(action: DataAction, run: () => Promise<void>): Promise<boolean> {
    if (this.runningAction()) {
      return false;
    }
    this.runningAction.set(action);
    const { successDetailKey, successSummaryKey, failureLog } = DATA_ACTION_FEEDBACK[action];
    try {
      await run();
      this.notificationService.success(
        this.translocoService.translate(successDetailKey),
        this.translocoService.translate(successSummaryKey)
      );
      return true;
    } catch (error: unknown) {
      this.logger.error(failureLog, error);
      this.notificationService.error(this.translocoService.translate('shared.global-error-handler.unexpected-error'));
      return false;
    } finally {
      this.runningAction.set(null);
    }
  }

  async onChangeActivateDebugLogs(activate: boolean) {
    await this.workerPythonService.runTask(Task.setLogLevel, {
      activateDebugLogs: activate
    });
    // store the info in the local storage
    localStorage.setItem('activateDebugLogs', activate.toString());
    this.notificationService.success(
      activate
        ? this.translocoService.translate('admin.python-logs-activated-detail')
        : this.translocoService.translate('admin.python-logs-deactivated-detail'),
      activate
        ? this.translocoService.translate('admin.python-logs-activated-summary')
        : this.translocoService.translate('admin.python-logs-deactivated-summary')
    );
  }
}
