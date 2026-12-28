import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { TranslocoService } from '@jsverse/transloco';
import { AuthService } from '@services/auth/auth.service';
import { LoggerService } from '@services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';
import { nowRfc9557 } from '@shared/helpers/date-time.helpers';
import { environment } from '@src/environments/environment';
import { filter, firstValueFrom } from 'rxjs';
import { Workbox } from 'workbox-window';
import {
  APP_UPDATE_I18N,
  APP_UPDATE_LOG_PREFIX,
  LAST_SUCCESSFUL_CHECK_STORAGE_KEY,
  SERVICE_WORKER_URL,
  UPDATE_CHECK_INTERVAL_MS,
  VERSION_FILE_TIMEOUT_MS,
  VERSION_FILE_URL
} from './app-update.constantes';
import {
  buildDateForRunningVersion,
  evaluateUpdateCheck,
  isSwInstallRefusedMessage,
  isSwLogMessage,
  stateAfterRefusal,
  stateFromRegistration,
  updateDownloadAfterRefusal
} from './app-update.helpers';
import {
  AppUpdateState,
  RunningVersion,
  UpdateCheckDecision,
  UpdateDiagnostics,
  UpdateDownloadStatus,
  VersionFile
} from './app-update.interfaces';
import { BACKGROUND_DOWNLOAD_MIN_DOWNLINK_MBPS, THROUGHPUT_MEASUREMENT_REUSE_MS } from './network-rule.constantes';
import { evaluateBackgroundDownload, measureIfNeeded, measureThroughputMbps } from './network-rule.helpers';
import { NetworkConnectionLike } from './network-rule.interfaces';
import { SwInstallRefusedMessage } from './sw-messages.interfaces';

