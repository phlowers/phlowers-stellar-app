/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Section, Study, Support } from '@shared/domain';
import { Charge, ChargeData } from '@shared/domain/models/charge.model';
import { FieldMeasure } from '@shared/domain/models/field-measure.model';
import { createEmptyStudy } from '@shared/domain/helpers/study.helpers';
import { createEmptySection, createEmptySupport } from '@shared/domain/helpers/sections.helpers';
import { createEmptyChargeData } from '@shared/domain/helpers/charge.helpers';
import { defaultClimaticCharge } from '@shared/domain/helpers/climate.helpers';
import { normalizeFieldMeasureDates } from '@shared/domain/helpers/field-measure.helpers';
import {
  FIELD_MEASURE_INPUT_DEFAULTS,
  initialFieldMeasureOutputs
} from '@shared/domain/helpers/field-measure.constantes';
import { isRawRecord } from './data-versioning.helpers';
import type { RawRecord } from './data-versioning.interfaces';

/*
 * Not re-exported by `index.ts`: this module depends on the domain factories (`createEmptySection`, …), which
 * themselves import `DATA_MODEL_VERSION` from the barrel. Import it by path.
 */

/** Section keys holding a list of objects: anything else becomes `[]`, non-object items are dropped. */
const SECTION_LIST_KEYS = [
  'supports',
  'charges',
  'field_measures',
  'initial_conditions',
  'obstacles',
  'floors',
  'cable_modifications',
  'cable_span_manipulations',
  'cable_support_manipulations'
] as const;

/** Keys of `ChargeData` holding a list. */
const CHARGE_DATA_LIST_KEYS = ['spanLoads', 'cableModifParams', 'supportManipParams', 'spanManipParams'] as const;

const toRecordList = (value: unknown): RawRecord[] => (Array.isArray(value) ? value.filter(isRawRecord) : []);

const normalizeChargeData = (rawData: unknown): ChargeData => {
  const data = isRawRecord(rawData) ? rawData : {};
  const lists = Object.fromEntries(
    CHARGE_DATA_LIST_KEYS.map((key) => [key, Array.isArray(data[key]) ? data[key] : []])
  );
  return {
    ...createEmptyChargeData(),
    ...data,
    ...lists,
    climate: { ...defaultClimaticCharge, ...(isRawRecord(data['climate']) ? data['climate'] : {}) }
  } as ChargeData;
};

const normalizeCharge = (rawCharge: RawRecord): Charge =>
  ({ ...rawCharge, data: normalizeChargeData(rawCharge['data']) }) as unknown as Charge;

const normalizeFieldMeasure = (rawMeasure: RawRecord): FieldMeasure =>
  normalizeFieldMeasureDates({
    ...FIELD_MEASURE_INPUT_DEFAULTS,
    ...rawMeasure,
    outputs: { ...initialFieldMeasureOutputs, ...(isRawRecord(rawMeasure['outputs']) ? rawMeasure['outputs'] : {}) }
  } as unknown as FieldMeasure);

const trimmedString = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * Completes a raw section (JSON read from a file, already migrated) with the defaults of the current data model.
 *
 * - Top-level fields missing from `raw` take the value of `createEmptySection()`; the `uuid` is trimmed and a new
 *   one is generated when empty. Fields unknown to this version are kept.
 * - The list fields (`supports`, `charges`, `field_measures`, `initial_conditions`, `obstacles`, `floors`,
 *   `cable_modifications`, `cable_span_manipulations`, `cable_support_manipulations`) are `[]` when not an array;
 *   items that are not objects are dropped.
 * - Each support takes the defaults of `createEmptySupport()`; each charge gets its `data` lists and `climate`
 *   completed; each field measure gets its input and `outputs` defaults, then its `date` / `time` / `season` revived
 *   by `normalizeFieldMeasureDates`.
 *
 * The result is not stamped with a data version: the caller sets `data_version` once the file version is known.
 *
 * @param raw - The raw section
 * @returns A section whose nested objects can be read without optional chaining
 */
export const normalizeImportedSection = (raw: RawRecord): Section => {
  const emptySection = createEmptySection();
  const lists = Object.fromEntries(SECTION_LIST_KEYS.map((key) => [key, toRecordList(raw[key])]));
  const supports = (lists['supports'] as RawRecord[]).map((support) => ({ ...createEmptySupport(), ...support }));
  return {
    ...emptySection,
    ...raw,
    ...lists,
    uuid: trimmedString(raw['uuid']) || emptySection.uuid,
    supports: supports as Support[],
    charges: (lists['charges'] as RawRecord[]).map(normalizeCharge),
    field_measures: (lists['field_measures'] as RawRecord[]).map(normalizeFieldMeasure)
  } as unknown as Section;
};

/**
 * Completes a raw study (JSON read from a file, already migrated) with the defaults of `createEmptyStudy()` and
 * normalizes each section with `normalizeImportedSection`. The `uuid` is trimmed (`''` when missing); `sections` is
 * `[]` when not an array and non-object items are dropped.
 *
 * @param raw - The raw study
 * @returns A study whose sections are normalized
 */
export const normalizeImportedStudy = (raw: RawRecord): Study => {
  const sections = Array.isArray(raw['sections']) ? raw['sections'].filter(isRawRecord) : [];
  return {
    ...createEmptyStudy(),
    ...raw,
    uuid: trimmedString(raw['uuid']),
    sections: sections.map(normalizeImportedSection)
  } as unknown as Study;
};
