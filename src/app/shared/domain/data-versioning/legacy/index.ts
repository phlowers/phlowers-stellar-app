/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/**
 * Upgrade of legacy files (no envelope, raw `.json`, `.stsec` v1, envelope version below the baseline): the Dexie
 * V9 / V10 renames, then removal of the geolocation. This folder is the only place that knows the pre-baseline files.
 *
 * Removal procedure:
 * 1. delete this folder (`src/app/shared/domain/data-versioning/legacy`);
 * 2. delete the two call sites marked `// LEGACY-FILES: remove with src/app/shared/domain/data-versioning/legacy`
 *    (study import and section import);
 * 3. delete the Transloco key `common.legacy-file-notice` (`LEGACY_FILE_NOTICE_KEY`) in every language file;
 * 4. delete the legacy fixtures and specs.
 */

export * from './legacy-file.constantes';
export * from './legacy-file.helpers';
