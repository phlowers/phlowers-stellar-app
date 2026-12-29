/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { stripLocalization } from '@shared/domain/helpers/geopositioning.helpers';
import type { Section } from '@shared/domain/models/section.model';
import { isRawRecord, mapRawSections, renameKey } from '../data-versioning.helpers';
import type { RawRecord } from '../data-versioning.interfaces';
import {
  PRE_V9_MARKER_KEYS,
  V9_MARKER_KEYS,
  V9_RENAMES,
  V10_REMOVED_KEYS,
  V10_RENAMES,
  type LegacyRename
} from './legacy-file.constantes';

const hasAnyKey = (raw: RawRecord, keys: readonly string[]): boolean => keys.some((key) => key in raw);

const applyRenames = (raw: RawRecord, renames: readonly LegacyRename[]): RawRecord =>
  renames.reduce((current, [from, to]) => renameKey(current, from, to), raw);

const removeKeys = (raw: RawRecord, keys: readonly string[]): RawRecord =>
  Object.fromEntries(Object.entries(raw).filter(([key]) => !keys.includes(key)));

/**
 * Upgrades a section written before the versioned data model to the baseline shape.
 *
 * @remarks
 * Pure and idempotent. The Dexie epoch is guessed from the keys present: `lit_code` / `lit_name` mean pre-V9 (V9 then
 * V10 renames), a V9 marker means V9 (V10 renames only), otherwise the keys are already final and nothing is renamed.
 * A lone `link_name` is ambiguous and read as V9 (`link_name` becomes `link_adr`); the pre-V9 reading of that case
 * (`link_idr`) is deliberately not handled. The renames and removals are copied from the Dexie V9 / V10 upgrades.
 * The geolocation is always stripped, whatever the epoch (Dexie V11 reset it and old values are not converted).
 * Entries of `supports` that are not objects are dropped, as the normalization does.
 */
export const upgradeLegacySection = (raw: RawRecord): RawRecord => {
  const isPreV9 = hasAnyKey(raw, PRE_V9_MARKER_KEYS);
  const isV9OrOlder = isPreV9 || hasAnyKey(raw, V9_MARKER_KEYS);
  const afterV9 = isPreV9 ? applyRenames(raw, V9_RENAMES) : raw;
  const afterV10 = isV9OrOlder ? removeKeys(applyRenames(afterV9, V10_RENAMES), V10_REMOVED_KEYS) : afterV9;
  // stripLocalization would turn a non-object support into an object: drop it first, as the normalization does
  const supports = afterV10['supports'];
  const withValidSupports = Array.isArray(supports)
    ? { ...afterV10, supports: supports.filter(isRawRecord) }
    : afterV10;
  return stripLocalization(withValidSupports as unknown as Section) as unknown as RawRecord;
};

/** Applies `upgradeLegacySection` to every section of a raw study. */
export const upgradeLegacyStudy = (raw: RawRecord): RawRecord => mapRawSections(raw, upgradeLegacySection);
