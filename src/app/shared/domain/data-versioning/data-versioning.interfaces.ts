/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { Study } from '@shared/domain/models/study.model';
import type { STELLAR_STUDY_FORMAT } from './data-versioning.constantes';

/** Untyped JSON object: migrations work on raw data, never on the typed domain model. */
export type RawRecord = Record<string, unknown>;

/**
 * One step of the data model history, from version `toVersion - 1` to `toVersion`.
 *
 * @remarks
 * Migrations are pure (return a new object, never mutate their input) and idempotent: a value is moved or converted
 * only when its source key is present, so running a step twice gives the same result.
 */
export interface DataMigration {
  /** Data model version produced by this step. */
  toVersion: number;
  /** Short human-readable summary of what the step changes. */
  description: string;
  /** Migrates the study-level fields of a raw study (its `sections` are handled by `migrateSection`). */
  migrateStudy?: (raw: RawRecord) => RawRecord;
  /** Migrates a raw section, whether it comes from a study or from a standalone `.stsec` file. */
  migrateSection?: (raw: RawRecord) => RawRecord;
  /** Transloco key of a notice to show to the user when this step was applied to an imported file. */
  noticeKey?: string;
}

/** Migrated data with the notices collected from the applied steps. */
export interface MigrationResult<T> {
  data: T;
  /** Transloco keys of the `DataMigration.noticeKey` of the applied steps, without duplicates. */
  noticeKeys: string[];
}

/** Message to show to the user once a file has been imported, as a Transloco key. */
export interface VersionedImportNotice {
  severity: 'info' | 'warning';
  /** Transloco key of the message. */
  key: string;
  /** Transloco interpolation parameters. */
  params?: Record<string, unknown>;
}

/** Raw data brought to the current data model, with the data version to stamp on it and the notices to show. */
export interface VersionedImportResult {
  data: RawRecord;
  /** `DATA_MODEL_VERSION`, or the file version for a newer file (so that a re-export never downgrades it). */
  dataVersion: number;
  notices: VersionedImportNotice[];
}

/** Format-specific steps used by `migrateByVersionClass`. */
export interface VersionedImportSteps {
  /** Upgrades a legacy file (see the isolated `legacy` folder). */
  upgradeLegacy: (raw: RawRecord) => RawRecord;
  /** Transloco key of the notice shown when a legacy file was upgraded. */
  legacyNoticeKey: string;
  /** Applies the migration steps from the file version (`migrateStudyData` or `migrateSectionData`). */
  migrate: (raw: RawRecord, fromVersion: number) => MigrationResult<RawRecord>;
}

/**
 * How a file version relates to this application:
 * - `legacy`: older than the baseline, or not a valid version, handled by the isolated legacy upgrade;
 * - `supported`: between the baseline and `DATA_MODEL_VERSION`, migrated step by step;
 * - `newer`: written by a more recent application, imported without migration.
 */
export type DataVersionClass = 'legacy' | 'supported' | 'newer';

/** Versioned envelope of a study file (`.clst` is its base64 encoding, `.stsd` its raw JSON). */
export interface StellarStudyEnvelope {
  format: typeof STELLAR_STUDY_FORMAT;
  /** Data model version of the content, never below the `data_version` of the exported records. */
  version: number;
  /** Version of the application that wrote the file. */
  app_version: string;
  study: Study;
}
