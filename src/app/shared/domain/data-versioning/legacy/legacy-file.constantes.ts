/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Transloco key of the notice shown when a legacy file was upgraded on import (its geolocation is dropped). */
export const LEGACY_FILE_NOTICE_KEY = 'common.legacy-file-notice';

/** A section key renamed by a past Dexie upgrade. */
export type LegacyRename = readonly [from: string, to: string];

/** Section keys that only exist in files written before the Dexie V9 renames. */
export const PRE_V9_MARKER_KEYS: readonly string[] = ['lit_code', 'lit_name'];

/**
 * Section keys that only exist in files written between the Dexie V9 and V10 renames. `link_name` alone is ambiguous
 * (before V9 it held the liaison identifier, from V9 on it is the liaison address) and is read as V9. `branch_name`
 * is renamed `branch_adr` by V10 only, so it marks a V9 file even when no other obsolete key is present.
 */
export const V9_MARKER_KEYS: readonly string[] = [
  'link_name',
  'link_code',
  'branch_code',
  'branch_name',
  'cm_adr',
  'gmr_adr',
  'eel_adr',
  'cm_idr',
  'gmr_idr',
  'eel_idr'
];

/**
 * Dexie V9 renames, in order. `link_name` held LIAISON_IDR (a mapping bug fixed by SIG.144); it becomes `link_idr`
 * with the V10 renames.
 */
export const V9_RENAMES: readonly LegacyRename[] = [
  ['lit_code', 'lit_idr'],
  ['lit_name', 'lit_adr'],
  ['branch_idr', 'branch_code'],
  ['link_name', 'link_code']
];

/** Dexie V10 renames to the final CM/GMR/EEL + LIAISON/BRANCHE nomenclature, in order. */
export const V10_RENAMES: readonly LegacyRename[] = [
  ['link_code', 'link_idr'],
  ['link_name', 'link_adr'],
  ['branch_code', 'branch_idr'],
  ['branch_name', 'branch_adr'],
  ['cm_adr', 'cm_designation'],
  ['gmr_adr', 'gmr_designation'],
  ['eel_adr', 'eel_designation']
];

/** Section keys removed by Dexie V10 (never-populated identifiers and deprecated name arrays). */
export const V10_REMOVED_KEYS: readonly string[] = [
  'cm_idr',
  'gmr_idr',
  'eel_idr',
  'maintenance_center_names',
  'regional_maintenance_center_names'
];
