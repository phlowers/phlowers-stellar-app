import { InstallRefusalReason } from '@services/app-update/sw-messages.interfaces';
import { DataAction, DataActionFeedback, VersionStatus, VersionStatusTag } from './admin.interfaces';

/** i18n key of each refusal reason; the network and storage reasons reuse the shared `common.*` texts. */
export const REFUSAL_REASON_I18N_KEYS: Record<InstallRefusalReason, string> = {
  'api-unavailable': 'common.network-speed-unknown-label',
  'downlink-unknown': 'common.network-speed-unknown-label',
  'downlink-below-threshold': 'common.network-too-slow-label',
  'save-data': 'admin.refusal.save-data',
  'storage-insufficient': 'common.storage-insufficient-label'
};

export const VERSION_STATUS_TAGS: Record<VersionStatus, VersionStatusTag> = {
  'up-to-date': { labelKey: 'admin.version-status.up-to-date', icon: 'check', type: 'success', filled: true },
  downloading: { labelKey: 'admin.version-status.downloading', icon: 'downloading', type: 'success', filled: true },
  'ready-to-restart': {
    labelKey: 'admin.version-status.ready-to-restart',
    icon: 'arrow_circle_up',
    type: 'tertiary',
    filled: true
  },
  'waiting-network': {
    labelKey: 'admin.version-status.waiting-network',
    icon: 'network_check',
    type: 'warning',
    filled: false
  },
  unverifiable: { labelKey: 'admin.version-status.unverifiable', icon: 'cloud_off', type: 'neutral', filled: false }
};

export const DATA_ACTION_FEEDBACK: Record<DataAction, DataActionFeedback> = {
  'delete-studies': {
    successDetailKey: 'admin.delete-studies-detail',
    successSummaryKey: 'admin.delete-studies-summary',
    failureLog: 'Failed to delete all studies'
  },
  'reset-database': {
    successDetailKey: 'admin.reset-database-detail',
    successSummaryKey: 'admin.reset-database-summary',
    failureLog: 'Failed to reset database'
  },
  'reset-app': {
    successDetailKey: 'admin.reset-app-detail',
    successSummaryKey: 'admin.reset-app-summary',
    failureLog: 'Failed to reset the app'
  }
};

/** Delay leaving the success message readable before the page reloads after an application reset. */
export const RESET_APP_RELOAD_DELAY_MS = 2000;
