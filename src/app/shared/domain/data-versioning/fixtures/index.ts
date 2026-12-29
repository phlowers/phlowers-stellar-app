/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { RawRecord } from '../data-versioning.interfaces';
import sectionV2 from './section-v2.json';
import studyNewer from './study-newer.json';
import studyV2 from './study-v2.json';

/**
 * One fixture per data model version, from `BASELINE_DATA_MODEL_VERSION` to `DATA_MODEL_VERSION`: `studyFile` is a
 * study envelope (`.stsd` content) holding the section of `sectionFile` (`.stsec` content).
 *
 * When `DATA_MODEL_VERSION` is incremented, add the files as written by the application at that version: the
 * guard test of `data-versioning.helpers.spec.ts` fails until the key exists, and the import specs then check that
 * every fixture is migrated to the current model. The files written by versions before the baseline live in
 * `./legacy` and are intentionally not listed here.
 */
export const FIXTURES_BY_VERSION: Readonly<Record<number, { studyFile: RawRecord; sectionFile: RawRecord }>> = {
  2: {
    studyFile: { ...studyV2, study: { ...studyV2.study, sections: [sectionV2] } },
    sectionFile: { format: 'stellar-section', version: 2, app_version: '0.0.0-fixture', section: sectionV2 }
  }
};

/** File written by a hypothetical newer application (`version: 99`), unknown fields included. */
export const NEWER_STUDY_FIXTURE: RawRecord = studyNewer;
