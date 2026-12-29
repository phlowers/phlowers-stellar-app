/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  BASELINE_DATA_MODEL_VERSION,
  DATA_MODEL_VERSION,
  DATA_VERSIONING_I18N_KEYS
} from './data-versioning.constantes';
import { DATA_MIGRATIONS } from './data-migrations.constantes';
import type {
  DataMigration,
  DataVersionClass,
  MigrationResult,
  RawRecord,
  VersionedImportResult,
  VersionedImportSteps
} from './data-versioning.interfaces';

/** Whether `value` is a plain JSON object (not `null`, not an array). */
export const isRawRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether `value` is a usable data model version: a positive integer. */
export const isDataVersion = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

/**
 * Classifies the version found in a file.
 *
 * @param version - Raw `version` (or `data_version`) read from the file, possibly missing or malformed
 * @returns `'legacy'` for a missing, non-integer or pre-baseline version, `'newer'` above `DATA_MODEL_VERSION`,
 * `'supported'` otherwise
 */
export const classifyDataVersion = (version: unknown): DataVersionClass => {
  if (!isDataVersion(version) || version < BASELINE_DATA_MODEL_VERSION) return 'legacy';
  return version > DATA_MODEL_VERSION ? 'newer' : 'supported';
};

/**
 * Brings the raw content of an imported file (study or section) to the current data model according to the class of
 * its version (`classifyDataVersion`):
 * - legacy (no or invalid version, or below the baseline): `steps.upgradeLegacy` (which brings the file to the
 *   baseline), then `steps.migrate` from `BASELINE_DATA_MODEL_VERSION`, so that a legacy file goes through every
 *   migration too; the legacy info notice comes first, then the notices of the applied steps; stamped with
 *   `DATA_MODEL_VERSION`;
 * - newer: no migration (unknown fields are kept), a warning notice, stamped with the file version;
 * - supported: `steps.migrate` from the file version, notices of the applied steps, stamped with `DATA_MODEL_VERSION`.
 *
 * @param raw - Raw study or section JSON
 * @param version - Version of the file; `undefined` when the file has no envelope
 * @param steps - Format-specific legacy upgrade and migration
 * @returns The migrated data, the data version to stamp on it and the notices to show once the import succeeded
 */
export const migrateByVersionClass = (
  raw: RawRecord,
  version: number | undefined,
  steps: VersionedImportSteps
): VersionedImportResult => {
  const versionClass = classifyDataVersion(version);
  if (versionClass === 'legacy' || !isDataVersion(version)) {
    const { data, noticeKeys } = steps.migrate(steps.upgradeLegacy(raw), BASELINE_DATA_MODEL_VERSION);
    return {
      data,
      dataVersion: DATA_MODEL_VERSION,
      notices: [steps.legacyNoticeKey, ...noticeKeys].map((key) => ({ severity: 'info', key }))
    };
  }
  if (versionClass === 'newer') {
    return {
      data: raw,
      dataVersion: version,
      notices: [
        {
          severity: 'warning',
          key: DATA_VERSIONING_I18N_KEYS.newerFileWarning,
          params: { version, maxVersion: DATA_MODEL_VERSION }
        }
      ]
    };
  }
  const { data, noticeKeys } = steps.migrate(raw, version);
  return {
    data,
    dataVersion: DATA_MODEL_VERSION,
    notices: noticeKeys.map((key) => ({ severity: 'info', key }))
  };
};

const stepsAfter = (fromVersion: number, migrations: readonly DataMigration[]): DataMigration[] =>
  migrations.filter((migration) => migration.toVersion > fromVersion);

const collectNoticeKeys = (steps: readonly DataMigration[]): string[] => [
  ...new Set(steps.flatMap((step) => (step.noticeKey ? [step.noticeKey] : [])))
];

/**
 * Applies the section migrations whose `toVersion` is above `fromVersion`, in order.
 *
 * @param raw - Raw section JSON
 * @param fromVersion - Data model version of the file
 * @param migrations - Migration list, `DATA_MIGRATIONS` by default (injectable for tests)
 * @returns The migrated section and the notice keys of the applied steps
 */
export const migrateSectionData = (
  raw: RawRecord,
  fromVersion: number,
  migrations: readonly DataMigration[] = DATA_MIGRATIONS
): MigrationResult<RawRecord> => {
  const steps = stepsAfter(fromVersion, migrations);
  const data = steps.reduce((section, step) => step.migrateSection?.(section) ?? section, raw);
  return { data, noticeKeys: collectNoticeKeys(steps) };
};

