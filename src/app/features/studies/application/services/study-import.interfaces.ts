/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { Study } from '@shared/domain';
import type { RawRecord } from '@shared/domain/data-versioning';

/** Content of a parsed `.clst` / `.stsd` file, with or without the versioned envelope. */
export interface UnwrappedStudyFile {
  /** Raw study JSON (the envelope `study`, or the whole file when there is no envelope). */
  study: RawRecord;
  /** Envelope `version` (a positive integer, validated by `unwrapStudyFile`); `undefined` without envelope. */
  version: number | undefined;
  /** `false` for a file written before the envelope existed. */
  isEnvelope: boolean;
}

/** Message to show to the user once a study file has been imported. */
export interface StudyImportNotice {
  severity: 'info' | 'warning';
  /** Transloco key of the message. */
  key: string;
  /** Transloco interpolation parameters. */
  params?: Record<string, unknown>;
}

/** A study file read, migrated and normalized, ready to be persisted. */
export interface MigratedStudyFile {
  study: Study;
  notices: StudyImportNotice[];
}
