/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/**
 * Version of the data model (shape and meaning of `Study` / `Section` JSON) written by this application.
 *
 * @remarks
 * Distinct from the Dexie schema version: a Dexie bump that only changes the catalog or the indexes does not change
 * this value. Increment it only when the JSON shape or the meaning of an existing field changes, and add the matching
 * `DataMigration` to `DATA_MIGRATIONS` in the same change.
 */
export const DATA_MODEL_VERSION = 2;

/**
 * Oldest data model version that is still migrated step by step. It is the shape of the Dexie V11 database; anything
 * older is a "legacy" file handled by the isolated legacy upgrade.
 */
export const BASELINE_DATA_MODEL_VERSION = 2;

/** Value of the `format` field of a study file envelope (`.clst` / `.stsd`). */
export const STELLAR_STUDY_FORMAT = 'stellar-study';

/**
 * Transloco keys of the notices shown when importing a study or a section file. The legacy notice lives with the
 * legacy upgrade (`LEGACY_FILE_NOTICE_KEY`) so that removing that folder removes it too.
 */
export const DATA_VERSIONING_I18N_KEYS = {
  newerFileWarning: 'common.newer-file-warning'
} as const;
