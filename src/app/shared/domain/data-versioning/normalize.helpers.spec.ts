/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { describe, expect, it } from 'vitest';
import { FieldMeasure } from '@shared/domain/models/field-measure.model';
import { createEmptySection } from '@shared/domain/helpers/sections.helpers';
import { createEmptyStudy } from '@shared/domain/helpers/study.helpers';
import { createEmptyChargeData } from '@shared/domain/helpers/charge.helpers';
import { defaultClimaticCharge } from '@shared/domain/helpers/climate.helpers';
import {
  FIELD_MEASURE_INPUT_DEFAULTS,
  initialFieldMeasureOutputs
} from '@shared/domain/helpers/field-measure.constantes';
import { DATA_MODEL_VERSION } from './data-versioning.constantes';
import { normalizeImportedSection, normalizeImportedStudy } from './normalize.helpers';

const LIST_KEYS = [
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

describe('normalizeImportedSection', () => {
  it('completes an empty object with the defaults of createEmptySection', () => {
    const section = normalizeImportedSection({});
    const { uuid: generatedUuid, created_at, updated_at, supports, ...rest } = section;
    const { uuid: _uuid, created_at: _c, updated_at: _u, supports: _s, ...expected } = createEmptySection();

    expect(generatedUuid).not.toBe('');
    expect(created_at).toBeTruthy();
    expect(updated_at).toBeTruthy();
    // A file without supports must not get the two blank supports of a brand-new section.
    expect(supports).toEqual([]);
    expect(rest).toEqual(expected);
  });

  it('keeps the values of the file and its unknown fields', () => {
    const section = normalizeImportedSection({ name: 'Imported', future_field: 42, start_azimuth: 12.5 });

    expect(section.name).toBe('Imported');
    expect(section.start_azimuth).toBe(12.5);
    expect((section as unknown as Record<string, unknown>)['future_field']).toBe(42);
  });

  it('trims the uuid and generates one when it is empty or not a string', () => {
    expect(normalizeImportedSection({ uuid: '  abc  ' }).uuid).toBe('abc');
    expect(normalizeImportedSection({ uuid: '   ' }).uuid).not.toBe('');
    expect(normalizeImportedSection({ uuid: 12 }).uuid).not.toBe('');
  });

  it.each(LIST_KEYS)('coerces %s to an empty array when it is not an array', (key) => {
    expect(normalizeImportedSection({ [key]: 'not-an-array' })[key]).toEqual([]);
    expect(normalizeImportedSection({ [key]: null })[key]).toEqual([]);
  });

  it('drops the items that are not objects from the list fields', () => {
    const section = normalizeImportedSection({
      obstacles: [{ uuid: 'o1' }, 3, null, 'x', [1]],
      supports: [null, { number: '7' }]
    });

    expect(section.obstacles).toEqual([{ uuid: 'o1' }]);
    expect(section.supports).toHaveLength(1);
    expect(section.supports[0].number).toBe('7');
  });

  it('gives every support the defaults of createEmptySupport', () => {
    const [support] = normalizeImportedSection({ supports: [{ number: '1', armLength: 3 }] }).supports;

    expect(support.uuid).toBeTruthy();
    expect(support.number).toBe('1');
    expect(support.armLength).toBe(3);
    expect(support.chainLength).toBe(0);
    expect(support.spanAzimut).toBeNull();
  });

  describe('charges', () => {
    it('completes the data lists and the climate of a charge without data', () => {
      const [charge] = normalizeImportedSection({ charges: [{ uuid: 'c1', name: 'Winter' }] }).charges;

      expect(charge).toMatchObject({ uuid: 'c1', name: 'Winter' });
      expect(charge.data).toEqual(createEmptyChargeData());
    });

    it('keeps the loads and the climate values of the file and fills what is missing', () => {
      const spanLoads = [
        { loadPosition: 10, loadWeight: 2, type: 'marking', supportUuid: 's', referenceSupport: 'LEFT' }
      ];
      const [charge] = normalizeImportedSection({
        charges: [{ uuid: 'c1', data: { spanLoads, cableModifParams: 'bad', climate: { windPressure: 480 } } }]
      }).charges;

      expect(charge.data.spanLoads).toEqual(spanLoads);
      expect(charge.data.cableModifParams).toEqual([]);
      expect(charge.data.supportManipParams).toEqual([]);
      expect(charge.data.spanManipParams).toEqual([]);
      expect(charge.data.climate).toEqual({ ...defaultClimaticCharge, windPressure: 480 });
    });

    it('does not share the default climate between charges', () => {
      const { charges } = normalizeImportedSection({ charges: [{ uuid: 'a' }, { uuid: 'b' }] });

      expect(charges[0].data.climate).not.toBe(charges[1].data.climate);
      expect(charges[0].data.climate).not.toBe(defaultClimaticCharge);
    });
  });

  describe('field measures', () => {
    it('completes the inputs, the outputs and the dates of a minimal field measure', () => {
      const [measure] = normalizeImportedSection({ field_measures: [{ uuid: 'm1', name: 'M' }] }).field_measures;

      expect(measure).toMatchObject({ ...FIELD_MEASURE_INPUT_DEFAULTS, uuid: 'm1', name: 'M' });
      expect(measure.outputs).toEqual(initialFieldMeasureOutputs);
      expect(measure.date).toBeNull();
      expect(measure.time).toBeNull();
      expect(['summer', 'winter']).toContain(measure.season);
    });

    it('keeps the stored outputs and revives the dates as Date instances', () => {
      const papoto = { parameter: 1200 };
      const [measure] = normalizeImportedSection({
        field_measures: [
          {
            uuid: 'm1',
            date: '2026-07-06T16:46:15.869+02:00[Europe/Paris]',
            time: '2026-07-06T14:46:15.869Z',
            season: 'summer',
            outputs: { papoto }
          }
        ]
      }).field_measures as FieldMeasure[];

      expect(measure.outputs.papoto).toEqual(papoto);
      expect(measure.outputs.pep).toBeNull();
      expect(measure.date).toBeInstanceOf(Date);
      expect(measure.time).toBeInstanceOf(Date);
      expect(measure.season).toBe('summer');
    });

    it('replaces non-object outputs with the empty outputs', () => {
      const [measure] = normalizeImportedSection({ field_measures: [{ uuid: 'm1', outputs: 'bad' }] }).field_measures;

      expect(measure.outputs).toEqual(initialFieldMeasureOutputs);
    });
  });
});

describe('normalizeImportedStudy', () => {
  it('completes an empty object with the defaults of createEmptyStudy', () => {
    expect(normalizeImportedStudy({})).toEqual(createEmptyStudy());
  });

  it('trims the uuid and keeps the other values and unknown fields', () => {
    const study = normalizeImportedStudy({ uuid: ' u1 ', title: 'T', extra: true });

    expect(study.uuid).toBe('u1');
    expect(study.title).toBe('T');
    expect((study as unknown as Record<string, unknown>)['extra']).toBe(true);
    expect(study.data_version).toBe(DATA_MODEL_VERSION);
  });

  it('normalizes every section and drops the items that are not objects', () => {
    const study = normalizeImportedStudy({ sections: [{ uuid: ' s1 ', charges: [{ uuid: 'c' }] }, 'bad', null] });

    expect(study.sections).toHaveLength(1);
    expect(study.sections[0].uuid).toBe('s1');
    expect(study.sections[0].charges[0].data).toEqual(createEmptyChargeData());
  });

  it('uses an empty list of sections when sections is not an array', () => {
    expect(normalizeImportedStudy({ sections: 'bad' }).sections).toEqual([]);
  });
});
