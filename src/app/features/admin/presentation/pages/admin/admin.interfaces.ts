import { AppUpdateState, UpdateDownloadStatus } from '@services/app-update/app-update.interfaces';
import { PossibleIconNames } from '@shared/model/icon.model';
import { TagColor } from '@shared/model/tags.model';

/** State of the running version compared to the one published online, shown by the tag next to the version. */
export type VersionStatus = 'up-to-date' | 'downloading' | 'ready-to-restart' | 'waiting-network' | 'unverifiable';

export interface VersionStatusInput {
  appState: AppUpdateState;
  download: UpdateDownloadStatus;
  online: boolean;
  /** Null until a check is attempted. */
  lastCheckSucceeded: boolean | null;
}

/** Look of the `app-tag` of a version status. */
export interface VersionStatusTag {
  labelKey: string;
  icon: PossibleIconNames;
  type: TagColor;
  filled: boolean;
}

/** Actions of the administrator settings which delete something. */
export type DataAction = 'delete-studies' | 'reset-database' | 'reset-app';

export interface DataActionFeedback {
  successDetailKey: string;
  successSummaryKey: string;
  /** Technical message logged when the action fails. */
  failureLog: string;
}
