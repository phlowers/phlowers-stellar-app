import {
  AppUpdateState,
  OfflineStatusKind,
  UpdateCheckDecision,
  UpdateDownloadStatus,
  VersionFile
} from './app-update.interfaces';
import { APP_CACHE_NAME_PREFIXES, OFFLINE_STATUS_KIND_BY_STATE } from './app-update.constantes';
import { evaluateBackgroundDownload } from './network-rule.helpers';
import { NetworkConnectionLike } from './network-rule.interfaces';
import { USER_DATA_STORAGE_RESERVE_BYTES } from './storage-rule.constantes';
import { evaluateStorageForInstall } from './storage-rule.helpers';
import { SW_INSTALL_REFUSED_MESSAGE_TYPE, SW_LOG_MESSAGE_TYPE } from './sw-messages.constantes';
import { InstallRefusalReason, SwInstallRefusedMessage, SwLogMessage } from './sw-messages.interfaces';

/**
 * Decides whether the page may ask the browser to check for an update.
 *
 * @remarks
 * The page does not know the update size: the storage rule only requires the user data reserve to be free;
 * the service worker re-checks with the exact delta before downloading anything.
 */
export function evaluateUpdateCheck(
  connection: NetworkConnectionLike | undefined,
  estimate: { usage?: number; quota?: number } | undefined,
  measuredMbps: number | null = null
): UpdateCheckDecision {
  if (!evaluateBackgroundDownload(connection, undefined, measuredMbps).allowed) {
    return { allowed: false, reason: 'deferred-network' };
  }
  const storage = evaluateStorageForInstall({
    missingBytes: 0,
    usageBytes: estimate?.usage,
    quotaBytes: estimate?.quota,
    reserveBytes: USER_DATA_STORAGE_RESERVE_BYTES
  });
  return storage.allowed ? { allowed: true, reason: null } : { allowed: false, reason: 'storage-insufficient' };
}

/** State of an existing registration, before any lifecycle event. */
export function stateFromRegistration(
  registration: Pick<ServiceWorkerRegistration, 'active' | 'waiting' | 'installing'> | undefined
): AppUpdateState {
  if (registration?.waiting) {
    return 'update-waiting';
  }
  if (registration?.active) {
    return 'ready-offline';
  }
  if (registration?.installing) {
    return 'installing';
  }
  return 'not-installed';
}

/** State after an installation refusal: a ready app stays ready (the refusal only concerns the update). */
export function stateAfterRefusal(current: AppUpdateState, message: SwInstallRefusedMessage): AppUpdateState {
  if (current === 'ready-offline' || current === 'update-waiting') {
    return current;
  }
  return message.reason === 'storage-insufficient' ? 'storage-insufficient' : 'deferred-network';
}

/** Where the download of a newer version stands after the service worker refused it. */
export function updateDownloadAfterRefusal(reason: InstallRefusalReason): UpdateDownloadStatus {
  return reason === 'storage-insufficient' ? 'failed' : 'waiting-network';
}

export function isSwLogMessage(data: unknown): data is SwLogMessage {
  const message = data as Partial<SwLogMessage> | null;
  return typeof message === 'object' && message !== null && message.type === SW_LOG_MESSAGE_TYPE;
}

export function isSwInstallRefusedMessage(data: unknown): data is SwInstallRefusedMessage {
  const message = data as Partial<SwInstallRefusedMessage> | null;
  return typeof message === 'object' && message !== null && message.type === SW_INSTALL_REFUSED_MESSAGE_TYPE;
}

/** The server `/version.json` may describe a newer deployment: its date only applies to the same build. */
export function buildDateForRunningVersion(file: VersionFile | null, runningGitHash: string): string | null {
  if (!file?.build_datetime_utc || file.git_hash !== runningGitHash) {
    return null;
  }
  return file.build_datetime_utc;
}

export function offlineStatusKind(state: AppUpdateState): OfflineStatusKind {
  return OFFLINE_STATUS_KIND_BY_STATE[state];
}

/** Cache Storage entries owned by the application (precache, catalogs, previous update system). */
export function isAppCacheName(name: string): boolean {
  return APP_CACHE_NAME_PREFIXES.some((prefix) => name.startsWith(prefix));
}
