/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { DataMigration } from './data-versioning.interfaces';

/**
 * Ordered data migrations, shared by the file imports and the future Dexie `upgrade()` callbacks.
 *
 * @remarks
 * Empty at the baseline (`BASELINE_DATA_MODEL_VERSION`): the data model has not changed since. To change the model:
 * 1. increment `DATA_MODEL_VERSION`;
 * 2. append a `DataMigration` with `toVersion` = the new version (the list must stay sorted by `toVersion` and cover
 *    every version from `BASELINE_DATA_MODEL_VERSION + 1` to `DATA_MODEL_VERSION` exactly once);
 * 3. write it as a pure and idempotent function of the raw JSON (`renameKey`, `mapRawSections`, ... help);
 * 4. add a fixture for the new version and its expected migrated output.
 */
export const DATA_MIGRATIONS: readonly DataMigration[] = [];