/**
 * Applies the study migrations whose `toVersion` is above `fromVersion`, in order. For each step, `migrateStudy` runs
 * first, then `migrateSection` on every element of `sections`, so a standalone section and a section inside a study
 * go through the same section steps. A section carrying its own `data_version` is migrated from that version instead
 * of `fromVersion`, so a section newer than `DATA_MODEL_VERSION` (e.g. imported from a recent `.stsec`) is left
 * untouched.
 *
 * @param raw - Raw study JSON
 * @param fromVersion - Data model version of the file (used for the sections without `data_version`)
 * @param migrations - Migration list, `DATA_MIGRATIONS` by default (injectable for tests)
 * @returns The migrated study and the notice keys of the applied steps
 */
export const migrateStudyData = (
  raw: RawRecord,
  fromVersion: number,
  migrations: readonly DataMigration[] = DATA_MIGRATIONS
): MigrationResult<RawRecord> => {
  const steps = stepsAfter(fromVersion, migrations);
  const data = steps.reduce((study, step) => {
    const migrated = step.migrateStudy?.(study) ?? study;
    const migrateSection = step.migrateSection;
    if (!migrateSection) return migrated;
    return mapRawSections(migrated, (section) => {
      const sectionVersion = isDataVersion(section['data_version']) ? section['data_version'] : fromVersion;
      return step.toVersion > sectionVersion ? migrateSection(section) : section;
    });
  }, raw);
  return { data, noticeKeys: collectNoticeKeys(steps) };
};

/**
 * Migrates a study read from the local database up to `DATA_MODEL_VERSION` and stamps `data_version` on it and on its
 * sections. A record without `data_version` is read as the baseline. A study stamped with a more recent version is
 * returned untouched, and so is the `data_version` of a section stamped with a more recent version (so that a later
 * export keeps its downgrade protection).
 *
 * @remarks
 * Meant for the future Dexie `upgrade()` callbacks, so that stored studies follow the same steps as imported files.
 */
export const migrateStoredStudy = (study: RawRecord): RawRecord => {
  const storedVersion = isDataVersion(study['data_version']) ? study['data_version'] : BASELINE_DATA_MODEL_VERSION;
  if (storedVersion > DATA_MODEL_VERSION) return study;

  const { data } = migrateStudyData(study, storedVersion);
  return mapRawSections({ ...data, data_version: DATA_MODEL_VERSION }, (section) =>
    isDataVersion(section['data_version']) && section['data_version'] > DATA_MODEL_VERSION
      ? section
      : { ...section, data_version: DATA_MODEL_VERSION }
  );
};

/**
 * Version to write in an export envelope, so that re-exporting never downgrades a record coming from a newer file.
 *
 * @param dataVersions - `data_version` of the exported records (missing values are ignored)
 * @returns The highest of `DATA_MODEL_VERSION` and the given versions
 */
export const resolveExportVersion = (...dataVersions: (number | undefined)[]): number =>
  Math.max(DATA_MODEL_VERSION, ...dataVersions.filter(isDataVersion));

/**
 * Renames `from` to `to` on a copy of `raw`. No-op when `from` is absent; never overwrites an existing `to` (the
 * obsolete `from` is then dropped), so the rename is idempotent.
 */
export const renameKey = (raw: RawRecord, from: string, to: string): RawRecord => {
  if (!(from in raw)) return raw;
  const { [from]: value, ...rest } = raw;
  return rest[to] === undefined ? { ...rest, [to]: value } : rest;
};

const mapRawArray = (raw: RawRecord, key: string, mapItem: (item: RawRecord) => RawRecord): RawRecord => {
  const items = raw[key];
  if (!Array.isArray(items)) return raw;
  return { ...raw, [key]: items.map((item) => (isRawRecord(item) ? mapItem(item) : item)) };
};

/** Applies `mapSection` to every object of `raw.sections`; returns `raw` when it is not an array. */
export const mapRawSections = (raw: RawRecord, mapSection: (section: RawRecord) => RawRecord): RawRecord =>
  mapRawArray(raw, 'sections', mapSection);

/** Applies `mapCharge` to every object of `section.charges`; returns `section` when it is not an array. */
export const mapRawCharges = (section: RawRecord, mapCharge: (charge: RawRecord) => RawRecord): RawRecord =>
  mapRawArray(section, 'charges', mapCharge);

/** Applies `mapMeasure` to every object of `section.field_measures`; returns `section` when it is not an array. */
export const mapRawFieldMeasures = (section: RawRecord, mapMeasure: (measure: RawRecord) => RawRecord): RawRecord =>
  mapRawArray(section, 'field_measures', mapMeasure);
