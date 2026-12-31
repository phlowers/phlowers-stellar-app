/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { Study } from '@shared/domain';
import { DATA_MODEL_VERSION, DATA_VERSIONING_I18N_KEYS, STELLAR_STUDY_FORMAT } from '@shared/domain/data-versioning';
import { LEGACY_FILE_NOTICE_KEY } from '@shared/domain/data-versioning/legacy';
import { FIXTURES_BY_VERSION, NEWER_STUDY_FIXTURE } from '@shared/domain/data-versioning/fixtures';
import { LEGACY_STUDY_FIXTURES } from '@shared/domain/data-versioning/fixtures/legacy';
import { normalizeImportedStudy } from '@shared/domain/data-versioning/normalize.helpers';
import { buildStudyEnvelope } from '@core/services/studies/studies.helpers';
import { initialFieldMeasureOutputs } from '@shared/domain/helpers/field-measure.constantes';
import { StudiesService } from '@core/services/studies/studies.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { CablesService } from '@shared/catalog/services/cables.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { UUIDCollisionResolver } from '@shared/import/domain/import-contracts.interfaces';
import { StudyImportService } from './study-import.service';

const STUDY_UUID = 'imported-study-uuid';

const LEGACY_SECTION = {
  uuid: 'legacy-section-uuid',
  name: 'Legacy section',
  start_latitude: 10.5,
  start_longitude: 20.5,
  start_azimuth: 90,
  mean_reprojection_diff_meters: 0.4,
  supports: [
    {
      uuid: 'legacy-support-1',
      spanLength: 100,
      spanAngle: 5,
      footLatitude: 10.5,
      footLongitude: 20.5,
      spanAzimut: 12
    },
    {
      uuid: 'legacy-support-2',
      spanLength: null,
      spanAngle: null,
      footLatitude: 10.6,
      footLongitude: 20.6,
      spanAzimut: 13
    }
  ]
};

const CURRENT_SECTION = {
  uuid: 'current-section-uuid',
  name: 'Current section',
  start_azimuth: 37,
  supports: [
    {
      uuid: 'current-support-1',
      spanLength: 100,
      spanAngle: 5,
      footLatitude: 30.5,
      footLongitude: 40.5,
      spanAzimut: 12
    },
    {
      uuid: 'current-support-2',
      spanLength: null,
      spanAngle: null,
      footLatitude: 30.6,
      footLongitude: 40.6,
      spanAzimut: 13
    }
  ],
  field_measures: [null, { date: '2025-06-01T00:00:00.000Z', time: '2025-06-01T10:00:00.000Z', season: 'summer' }]
};

/** Builds a plain-JSON `.stsd` file from any content. */
const buildStsdFile = (content: unknown): File =>
  new File([JSON.stringify(content)], 'study.stsd', { type: 'application/json' });

/** Builds a `.clst` file (base64-encoded JSON) from any content. */
const buildClstFile = (content: unknown): File =>
  new File([btoa(JSON.stringify(content))], 'study.clst', { type: 'application/octet-stream' });

/** Wraps a raw study in the versioned envelope written by the export. */
const buildEnvelope = (study: Record<string, unknown>, version: number = DATA_MODEL_VERSION) => ({
  format: STELLAR_STUDY_FORMAT,
  version,
  app_version: 'test',
  study
});

