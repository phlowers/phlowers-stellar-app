import { APP_UPDATE_I18N } from '@services/app-update/app-update.constantes';
import { UpdateCheckDecision } from '@services/app-update/app-update.interfaces';
import { InstallRefusalReason } from '@services/app-update/sw-messages.interfaces';
import { BYTES_PER_MEGABYTE } from '@shared/constants/byte-units.constantes';
import { REFUSAL_REASON_I18N_KEYS } from './admin.constantes';
import { VersionStatus, VersionStatusInput } from './admin.interfaces';

/**
 * i18n key of the toast shown after the "check for updates" button, or null when the page itself reports the outcome:
 * the slow network message under the button, or the version status tag after a failed check.
 */
export function checkResultKey(decision: UpdateCheckDecision, succeeded: boolean): string | null {
  if (decision.allowed) {
    return succeeded ? APP_UPDATE_I18N.checkStarted : null;
  }
  return decision.reason === 'storage-insufficient' ? APP_UPDATE_I18N.storageInsufficientDetail : null;
}

/**
 * Status of the running version, or null while no check has answered. A newer version already known wins over a
 * failed check or a lost connection: downloaded first, then waiting for the network, then downloading.
 */
export function versionStatus({
  appState,
  download,
  online,
  lastCheckSucceeded
}: VersionStatusInput): VersionStatus | null {
  if (appState === 'update-waiting') {
    return 'ready-to-restart';
  }
  if (download === 'waiting-network' || (download === 'downloading' && !online)) {
    return 'waiting-network';
  }
  if (download === 'downloading') {
    return 'downloading';
  }
  if (download === 'failed' || !online || lastCheckSucceeded === false) {
    return 'unverifiable';
  }
  return lastCheckSucceeded ? 'up-to-date' : null;
}

/** One decimal, in megabytes (1 MB = 1024 x 1024 bytes); null when unknown. */
export function toMegabytes(bytes: number | null): string | null {
  return bytes === null ? null : (bytes / BYTES_PER_MEGABYTE).toFixed(1);
}

/** i18n key explaining why the last update download was postponed. */
export function refusalReasonKey(reason: InstallRefusalReason): string {
  return REFUSAL_REASON_I18N_KEYS[reason];
}
