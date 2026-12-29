/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createEmptySection } from '@shared/domain/helpers/sections.helpers';
import { createEmptyStudy } from '@shared/domain/helpers/study.helpers';
import { DATA_MIGRATIONS } from './data-migrations.constantes';
import {
  BASELINE_DATA_MODEL_VERSION,
  DATA_MODEL_VERSION,
  DATA_VERSIONING_I18N_KEYS
} from './data-versioning.constantes';
import {
  classifyDataVersion,
  isDataVersion,
  isRawRecord,
  mapRawCharges,
  mapRawFieldMeasures,
  mapRawSections,
  migrateByVersionClass,
  migrateSectionData,
  migrateStoredStudy,
  migrateStudyData,
  renameKey,
  resolveExportVersion
} from './data-versioning.helpers';
import type { DataMigration, RawRecord } from './data-versioning.interfaces';
import { FIXTURES_BY_VERSION } from './fixtures';

const addMarker =
  (key: string) =>
  (raw: RawRecord): RawRecord => ({
    ...raw,
    trail: [...((raw['trail'] as string[] | undefined) ?? []), key]
  });

const TEST_MIGRATIONS: readonly DataMigration[] = [
  {
    toVersion: 3,
    description: 'to v3',
    migrateStudy: addMarker('study-3'),
    migrateSection: addMarker('section-3'),
    noticeKey: 'notice.v3'
  },
  {
    toVersion: 4,
    description: 'to v4',
    migrateSection: addMarker('section-4'),
    noticeKey: 'notice.v3'
  },
  { toVersion: 5, description: 'to v5', migrateStudy: addMarker('study-5') }
];

describe('classifyDataVersion', () => {
  it.each([
    [undefined, 'legacy'],
    [null, 'legacy'],
    [0, 'legacy'],
    [1, 'legacy'],
    [1.5, 'legacy'],
    ['2', 'legacy'],
    [BASELINE_DATA_MODEL_VERSION, 'supported'],
    [DATA_MODEL_VERSION, 'supported'],
    [DATA_MODEL_VERSION + 1, 'newer']
  ])('classifies %o as %s', (version, expected) => {
    expect(classifyDataVersion(version)).toBe(expected);
  });
});

describe('isRawRecord', () => {
  it('accepts plain objects only', () => {
    expect(isRawRecord({})).toBe(true);
    expect(isRawRecord({ uuid: 'a' })).toBe(true);
    for (const value of [null, undefined, 42, 'section', []]) {
      expect(isRawRecord(value)).toBe(false);
    }
  });
});

describe('isDataVersion', () => {
  it('accepts positive integers only', () => {
    expect(isDataVersion(1)).toBe(true);
    expect(isDataVersion(DATA_MODEL_VERSION + 1)).toBe(true);
    for (const value of [0, -1, 1.5, '2', null, undefined, true, Number.NaN]) {
      expect(isDataVersion(value)).toBe(false);
    }
  });
});

describe('DATA_MIGRATIONS', () => {
  it('covers every version after the baseline up to DATA_MODEL_VERSION exactly once, in order', () => {
    const expected = Array.from(
      { length: DATA_MODEL_VERSION - BASELINE_DATA_MODEL_VERSION },
      (_, index) => BASELINE_DATA_MODEL_VERSION + 1 + index
    );
    expect(DATA_MIGRATIONS.map((migration) => migration.toVersion)).toEqual(expected);
  });

  it('has a fixture for every version from the baseline to DATA_MODEL_VERSION', () => {
    const expected = Array.from(
      { length: DATA_MODEL_VERSION - BASELINE_DATA_MODEL_VERSION + 1 },
      (_, index) => BASELINE_DATA_MODEL_VERSION + index
    );
    expect(Object.keys(FIXTURES_BY_VERSION).map(Number)).toEqual(expected);
  });

  it('is applied to the stored studies by a Dexie upgrade as soon as the data model leaves the baseline', () => {
    // Stored studies would otherwise be exported with the new version without having been migrated.
    const dexieVersions = readFileSync(
      resolve(process.cwd(), 'src/app/infrastructure/database/app-database.versions.ts'),
      'utf8'
    );

    if (DATA_MODEL_VERSION > BASELINE_DATA_MODEL_VERSION) {
      expect(dexieVersions).toContain('migrateStoredStudy');
    } else {
      expect(DATA_MIGRATIONS).toEqual([]);
    }
  });

  it.each(Object.entries(FIXTURES_BY_VERSION))(
    'migrates the version %s fixtures to the current model without losing data',
    (version, { studyFile, sectionFile }) => {
      const study = studyFile['study'] as RawRecord;
      const section = sectionFile['section'] as RawRecord;

      const migratedStudy = migrateStudyData(study, Number(version)).data;
      const migratedSection = migrateSectionData(section, Number(version)).data;

      expect(Number(version)).toBeLessThanOrEqual(DATA_MODEL_VERSION);
      expect(migratedStudy['uuid']).toBe(study['uuid']);
      expect((migratedStudy['sections'] as RawRecord[]).map((rawSection) => rawSection['uuid'])).toEqual([
        section['uuid']
      ]);
      expect(migratedSection['uuid']).toBe(section['uuid']);
    }
  );
});

