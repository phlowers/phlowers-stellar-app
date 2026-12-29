/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { DATA_MODEL_VERSION } from '@shared/domain/data-versioning';
import { FIXTURES_BY_VERSION } from '@shared/domain/data-versioning/fixtures';
import { LEGACY_SECTION_FIXTURES } from '@shared/domain/data-versioning/fixtures/legacy';
import { createEmptySection, createEmptySupport } from '@shared/domain/helpers/sections.helpers';
import { buildImportSource } from '@shared/import/section-adapter/section-import-adapter';
import { StellarJsonAdapter } from './stellar-json.adapter';

const buildSectionJson = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  uuid: ' sec-1 ',
  name: 'Section',
  type: 'phase',
  cables_amount: 1,
  cable_name: 'ASTER570',
  supports: [{ number: '1', spanLength: 100 }, { number: '2' }],
  ...overrides
});

const sourceOf = (json: unknown, fileName = 'section.stsec') => buildImportSource(fileName, JSON.stringify(json));

describe('StellarJsonAdapter', () => {
  let adapter: StellarJsonAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        StellarJsonAdapter,
        {
          provide: TranslocoService,
          useValue: {
            translate: (key: string, params?: Record<string, unknown>) =>
              params ? `${key} ${JSON.stringify(params)}` : key
          }
        }
      ]
    });
    adapter = TestBed.inject(StellarJsonAdapter);
  });

  it('should declare its identity and accepted extensions', () => {
    expect(adapter.id).toBe('stellar_json');
    expect(adapter.extensions).toEqual(['.stsec', '.json']);
    expect(adapter.formatLabel).toBe('section-import.stellar-json.format-label');
  });

  describe('canHandle()', () => {
    it('should handle a Stellar envelope, whatever its version', () => {
      expect(adapter.canHandle(sourceOf({ format: 'stellar-section', version: 99, section: {} }))).toBe(true);
    });

    it('should handle a raw section with a uuid or a supports array', () => {
      expect(adapter.canHandle(sourceOf({ uuid: 'a' }))).toBe(true);
      expect(adapter.canHandle(sourceOf({ supports: [] }))).toBe(true);
    });

    it('should not handle canton files, other envelopes or unrelated JSON', () => {
      expect(adapter.canHandle(sourceOf({ cantons: [{}], uuid: 'a' }))).toBe(false);
      expect(adapter.canHandle(sourceOf({ format: 'other', uuid: 'a' }))).toBe(false);
      expect(adapter.canHandle(sourceOf({ hello: 'world' }))).toBe(false);
      expect(adapter.canHandle(sourceOf([1, 2]))).toBe(false);
      expect(adapter.canHandle(buildImportSource('a.json', '{oops'))).toBe(false);
    });
  });

  describe('extractUuid()', () => {
    it('should return the trimmed uuid of a raw section', () => {
      expect(adapter.extractUuid(sourceOf(buildSectionJson()))).toBe('sec-1');
    });

    it('should return the trimmed uuid of the enveloped section', () => {
      const envelope = { format: 'stellar-section', version: 1, section: buildSectionJson() };
      expect(adapter.extractUuid(sourceOf(envelope))).toBe('sec-1');
    });

    it('should return null when the uuid is missing or blank', () => {
      expect(adapter.extractUuid(sourceOf({ supports: [] }))).toBeNull();
      expect(adapter.extractUuid(sourceOf(buildSectionJson({ uuid: '  ' })))).toBeNull();
      expect(adapter.extractUuid(sourceOf({ format: 'stellar-section', version: 1, section: 4 }))).toBeNull();
    });
  });

  describe('import()', () => {
    it('should map a raw section on top of the empty section defaults', async () => {
      const { section, coordinates } = await adapter.import(sourceOf(buildSectionJson({ extra: 'kept' }), 'a.json'));

      expect(section.uuid).toBe('sec-1');
      expect(section).toMatchObject({ uuid: 'sec-1', name: 'Section', cable_name: 'ASTER570', extra: 'kept' });
      expect(Object.keys(section)).toEqual(expect.arrayContaining(Object.keys(createEmptySection())));
      expect(section.supports[0]).toMatchObject({ number: '1', spanLength: 100 });
      expect(Object.keys(section.supports[0]).sort((a, b) => a.localeCompare(b))).toEqual(
        Object.keys(createEmptySupport()).sort((a, b) => a.localeCompare(b))
      );
      expect(coordinates).toBeUndefined();
    });

    it.each([
      ['missing', { supports: [] }],
      ['blank', { uuid: '  ', supports: [] }]
    ])('should keep a generated uuid when the raw uuid is %s', async (_label, rawSection) => {
      const { section } = await adapter.import(sourceOf(rawSection, 'a.json'));

      expect(section.uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('should map supports to an empty array when absent, empty or not an array', async () => {
      for (const supports of [undefined, [], 'nope']) {
        const { section } = await adapter.import(sourceOf(buildSectionJson({ supports }), 'a.json'));
        expect(section.supports).toEqual([]);
      }
    });

    it('should turn the dates of the field measures back into Date instances (RFC 9557 and legacy formats)', async () => {
      const raw = buildSectionJson({
        field_measures: [
          {
            uuid: 'm1',
            date: '2026-07-14T10:30:00.000+02:00[Europe/Paris]',
            time: '2026-07-14T10:30:00.000+02:00[Europe/Paris]',
            season: 'summer'
          },
          { uuid: 'm2', date: '2026-01-05T09:00:00.000Z', time: null, season: 'winter' },
          'not-a-measure'
        ]
      });

      const { section } = await adapter.import(sourceOf(raw, 'a.json'));

      expect(section.field_measures).toHaveLength(2);
      const [first, second] = section.field_measures;
      expect(first.date?.toISOString()).toBe('2026-07-14T08:30:00.000Z');
      expect(first.time?.toISOString()).toBe('2026-07-14T08:30:00.000Z');
      expect(second.date?.toISOString()).toBe('2026-01-05T09:00:00.000Z');
      expect(second.time).toBeNull();
    });

    it('should map field measures to an empty array when absent or not an array', async () => {
      for (const field_measures of [undefined, 'nope']) {
        const { section } = await adapter.import(sourceOf(buildSectionJson({ field_measures }), 'a.json'));
        expect(section.field_measures).toEqual([]);
      }
    });

    it('should read the section and the coordinates of a current version envelope', async () => {
      const coordinates = { crs: 'WGS84', x: [3, null], y: [45, 46] };
      const envelope = { format: 'stellar-section', version: 2, section: buildSectionJson(), coordinates };

      const payload = await adapter.import(sourceOf(envelope));

      expect(payload.section.name).toBe('Section');
      expect(payload.section.data_version).toBe(DATA_MODEL_VERSION);
      expect(payload.coordinates).toEqual(coordinates);
      expect(payload.notices).toEqual([]);
    });

    it('should keep the geolocation of a current version envelope', async () => {
      const envelope = {
        format: 'stellar-section',
        version: 2,
        section: buildSectionJson({ start_azimuth: 12, lit_idr: 'L1' })
      };

      const { section } = await adapter.import(sourceOf(envelope));

      expect(section).toMatchObject({ start_azimuth: 12, lit_idr: 'L1' });
    });

    describe('legacy files', () => {
      const legacySection = (): Record<string, unknown> =>
        buildSectionJson({ lit_code: 'L1', start_azimuth: 12, cm_idr: 'CM' });

      it.each([
        ['a version 1 envelope', { format: 'stellar-section', version: 1, section: legacySection() }],
        ['a raw section', legacySection()]
      ])('should upgrade %s, strip the geolocation and add an info notice', async (_label, json) => {
        const { section, notices } = await adapter.import(sourceOf(json));

        expect(section).toMatchObject({ lit_idr: 'L1', data_version: DATA_MODEL_VERSION });
        expect(section).not.toHaveProperty('lit_code');
        expect(section).not.toHaveProperty('cm_idr');
        expect(section.start_azimuth).toBeNull();
        expect(notices).toEqual([{ severity: 'info', message: 'common.legacy-file-notice' }]);
      });

      it('should still read the coordinates of a version 1 envelope', async () => {
        const coordinates = { crs: 'WGS84', x: [3, null], y: [45, 46] };
        const envelope = { format: 'stellar-section', version: 1, section: legacySection(), coordinates };

        const payload = await adapter.import(sourceOf(envelope));

        expect(payload.coordinates).toEqual(coordinates);
      });
    });

    describe('synthetic fixtures', () => {
      it.each(Object.entries(FIXTURES_BY_VERSION))(
        'should import the version %s fixture to the current model, geolocation included, without notice',
        async (_version, { sectionFile }) => {
          const { section, notices } = await adapter.import(sourceOf(sectionFile));

          expect(section).toMatchObject({
            lit_idr: 'FIXTURE-LIT',
            start_azimuth: 45,
            data_version: DATA_MODEL_VERSION
          });
          expect(section.supports[0].footLatitude).toBe(100.5);
          expect(notices).toEqual([]);
        }
      );

      it.each([
        ['a raw section', LEGACY_SECTION_FIXTURES.raw],
        ['a version 1 .stsec', LEGACY_SECTION_FIXTURES.stsecV1]
      ])('should convert %s to the final nomenclature without geolocation', async (_label, file) => {
        const { section, notices } = await adapter.import(sourceOf(file));

        expect(section).toMatchObject({ lit_idr: 'FIXTURE-LIT', data_version: DATA_MODEL_VERSION });
        expect(section).not.toHaveProperty('lit_code');
        expect(section).not.toHaveProperty('cm_adr');
        expect(section.start_azimuth).toBeNull();
        expect(section.supports[0].footLatitude).toBeNull();
        expect(notices).toEqual([{ severity: 'info', message: 'common.legacy-file-notice' }]);
      });
    });

    describe('newer files', () => {
      it('should import without migration, keep unknown fields, stamp the file version and warn', async () => {
        const envelope = {
          format: 'stellar-section',
          version: 99,
          section: buildSectionJson({ lit_code: 'kept', future_field: { a: 1 }, start_azimuth: 12 })
        };

        const { section, notices } = await adapter.import(sourceOf(envelope));

        expect(section).toMatchObject({
          lit_code: 'kept',
          future_field: { a: 1 },
          start_azimuth: 12,
          data_version: 99
        });
        expect(notices).toEqual([
          {
            severity: 'warning',
            message: `common.newer-file-warning ${JSON.stringify({ version: 99, maxVersion: DATA_MODEL_VERSION })}`
          }
        ]);
      });
    });

    it.each([
      ['a missing version', { format: 'stellar-section', section: buildSectionJson() }],
      ['a non numeric version', { format: 'stellar-section', version: '2', section: buildSectionJson() }],
      ['a fractional version', { format: 'stellar-section', version: 1.5, section: buildSectionJson() }],
      ['a non-object section', { format: 'stellar-section', version: 2, section: 'nope' }]
    ])('should reject an envelope with %s', async (_label, envelope) => {
      await expect(adapter.import(sourceOf(envelope))).rejects.toMatchObject({ stage: 'VALIDATION' });
    });

    it.each([
      ['an unknown crs', { crs: 'EPSG', x: [1, 2], y: [1, 2] }],
      ['a length mismatch', { crs: 'WGS84', x: [1], y: [1, 2] }],
      ['a non numeric value', { crs: 'WGS84', x: ['a', 2], y: [1, 2] }],
      ['a non object block', 'nope']
    ])('should reject coordinates with %s', async (_label, coordinates) => {
      const envelope = { format: 'stellar-section', version: 2, section: buildSectionJson(), coordinates };

      await expect(adapter.import(sourceOf(envelope))).rejects.toMatchObject({
        code: 'STELLAR_JSON_INVALID_ENVELOPE',
        stage: 'VALIDATION'
      });
    });

    it('should reject content it cannot handle', async () => {
      await expect(adapter.import(sourceOf({ hello: 'world' }))).rejects.toMatchObject({
        code: 'STELLAR_JSON_INVALID_ENVELOPE'
      });
    });
  });
});