/**
 * Registers the Workbox service worker and exposes the offline/update state.
 *
 * @remarks
 * Never activates a new version: a downloaded version waits until every window of the app is closed, and the user
 * is only told so (once per start). Update checks run only when the network and storage rules allow them.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly logger = inject(LoggerService);
  private readonly notificationService = inject(NotificationService);
  private readonly translocoService = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly authenticatedUser$ = toObservable(inject(AuthService).currentUser).pipe(
    filter((user) => user !== null)
  );

  readonly state = signal<AppUpdateState>('not-installed');
  /** Last installation refused by the service worker (network or storage), null when none since start. */
  readonly lastRefusal = signal<SwInstallRefusedMessage | null>(null);
  readonly runningVersion = signal<RunningVersion>({
    version: environment.version,
    gitHash: environment.gitHash,
    buildDateUtc: null
  });

  /** Download of a newer version, shown by the version status tag. */
  readonly updateDownload = signal<UpdateDownloadStatus>('none');
  /** Whether the last attempted check got an answer from the server; null until one is attempted. */
  readonly lastCheckSucceeded = signal<boolean | null>(null);
  /**
   * Date of the last successful check, manual or automatic, kept across restarts when the storage allows it
   * (RFC 9557); null when none was kept or the storage cannot be read.
   */
  readonly lastSuccessfulCheck = signal<string | null>(this.readLastSuccessfulCheck());
  /** Whether the network rule prevented the last check from running. */
  readonly checkDeferredByNetwork = signal(false);

  private workbox: Workbox | null = null;
  private reRegistration: Promise<void> | null = null;
  private lastMeasurement: { mbps: number; at: number } | null = null;
  private started = false;
  private waitingNotified = false;
  private storageNotified = false;

  /** Starts the service worker lifecycle; safe to call once at startup without awaiting it. */
  async start(): Promise<void> {
    if (this.started) {
      return;
    }
    this.started = true;
    if (!('serviceWorker' in navigator)) {
      this.state.set('unsupported');
      this.logger.info(`${APP_UPDATE_LOG_PREFIX} service workers are not supported: updates are disabled`);
      return;
    }
    const container = navigator.serviceWorker;
    const onMessage = (event: MessageEvent): void => this.handleServiceWorkerMessage(event.data);
    container.addEventListener('message', onMessage);
    this.destroyRef.onDestroy(() => container.removeEventListener('message', onMessage));
    container.startMessages();
    void this.loadBuildDate();

    try {
      const existing = await container.getRegistration();
      this.state.set(stateFromRegistration(existing));
      this.logger.info(`${APP_UPDATE_LOG_PREFIX} initial state: ${this.state()}`);
      if (!existing) {
        // The very first download only starts for an authenticated user (files would be the login page otherwise).
        this.logger.info(`${APP_UPDATE_LOG_PREFIX} no service worker installed: waiting for an authenticated user`);
        await firstValueFrom(this.authenticatedUser$);
      }
      await this.register();
      this.listenForCheckTriggers();
    } catch (error) {
      this.logger.error(`${APP_UPDATE_LOG_PREFIX} service worker registration failed`, error);
    }
  }

  /**
   * Asks the browser to look for a new version when the network and storage rules allow it.
   *
   * @returns the decision; the update itself is downloaded and verified in the background by the service worker.
   * An allowed check can still fail (server unreachable, no service worker): read `lastCheckSucceeded`.
   */
  async checkForUpdate(): Promise<UpdateCheckDecision> {
    const measuredMbps = await this.measureNetwork(false);
    const decision = evaluateUpdateCheck(this.connection(), await this.estimateStorage(), measuredMbps);
    const downlink = this.connection()?.downlink;
    const measuredLabel = measuredMbps === null ? 'not measured' : `${measuredMbps.toFixed(1)} Mbps`;
    const isdownlinkSufficient = downlink! >= BACKGROUND_DOWNLOAD_MIN_DOWNLINK_MBPS ? 'sufficient' : 'insufficient';
    this.logger.info(
      `${APP_UPDATE_LOG_PREFIX} network downlink is ${isdownlinkSufficient}, ` +
        `measured ${measuredLabel} ` +
        `(minimum ${BACKGROUND_DOWNLOAD_MIN_DOWNLINK_MBPS} Mbps)`
    );
    this.checkDeferredByNetwork.set(decision.reason === 'deferred-network');
    if (!decision.allowed) {
      // A slow network leaves the last outcome as is: the page reports it next to the check button.
      if (decision.reason === 'storage-insufficient') {
        this.lastCheckSucceeded.set(false);
      }
      this.logger.info(`${APP_UPDATE_LOG_PREFIX} update check deferred (${decision.reason})`);
      return decision;
    }
    this.logger.info(`${APP_UPDATE_LOG_PREFIX} update check allowed: checking for a new version`);
    let succeeded = false;
    if (this.workbox) {
      try {
        // A refused first install makes the browser drop the registration, leaving this.workbox stale.
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          await this.workbox.update();
          // Nothing to install: a version reported earlier is no longer published.
          if (!registration.installing && !registration.waiting) {
            this.updateDownload.set('none');
          }
        } else {
          this.logger.info(`${APP_UPDATE_LOG_PREFIX} registration dropped by the browser: registering again`);
          await this.reRegister();
        }
        succeeded = true;
        this.logger.info(`${APP_UPDATE_LOG_PREFIX} update check finished`);
      } catch (error: unknown) {
        this.logger.warn(`${APP_UPDATE_LOG_PREFIX} update check failed`, error);
      }
    }
    this.recordCheckOutcome(succeeded);
    return decision;
  }

  /**
   * Current network and storage measurements ("Version / MAJ" page).
   *
   * @remarks
   * The network value is the one the update rule uses (best of the browser estimate and the measured throughput),
   * not the raw browser estimate. A measurement taken moments ago by an update check is reused.
   */
  async readDiagnostics(): Promise<UpdateDiagnostics> {
    const measuredMbps = await this.measureNetwork(true);
    const { downlinkMbps } = evaluateBackgroundDownload(this.connection(), undefined, measuredMbps);
    const estimate = await this.estimateStorage();
    return {
      // Round to one decimal place for display; keep null when no measurement is available
      downlinkMbps: downlinkMbps === null ? null : Math.round(downlinkMbps * 10) / 10,
      thresholdMbps: BACKGROUND_DOWNLOAD_MIN_DOWNLINK_MBPS,
      usageBytes: estimate?.usage ?? null,
      quotaBytes: estimate?.quota ?? null
    };
  }

  /** Read while the service is built, which happens at startup: a denied storage must not abort the bootstrap. */
  private readLastSuccessfulCheck(): string | null {
    try {
      return localStorage.getItem(LAST_SUCCESSFUL_CHECK_STORAGE_KEY);
    } catch (error) {
      this.logger.warn(`${APP_UPDATE_LOG_PREFIX} could not read the last successful check date`, error);
      return null;
    }
  }

  private recordCheckOutcome(succeeded: boolean): void {
    this.lastCheckSucceeded.set(succeeded);
    if (!succeeded) {
      return;
    }
    const now = nowRfc9557();
    this.lastSuccessfulCheck.set(now);
    try {
      localStorage.setItem(LAST_SUCCESSFUL_CHECK_STORAGE_KEY, now);
    } catch (error) {
      // Best effort: a full or blocked storage must not turn a successful check into a rejected one.
      this.logger.warn(`${APP_UPDATE_LOG_PREFIX} could not persist the last successful check date`, error);
    }
  }

  /** Follows the installation of a newer version, i.e. one installing next to an active one. */
  private watchUpdate(registration: ServiceWorkerRegistration): void {
    const worker = registration.installing;
    if (!worker || !registration.active) {
      return;
    }
    this.updateDownload.set('downloading');
    worker.addEventListener('statechange', () => {
      // Workbox does not report a worker which was already installing when the page registered.
      if (worker.state === 'installed') {
        this.onUpdateWaiting();
      } else if (worker.state === 'redundant' && this.updateDownload() === 'downloading') {
        this.updateDownload.set(navigator.onLine ? 'failed' : 'waiting-network');
      }
    });
  }

  private reRegister(): Promise<void> {
    this.reRegistration ??= this.register().finally(() => {
      this.reRegistration = null;
    });
    return this.reRegistration;
  }

  private async register(): Promise<void> {
    const workbox = new Workbox(SERVICE_WORKER_URL);
    workbox.addEventListener('waiting', () => this.onUpdateWaiting());
    workbox.addEventListener('installed', (event) => {
      this.logger.info(
        `${APP_UPDATE_LOG_PREFIX} download finished: ${event.isUpdate ? 'new version' : 'first installation'} installed`
      );
      if (!event.isUpdate) {
        this.state.set('ready-offline');
      }
    });
    workbox.addEventListener('activated', (event) => {
      this.logger.info(
        `${APP_UPDATE_LOG_PREFIX} ${event.isUpdate ? 'update' : 'first installation'} activated: running ` +
          this.describeRunningVersion()
      );
      if (!event.isUpdate) {
        this.state.set('ready-offline');
      }
    });
    workbox.addEventListener('redundant', (event) => {
      this.logger.warn(`${APP_UPDATE_LOG_PREFIX} service worker became redundant (installation failed or superseded)`);
      // Only leaves 'installing': a refusal state set by the service worker message must survive.
      if (this.state() === 'installing') {
        this.state.set(event.isUpdate ? 'ready-offline' : 'not-installed');
      }
    });
    this.workbox = workbox;
    this.logger.info(`${APP_UPDATE_LOG_PREFIX} registering the service worker`);
    const registration = await workbox.register();
    if (this.state() !== 'update-waiting') {
      this.state.set(stateFromRegistration(registration));
    }
    if (registration) {
      this.watchUpdate(registration);
    }
    registration?.addEventListener('updatefound', () => {
      this.watchUpdate(registration);
      if (registration.active) {
        this.logger.info(`${APP_UPDATE_LOG_PREFIX} new version available`);
        void this.logAvailableVersion();
      } else {
        this.logger.info(`${APP_UPDATE_LOG_PREFIX} first installation started`);
      }
      if (this.state() === 'not-installed' || this.state() === 'deferred-network') {
        this.state.set('installing');
      }
    });
  }

  private listenForCheckTriggers(): void {
    const connection = this.connection() as (NetworkConnectionLike & EventTarget) | undefined;
    const check = (): void => void this.checkForUpdate();
    connection?.addEventListener?.('change', check);
    globalThis.addEventListener('online', check);
    const intervalId = setInterval(check, UPDATE_CHECK_INTERVAL_MS);
    this.destroyRef.onDestroy(() => {
      connection?.removeEventListener?.('change', check);
      globalThis.removeEventListener('online', check);
      clearInterval(intervalId);
    });
    check();
  }

  private onUpdateWaiting(): void {
    this.state.set('update-waiting');
    this.updateDownload.set('none');
    if (this.waitingNotified) {
      return;
    }
    this.waitingNotified = true;
    this.logger.info(`${APP_UPDATE_LOG_PREFIX} update downloaded: waiting for restart (close every window of the app)`);
    this.notificationService.info(
      this.translocoService.translate(APP_UPDATE_I18N.updateWaitingDetail, { appName: environment.appName }),
      this.translocoService.translate(APP_UPDATE_I18N.updateWaitingSummary)
    );
  }

  private handleServiceWorkerMessage(data: unknown): void {
    if (isSwLogMessage(data)) {
      this.logger[data.level](`${APP_UPDATE_LOG_PREFIX}[sw] ${data.message}`);
      return;
    }
    if (!isSwInstallRefusedMessage(data)) {
      return;
    }
    this.lastRefusal.set(data);
    this.logger.warn(
      `${APP_UPDATE_LOG_PREFIX} installation refused: ${data.reason} (downlink ${data.downlinkMbps ?? 'unknown'} Mbps, ` +
        `required ${data.requiredBytes ?? 'n/a'} bytes, free ${data.freeBytes ?? 'n/a'} bytes)`
    );
    this.state.set(stateAfterRefusal(this.state(), data));
    // An installed app keeps its state when refused: what was refused is a newer version.
    if (this.state() === 'ready-offline' || this.state() === 'update-waiting') {
      this.updateDownload.set(updateDownloadAfterRefusal(data.reason));
    }
    if (data.reason === 'storage-insufficient' && !this.storageNotified) {
      this.storageNotified = true;
      this.notificationService.warning(
        this.translocoService.translate(APP_UPDATE_I18N.storageInsufficientDetail),
        this.translocoService.translate(APP_UPDATE_I18N.storageInsufficientSummary)
      );
    }
  }

  private async loadBuildDate(): Promise<void> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), VERSION_FILE_TIMEOUT_MS);
    try {
      const response = await fetch(VERSION_FILE_URL, { cache: 'no-store', signal: controller.signal });
      const file = response.ok ? ((await response.json()) as VersionFile) : null;
      const buildDateUtc = buildDateForRunningVersion(file, this.runningVersion().gitHash);
      this.runningVersion.update((current) => ({ ...current, buildDateUtc }));
      this.logger.info(`${APP_UPDATE_LOG_PREFIX} running ${this.describeRunningVersion()}`);
    } catch (error) {
      this.logger.info(`${APP_UPDATE_LOG_PREFIX} version.json unavailable`, error);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /** Logs the version published on the server, read-only (`version.json` is not cached by the service worker). */
  private async logAvailableVersion(): Promise<void> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), VERSION_FILE_TIMEOUT_MS);
    try {
      const response = await fetch(VERSION_FILE_URL, { cache: 'no-store', signal: controller.signal });
      const file = response.ok ? ((await response.json()) as VersionFile) : null;
      this.logger.info(
        `${APP_UPDATE_LOG_PREFIX} new version available: v${file?.version ?? 'unknown'} hash ${file?.git_hash ?? 'unknown'} ` +
          `built ${file?.build_datetime_utc ?? 'unknown'}`
      );
    } catch {
      this.logger.info(`${APP_UPDATE_LOG_PREFIX} new version details unavailable (version.json unreachable)`);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private describeRunningVersion(): string {
    const { version, gitHash, buildDateUtc } = this.runningVersion();
    return `v${version} hash ${gitHash} built ${buildDateUtc ?? 'unknown'}`;
  }

  /**
   * Measures the throughput when the browser estimate alone would refuse the download, and remembers the result.
   *
   * @param reuseRecent - reuse a measurement younger than `THROUGHPUT_MEASUREMENT_REUSE_MS` (display only: an
   * update check always measures again, the network may have changed).
   */
  private async measureNetwork(reuseRecent: boolean): Promise<number | null> {
    const recent = this.lastMeasurement;
    if (reuseRecent && recent && Date.now() - recent.at < THROUGHPUT_MEASUREMENT_REUSE_MS) {
      return recent.mbps;
    }
    const mbps = await measureIfNeeded(
      this.connection(),
      () => this.measureThroughput(),
      undefined,
      (message) => this.logger.info(`${APP_UPDATE_LOG_PREFIX} ${message}`)
    );
    this.lastMeasurement = mbps === null ? null : { mbps, at: Date.now() };
    return mbps;
  }

  /** Active throughput probe on the service worker script (the file the browser downloads to check for an update). */
  private measureThroughput(): Promise<number | null> {
    return measureThroughputMbps({ fetchFn: (url, init) => fetch(url, init), url: SERVICE_WORKER_URL });
  }

  private connection(): NetworkConnectionLike | undefined {
    return (navigator as Navigator & { connection?: NetworkConnectionLike }).connection;
  }

  private async estimateStorage(): Promise<{ usage?: number; quota?: number } | undefined> {
    return navigator.storage?.estimate ? navigator.storage.estimate().catch(() => undefined) : undefined;
  }
}