describe('migrateSectionData', () => {
  it('applies only the steps above fromVersion, in order, and dedups notice keys', () => {
    const result = migrateSectionData({ uuid: 's' }, 2, TEST_MIGRATIONS);

    expect(result.data).toEqual({ uuid: 's', trail: ['section-3', 'section-4'] });
    expect(result.noticeKeys).toEqual(['notice.v3']);
  });

  it('skips the steps already covered by fromVersion', () => {
    const result = migrateSectionData({ uuid: 's' }, 3, TEST_MIGRATIONS);

    expect(result.data).toEqual({ uuid: 's', trail: ['section-4'] });
  });

  it('does not mutate its input', () => {
    const raw = { uuid: 's' };
    migrateSectionData(raw, 2, TEST_MIGRATIONS);
    expect(raw).toEqual({ uuid: 's' });
  });

  it('is a no-op with the default (empty) migration list at the current version', () => {
    const raw = { uuid: 's' };
    expect(migrateSectionData(raw, DATA_MODEL_VERSION)).toEqual({ data: raw, noticeKeys: [] });
  });
});

describe('migrateStudyData', () => {
  it('runs migrateStudy then migrateSection on every section, step by step', () => {
    const result = migrateStudyData({ uuid: 'st', sections: [{ uuid: 'a' }, { uuid: 'b' }] }, 2, TEST_MIGRATIONS);

    expect(result.data).toEqual({
      uuid: 'st',
      trail: ['study-3', 'study-5'],
      sections: [
        { uuid: 'a', trail: ['section-3', 'section-4'] },
        { uuid: 'b', trail: ['section-3', 'section-4'] }
      ]
    });
    expect(result.noticeKeys).toEqual(['notice.v3']);
  });

  it('leaves a study without sections array untouched by section steps', () => {
    const result = migrateStudyData({ uuid: 'st' }, 4, TEST_MIGRATIONS);

    expect(result.data).toEqual({ uuid: 'st', trail: ['study-5'] });
  });

  it('migrates each section from its own data_version and leaves a newer section untouched', () => {
    const result = migrateStudyData(
      {
        uuid: 'st',
        sections: [
          { uuid: 'own', data_version: 3 },
          { uuid: 'newer', data_version: DATA_MODEL_VERSION + 5 },
          { uuid: 'plain' }
        ]
      },
      2,
      TEST_MIGRATIONS
    );

    expect(result.data['sections']).toEqual([
      { uuid: 'own', data_version: 3, trail: ['section-4'] },
      { uuid: 'newer', data_version: DATA_MODEL_VERSION + 5 },
      { uuid: 'plain', trail: ['section-3', 'section-4'] }
    ]);
  });
});

describe('migrateByVersionClass', () => {
  const steps = {
    upgradeLegacy: addMarker('legacy'),
    legacyNoticeKey: 'notice.legacy',
    migrate: (raw: RawRecord, fromVersion: number) => migrateSectionData(raw, fromVersion, TEST_MIGRATIONS)
  };

  it.each([undefined, 1, 0, 1.5])(
    'upgrades a file with version %s as legacy, then runs every migration from the baseline and stamps DATA_MODEL_VERSION',
    (version) => {
      const result = migrateByVersionClass({ uuid: 'a' }, version as number | undefined, steps);

      expect(result).toEqual({
        data: { uuid: 'a', trail: ['legacy', 'section-3', 'section-4'] },
        dataVersion: DATA_MODEL_VERSION,
        notices: [
          { severity: 'info', key: 'notice.legacy' },
          { severity: 'info', key: 'notice.v3' }
        ]
      });
    }
  );

  it('keeps a newer file untouched, warns and stamps the file version', () => {
    const raw = { uuid: 'a', futureField: true };

    const result = migrateByVersionClass(raw, DATA_MODEL_VERSION + 3, steps);

    expect(result.data).toBe(raw);
    expect(result.dataVersion).toBe(DATA_MODEL_VERSION + 3);
    expect(result.notices).toEqual([
      {
        severity: 'warning',
        key: DATA_VERSIONING_I18N_KEYS.newerFileWarning,
        params: { version: DATA_MODEL_VERSION + 3, maxVersion: DATA_MODEL_VERSION }
      }
    ]);
  });

  it('migrates a supported file from its version and turns the step notices into info notices', () => {
    const result = migrateByVersionClass({ uuid: 'a' }, BASELINE_DATA_MODEL_VERSION, steps);

    expect(result.data).toEqual({ uuid: 'a', trail: ['section-3', 'section-4'] });
    expect(result.dataVersion).toBe(DATA_MODEL_VERSION);
    expect(result.notices).toEqual([{ severity: 'info', key: 'notice.v3' }]);
  });

  it('does not run the legacy upgrade nor the migrations on a newer file', () => {
    const upgradeLegacy = vi.fn((raw: RawRecord) => raw);
    const migrate = vi.fn(steps.migrate);

    migrateByVersionClass({}, DATA_MODEL_VERSION + 1, { ...steps, upgradeLegacy, migrate });

    expect(upgradeLegacy).not.toHaveBeenCalled();
    expect(migrate).not.toHaveBeenCalled();
  });
});