describe('StudyImportService', () => {
  let service: StudyImportService;
  let studiesService: {
    getStudy: ReturnType<typeof vi.fn>;
    importStudy: ReturnType<typeof vi.fn>;
  };
  let notificationService: {
    success: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };
  let translate: ReturnType<typeof vi.fn>;
  let logger: { info: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let collisionResolver: UUIDCollisionResolver;

  beforeEach(() => {
    studiesService = {
      getStudy: vi.fn().mockResolvedValueOnce(null).mockResolvedValue({ uuid: STUDY_UUID, title: 'Study' }),
      importStudy: vi.fn().mockResolvedValue(STUDY_UUID)
    };
    notificationService = { success: vi.fn(), info: vi.fn(), warning: vi.fn() };
    translate = vi.fn((key: string) => key);
    logger = { info: vi.fn(), error: vi.fn() };
    collisionResolver = vi.fn<UUIDCollisionResolver>().mockResolvedValue(false);

    TestBed.configureTestingModule({
      providers: [
        { provide: StudiesService, useValue: studiesService },
        { provide: NotificationService, useValue: notificationService },
        { provide: CablesService, useValue: { getCables: vi.fn().mockResolvedValue([]) } },
        { provide: LoggerService, useValue: logger },
        { provide: TranslocoService, useValue: { translate } }
      ]
    });
    service = TestBed.inject(StudyImportService);
  });

  /** Imports a file and returns the study handed over to `StudiesService.importStudy`. */
  const importFile = async (file: File): Promise<Study> => {
    await service.loadAppFile(file, collisionResolver);
    return studiesService.importStudy.mock.calls[0][0] as Study;
  };

  /** Imports a current (version 2) study envelope holding the given sections. */
  const importStudy = (sections: unknown[]): Promise<Study> =>
    importFile(buildStsdFile(buildEnvelope({ uuid: STUDY_UUID, title: 'Study', sections })));

  /** Imports a bare study (no envelope), as exported before study files were versioned. */
  const importLegacyStudy = (sections: unknown[]): Promise<Study> =>
    importFile(buildStsdFile({ uuid: STUDY_UUID, title: 'Study', sections }));

  describe('legacy section geolocation', () => {
    it('should drop every legacy geolocation value of an .stsd section on import', async () => {
      const study = await importLegacyStudy([LEGACY_SECTION]);
      const section = study.sections[0] as unknown as Record<string, unknown>;

      expect(section['uuid']).toBe('legacy-section-uuid');
      expect(section['name']).toBe('Legacy section');
      expect('start_latitude' in section).toBe(false);
      expect('start_longitude' in section).toBe(false);
      expect('mean_reprojection_diff_meters' in section).toBe(false);
      expect(study.sections[0].start_azimuth).toBeNull();
      expect(study.sections[0].supports.map((s) => [s.footLatitude, s.footLongitude, s.spanAzimut])).toEqual([
        [null, null, null],
        [null, null, null]
      ]);
      expect(study.sections[0].supports.map((s) => s.uuid)).toEqual(['legacy-support-1', 'legacy-support-2']);
    });

    it('should drop the geolocation of an older section that has no start_azimuth key', async () => {
      const olderSection = { uuid: 'older-section-uuid', supports: [{ uuid: 's', footLatitude: 1, footLongitude: 2 }] };

      const study = await importLegacyStudy([olderSection]);

      expect(study.sections[0].start_azimuth).toBeNull();
      expect(study.sections[0].supports[0].footLatitude).toBeNull();
      expect(study.sections[0].supports[0].footLongitude).toBeNull();
    });
  });

  describe('current section geolocation', () => {
    it('should keep foot GPS, span azimuth and start azimuth of a new-format section', async () => {
      const study = await importStudy([CURRENT_SECTION]);

      expect(study.sections[0].start_azimuth).toBe(37);
      expect(study.sections[0].supports.map((s) => [s.footLatitude, s.footLongitude, s.spanAzimut])).toEqual([
        [30.5, 40.5, 12],
        [30.6, 40.6, 13]
      ]);
      expect(notificationService.info).not.toHaveBeenCalled();
    });
  });

  describe('legacy files', () => {
    it('should rename the keys of a pre-V9 bare study and tell the user the file was converted', async () => {
      const study = await importLegacyStudy([{ uuid: 's1', lit_code: 'LIT-1', cm_idr: 'to-remove' }]);

      const section = study.sections[0] as unknown as Record<string, unknown>;
      expect(section['lit_idr']).toBe('LIT-1');
      expect('lit_code' in section).toBe(false);
      expect('cm_idr' in section).toBe(false);
      expect(notificationService.info).toHaveBeenCalledOnce();
      expect(translate).toHaveBeenCalledWith(LEGACY_FILE_NOTICE_KEY, undefined);
    });

    it('should stamp the current data version on the study and its sections', async () => {
      const study = await importLegacyStudy([LEGACY_SECTION]);

      expect(study.data_version).toBe(DATA_MODEL_VERSION);
      expect(study.sections[0].data_version).toBe(DATA_MODEL_VERSION);
    });

    it('should treat an envelope whose version is below the baseline as legacy', async () => {
      const file = buildStsdFile(buildEnvelope({ uuid: STUDY_UUID, sections: [LEGACY_SECTION] }, 1));

      const study = await importFile(file);

      expect(study.sections[0].start_azimuth).toBeNull();
      expect(notificationService.info).toHaveBeenCalledOnce();
    });

    it('should read a legacy .clst file (base64 of a bare study)', async () => {
      const study = await importFile(buildClstFile({ uuid: STUDY_UUID, title: 'Study', sections: [LEGACY_SECTION] }));

      expect(study.title).toBe('Study');
      expect(study.sections[0].start_azimuth).toBeNull();
    });

    it('should not show the notice when the user rejects the UUID collision', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue({ uuid: STUDY_UUID, title: 'Existing' });

      const result = await service.loadAppFile(
        buildStsdFile({ uuid: STUDY_UUID, sections: [LEGACY_SECTION] }),
        collisionResolver
      );

      expect(result).toBeNull();
      expect(notificationService.info).not.toHaveBeenCalled();
    });
  });

  describe('versioned envelope', () => {
    it('should import a current envelope without notice and stamp the data version', async () => {
      const study = await importStudy([CURRENT_SECTION]);

      expect(study.uuid).toBe(STUDY_UUID);
      expect(study.data_version).toBe(DATA_MODEL_VERSION);
      expect(study.sections[0].data_version).toBe(DATA_MODEL_VERSION);
      expect(notificationService.info).not.toHaveBeenCalled();
      expect(notificationService.warning).not.toHaveBeenCalled();
    });

    it('should read the same envelope from a .clst file', async () => {
      const file = buildClstFile(buildEnvelope({ uuid: STUDY_UUID, title: 'Study', sections: [CURRENT_SECTION] }));

      const study = await importFile(file);

      expect(study.title).toBe('Study');
      expect(study.sections[0].start_azimuth).toBe(37);
    });

    it('should reject a file whose content is not a JSON object', async () => {
      await expect(service.loadAppFile(buildStsdFile([1, 2]), collisionResolver)).rejects.toThrow('fileParseError');
      expect(studiesService.importStudy).not.toHaveBeenCalled();
    });

    it.each([
      ['a missing version', { format: STELLAR_STUDY_FORMAT, study: { uuid: STUDY_UUID, sections: [CURRENT_SECTION] } }],
      ['a non numeric version', buildEnvelope({ uuid: STUDY_UUID, sections: [CURRENT_SECTION] }, '2' as never)],
      ['a fractional version', buildEnvelope({ uuid: STUDY_UUID, sections: [CURRENT_SECTION] }, 2.5)],
      ['no study object', { format: STELLAR_STUDY_FORMAT, version: DATA_MODEL_VERSION, study: [] }]
    ])('should reject a malformed envelope (%s) instead of reading it as a legacy study', async (_label, file) => {
      await expect(service.loadAppFile(buildStsdFile(file), collisionResolver)).rejects.toThrow('fileParseError');

      expect(studiesService.importStudy).not.toHaveBeenCalled();
      expect(notificationService.info).not.toHaveBeenCalled();
    });
  });

  describe('files written by a newer version', () => {
    const NEWER_VERSION = DATA_MODEL_VERSION + 97;
    const newerFile = () =>
      buildStsdFile(
        buildEnvelope(
          {
            uuid: STUDY_UUID,
            title: 'Study',
            future_study_field: 'kept',
            sections: [{ ...CURRENT_SECTION, future_section_field: { nested: true }, lit_code: 'not-renamed' }]
          },
          NEWER_VERSION
        )
      );

    it('should import it without migration and keep the unknown fields', async () => {
      const study = await importFile(newerFile());

      const section = study.sections[0] as unknown as Record<string, unknown>;
      expect((study as unknown as Record<string, unknown>)['future_study_field']).toBe('kept');
      expect(section['future_section_field']).toEqual({ nested: true });
      expect(section['lit_code']).toBe('not-renamed');
      expect(study.sections[0].start_azimuth).toBe(37);
    });

    it('should keep the file version as data_version so that a re-export does not downgrade it', async () => {
      const study = await importFile(newerFile());

      expect(study.data_version).toBe(NEWER_VERSION);
      expect(study.sections[0].data_version).toBe(NEWER_VERSION);
    });

    it('should warn the user with the file version and the supported maximum', async () => {
      await importFile(newerFile());

      expect(notificationService.warning).toHaveBeenCalledOnce();
      expect(translate).toHaveBeenCalledWith(DATA_VERSIONING_I18N_KEYS.newerFileWarning, {
        version: NEWER_VERSION,
        maxVersion: DATA_MODEL_VERSION
      });
      expect(notificationService.info).not.toHaveBeenCalled();
    });
  });

  describe('persistence on UUID collision', () => {
    const existingStudy = { uuid: STUDY_UUID, title: 'Existing' };
    const stsdFile = () => buildStsdFile(buildEnvelope({ uuid: STUDY_UUID, title: 'Study', sections: [] }));

    it('should insert a new study with a single importStudy call when there is no collision', async () => {
      studiesService.getStudy.mockReset().mockResolvedValueOnce(undefined).mockResolvedValue(existingStudy);

      const result = await service.loadAppFile(stsdFile(), collisionResolver);

      expect(result).toEqual(existingStudy);
      expect(collisionResolver).not.toHaveBeenCalled();
      expect(studiesService.importStudy).toHaveBeenCalledOnce();
      expect(studiesService.importStudy).toHaveBeenCalledWith(expect.objectContaining({ uuid: STUDY_UUID }), {
        replace: false
      });
      expect(notificationService.success).toHaveBeenCalledOnce();
    });

    it('should replace the existing study with a single importStudy call when the user accepts', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue(existingStudy);
      vi.mocked(collisionResolver).mockResolvedValue(true);

      const result = await service.loadAppFile(stsdFile(), collisionResolver);

      expect(collisionResolver).toHaveBeenCalledWith(STUDY_UUID, 'Existing');
      expect(studiesService.importStudy).toHaveBeenCalledOnce();
      expect(studiesService.importStudy).toHaveBeenCalledWith(expect.objectContaining({ uuid: STUDY_UUID }), {
        replace: true
      });
      expect(result).toEqual(existingStudy);
      expect(notificationService.success).toHaveBeenCalledOnce();
    });

    it('should not write anything when the user rejects the collision', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue(existingStudy);

      const result = await service.loadAppFile(stsdFile(), collisionResolver);

      expect(result).toBeNull();
      expect(studiesService.importStudy).not.toHaveBeenCalled();
      expect(notificationService.success).not.toHaveBeenCalled();
    });

    it('should report an import error when the single write fails, leaving the stored study untouched', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue(existingStudy);
      vi.mocked(collisionResolver).mockResolvedValue(true);
      studiesService.importStudy.mockRejectedValue(new Error('Database error'));

      await expect(service.loadAppFile(stsdFile(), collisionResolver)).rejects.toThrow('studyImportError');

      expect(studiesService.importStudy).toHaveBeenCalledOnce();
      expect(notificationService.success).not.toHaveBeenCalled();
    });

    it('should return null when the imported study cannot be read back', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue(undefined);

      expect(await service.loadAppFile(stsdFile(), collisionResolver)).toBeNull();
      expect(notificationService.success).not.toHaveBeenCalled();
    });
  });

  describe('checkCollision', () => {
    it('should find the UUID inside a versioned envelope', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue({ uuid: STUDY_UUID, title: 'Existing' });

      const collision = await service.checkCollision(buildStsdFile(buildEnvelope({ uuid: ` ${STUDY_UUID} ` })));

      expect(studiesService.getStudy).toHaveBeenCalledWith(STUDY_UUID);
      expect(collision).toEqual({ uuid: STUDY_UUID, label: 'Existing' });
    });

    it('should find the UUID at the root of a legacy bare study', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue({ uuid: STUDY_UUID, title: 'Existing' });

      const collision = await service.checkCollision(buildClstFile({ uuid: STUDY_UUID, sections: [] }));

      expect(collision).toEqual({ uuid: STUDY_UUID, label: 'Existing' });
    });

    it('should return null when the study is unknown or the file is not an object', async () => {
      studiesService.getStudy.mockReset().mockResolvedValue(null);

      expect(await service.checkCollision(buildStsdFile(buildEnvelope({ uuid: STUDY_UUID })))).toBeNull();
      expect(await service.checkCollision(buildStsdFile([1]))).toBeNull();
      expect(await service.checkCollision(buildStsdFile({ format: STELLAR_STUDY_FORMAT, study: [] }))).toBeNull();
    });
  });

  describe('malformed entries', () => {
    it('should ignore section entries that are not plain objects without throwing', async () => {
      const study = await importStudy([null, 42, 'section', [CURRENT_SECTION], CURRENT_SECTION]);

      expect(study.sections.map((s) => s.uuid)).toEqual(['current-section-uuid']);
    });

    it('should ignore field measure entries that are not plain objects without throwing', async () => {
      const study = await importStudy([CURRENT_SECTION]);

      expect(study.sections[0].field_measures).toHaveLength(1);
      expect(study.sections[0].field_measures[0].date).toBeInstanceOf(Date);
      expect(study.sections[0].field_measures[0].season).toBe('summer');
    });

    it('should read field measure dates written in RFC 9557 like the legacy ISO ones', async () => {
      const section = {
        ...CURRENT_SECTION,
        field_measures: [
          {
            date: '2025-06-01T02:00:00.000+02:00[Europe/Paris]',
            time: '2025-06-01T12:00:00.000+02:00[Europe/Paris]',
            season: 'summer'
          }
        ]
      };

      const study = await importStudy([section]);

      const [measure] = study.sections[0].field_measures;
      expect(measure.date?.toISOString()).toBe('2025-06-01T00:00:00.000Z');
      expect(measure.time?.toISOString()).toBe('2025-06-01T10:00:00.000Z');
    });
  });

  describe('deep defaults', () => {
    it('should complete the nested charges and field measures of an older section', async () => {
      const section = {
        ...CURRENT_SECTION,
        charges: [{ uuid: 'charge-1', name: 'Charge', data: { climate: { windPressure: 480 } } }],
        field_measures: [{ uuid: 'measure-1', date: '2025-06-01T00:00:00.000Z', season: 'summer' }]
      };

      const study = await importStudy([section]);

      const [charge] = study.sections[0].charges;
      expect(charge.data.spanLoads).toEqual([]);
      expect(charge.data.supportManipParams).toEqual([]);
      expect(charge.data.climate.windPressure).toBe(480);
      expect(charge.data.climate.cableTemperature).toBe(15);
      const [measure] = study.sections[0].field_measures;
      expect(measure.outputs).toEqual(initialFieldMeasureOutputs);
      expect(measure.windSpeedUnit).toBe('kmh');
    });

    it('should trim the uuid of an imported section', async () => {
      const study = await importStudy([{ ...CURRENT_SECTION, uuid: '  padded-uuid  ' }]);

      expect(study.sections[0].uuid).toBe('padded-uuid');
    });
  });

  describe('synthetic fixtures', () => {
    it.each(Object.entries(FIXTURES_BY_VERSION))(
      'should import the version %s study fixture to the current model without notice',
      async (_version, { studyFile }) => {
        const study = await importFile(buildStsdFile(studyFile));

        expect(study.data_version).toBe(DATA_MODEL_VERSION);
        expect(study.sections[0].data_version).toBe(DATA_MODEL_VERSION);
        expect(study.sections[0].start_azimuth).toBe(45);
        expect(notificationService.info).not.toHaveBeenCalled();
        expect(notificationService.warning).not.toHaveBeenCalled();
      }
    );

    it.each([
      ['pre-V9', LEGACY_STUDY_FIXTURES.preV9],
      ['V9', LEGACY_STUDY_FIXTURES.v9],
      ['V10', LEGACY_STUDY_FIXTURES.v10]
    ])('should convert the %s legacy study fixture to the final nomenclature without geolocation', async (_n, file) => {
      const study = await importFile(buildStsdFile(file));

      const section = study.sections[0] as unknown as Record<string, unknown>;
      expect(section['lit_idr']).toBe('FIXTURE-LIT');
      for (const obsolete of ['lit_code', 'lit_name', 'link_code', 'link_name', 'branch_code', 'cm_adr', 'cm_idr']) {
        expect(section).not.toHaveProperty(obsolete);
      }
      expect(section['start_latitude']).toBeUndefined();
      expect(study.sections[0].start_azimuth).toBeNull();
      expect(study.sections[0].supports[0].footLatitude).toBeNull();
      expect(notificationService.info).toHaveBeenCalledOnce();
    });

    it('should convert the pre-V9 fixture legacy keys to their final names', async () => {
      const study = await importFile(buildStsdFile(LEGACY_STUDY_FIXTURES.preV9));

      expect(study.sections[0]).toMatchObject({
        lit_adr: 'Fixture lit address',
        link_idr: 'FIXTURE-LINK',
        cm_designation: 'Fixture maintenance center'
      });
    });

    it('should import the newer fixture without migration and warn', async () => {
      const study = await importFile(buildStsdFile(NEWER_STUDY_FIXTURE));

      expect(study.data_version).toBe(99);
      expect((study as unknown as Record<string, unknown>)['future_study_field']).toEqual({ kept: true });
      expect(study.sections[0]).toMatchObject({ lit_code: 'not-renamed', start_azimuth: 10 });
      expect(notificationService.warning).toHaveBeenCalledOnce();
    });
  });

  describe('export then import round trip', () => {
    const source = (): Study => {
      const fixture = FIXTURES_BY_VERSION[DATA_MODEL_VERSION].studyFile['study'] as Record<string, unknown>;
      return normalizeImportedStudy(fixture) as unknown as Study;
    };

    it.each([
      ['.stsd', (envelope: unknown) => buildStsdFile(envelope)],
      ['.clst', (envelope: unknown) => buildClstFile(envelope)]
    ])('should give back an identical study through a %s file', async (_extension, toFile) => {
      const original = source();

      const reimported = await importFile(toFile(buildStudyEnvelope(original)));

      expect(reimported).toEqual(original);
      expect(reimported.sections[0].field_measures[0].date).toBeInstanceOf(Date);
    });

    it('should keep the file version of a study read from a newer file through a re-export', async () => {
      const original = await importFile(buildStsdFile(NEWER_STUDY_FIXTURE));
      studiesService.importStudy.mockClear();
      studiesService.getStudy.mockResolvedValueOnce(null);

      const reimported = await importFile(buildStsdFile(buildStudyEnvelope(original)));

      expect(buildStudyEnvelope(original).version).toBe(99);
      expect(reimported).toEqual(original);
    });
  });
});
