/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import type { RawRecord } from '../../data-versioning.interfaces';
import sectionLegacyRaw from './section-legacy-raw.json';
import sectionLegacyStsecV1 from './section-legacy-stsec-v1.json';
import studyLegacyPreV9 from './study-legacy-pre-v9.json';
import studyLegacyV10 from './study-legacy-v10.json';
import studyLegacyV9 from './study-legacy-v9.json';

/**
 * Synthetic files written before the data model was versioned (bare studies, raw sections, `.stsec` version 1).
 * Part of the legacy support: removed together with `src/app/shared/domain/data-versioning/legacy`.
 */
export const LEGACY_STUDY_FIXTURES: Readonly<Record<'preV9' | 'v9' | 'v10', RawRecord>> = {
  preV9: studyLegacyPreV9,
  v9: studyLegacyV9,
  v10: studyLegacyV10
};

export const LEGACY_SECTION_FIXTURES: Readonly<Record<'raw' | 'stsecV1', RawRecord>> = {
  raw: sectionLegacyRaw,
  stsecV1: sectionLegacyStsecV1
};