describe('migrateStoredStudy', () => {
  it('stamps data_version on the study and its sections when none was stored', () => {
    const result = migrateStoredStudy({ uuid: 'st', sections: [{ uuid: 'a' }] });

    expect(result).toEqual({
      uuid: 'st',
      data_version: DATA_MODEL_VERSION,
      sections: [{ uuid: 'a', data_version: DATA_MODEL_VERSION }]
    });
  });

  it('keeps the data_version of a section stamped with a more recent version', () => {
    const newer = DATA_MODEL_VERSION + 1;
    const result = migrateStoredStudy({
      uuid: 'st',
      data_version: BASELINE_DATA_MODEL_VERSION,
      sections: [
        { uuid: 'a', data_version: newer },
        { uuid: 'b', data_version: BASELINE_DATA_MODEL_VERSION }
      ]
    });

    expect(result['data_version']).toBe(DATA_MODEL_VERSION);
    expect(result['sections']).toEqual([
      { uuid: 'a', data_version: newer },
      { uuid: 'b', data_version: DATA_MODEL_VERSION }
    ]);
  });

  it('is a no-op on a study stamped with a more recent version', () => {
    const raw = { uuid: 'st', data_version: DATA_MODEL_VERSION + 1, sections: [{ uuid: 'a' }] };

    expect(migrateStoredStudy(raw)).toBe(raw);
  });
});

describe('resolveExportVersion', () => {
  it('never goes below DATA_MODEL_VERSION', () => {
    expect(resolveExportVersion()).toBe(DATA_MODEL_VERSION);
    expect(resolveExportVersion(undefined, 1)).toBe(DATA_MODEL_VERSION);
  });

  it('keeps the highest stored data_version', () => {
    expect(resolveExportVersion(DATA_MODEL_VERSION + 3, undefined, DATA_MODEL_VERSION + 1)).toBe(
      DATA_MODEL_VERSION + 3
    );
  });
});

describe('renameKey', () => {
  it('moves the value to the new key without mutating the input', () => {
    const raw = { old: 'x', other: 1 };

    expect(renameKey(raw, 'old', 'new')).toEqual({ new: 'x', other: 1 });
    expect(raw).toEqual({ old: 'x', other: 1 });
  });

  it('is a no-op when the source key is absent', () => {
    const raw = { new: 'x' };
    expect(renameKey(raw, 'old', 'new')).toBe(raw);
  });

  it('never overwrites an existing target and drops the obsolete source', () => {
    expect(renameKey({ old: 'stale', new: 'kept' }, 'old', 'new')).toEqual({ new: 'kept' });
  });

  it('is idempotent', () => {
    const once = renameKey({ old: 'x' }, 'old', 'new');
    expect(renameKey(once, 'old', 'new')).toEqual(once);
  });
});

describe('raw traversal helpers', () => {
  const upper = (raw: RawRecord): RawRecord => ({ ...raw, seen: true });

  it.each([
    ['mapRawSections', 'sections', mapRawSections],
    ['mapRawCharges', 'charges', mapRawCharges],
    ['mapRawFieldMeasures', 'field_measures', mapRawFieldMeasures]
  ])('%s maps objects only and keeps other items', (_name, key, helper) => {
    const result = helper({ [key]: [{ id: 1 }, null, 'text', [1]] }, upper);

    expect(result[key]).toEqual([{ id: 1, seen: true }, null, 'text', [1]]);
  });

  it.each([
    ['mapRawSections', mapRawSections],
    ['mapRawCharges', mapRawCharges],
    ['mapRawFieldMeasures', mapRawFieldMeasures]
  ])('%s returns the input when the array is missing or invalid', (_name, helper) => {
    const raw = { sections: 'nope', charges: {}, field_measures: null };

    expect(helper(raw, upper)).toBe(raw);
    expect(helper({}, upper)).toEqual({});
  });
});

describe('new records', () => {
  it('createEmptyStudy carries DATA_MODEL_VERSION', () => {
    expect(createEmptyStudy().data_version).toBe(DATA_MODEL_VERSION);
  });

  it('createEmptySection carries DATA_MODEL_VERSION', () => {
    expect(createEmptySection().data_version).toBe(DATA_MODEL_VERSION);
  });
});
