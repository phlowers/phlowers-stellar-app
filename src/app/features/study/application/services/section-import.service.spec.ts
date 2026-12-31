/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { MessageService } from 'primeng/api';
import { SectionImportService } from './section-import.service';
import { SectionService } from '@services/section/section.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@core/services/worker_python/tasks/types';
import { Section, Study, Support } from '@shared/domain';
import { DATA_MODEL_VERSION } from '@shared/domain/data-versioning';
import { stripLocalization } from '@shared/domain/helpers/geopositioning.helpers';
import { createEmptySection, createEmptySupport } from '@shared/domain/helpers/sections.helpers';
import { MaintenanceService } from '@shared/catalog/services/maintenance.service';
import { AttachmentService } from '@shared/catalog/services/attachment.service';
import { ChainsService } from '@shared/catalog/services/chains.service';
import { LinesService } from '@shared/catalog/services/lines.service';
import { CatalogMaintenance } from '@shared/domain';
import { TranslocoService } from '@jsverse/transloco';
import { of } from 'rxjs';
import { SECTION_IMPORT_ADAPTER_PROVIDERS } from '@shared/import/section-adapter/section-import-adapters.providers';

const sectionSupportCatalogMissingWarning =
  'The attachment support from the section file is not present in the application support catalog';

const sectionImportTranslations: Record<string, string> = {
  'common.import.error.file-type-not-allowed': 'File type not allowed',
  'common.error-reading-file-label': 'Error reading file',
  'common.error-parsing-file-label': 'Error parsing file',
  'section-import.validation-required-fields': 'Section is missing required fields',
  'section-import.validation-supports-bounds': 'Section has supports with values out of bounds',
  'section-import.import-error': 'Error importing section',
  'section-import.delete-error': 'Error deleting section',
  'section-import.lambert-reprojection-error': 'Error computing GPS coordinates from Lambert93 data',
  'section-import.catalog-missing-warning': sectionSupportCatalogMissingWarning,
  'section-import.import-success': 'Section imported successfully'
};

// ---------------------------------------------------------------------------
// Polyfill File.prototype.text — jsdom 26 does not implement it
// ---------------------------------------------------------------------------
if (typeof File !== 'undefined' && !File.prototype.text) {
  Object.defineProperty(File.prototype, 'text', {
    configurable: true,
    writable: true,
    value(): Promise<string> {
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this as Blob);
      });
    }
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const makeJsonFile = (content: unknown, name = 'section.json'): File =>
  new File([JSON.stringify(content)], name, { type: 'application/json' });

const makeTextFile = (content: string, name = 'bad.json'): File =>
  new File([content], name, { type: 'application/json' });

const neverAccept = () => Promise.resolve(false);
const alwaysAccept = () => Promise.resolve(true);

/** Builds a minimal valid section payload (all required fields filled). */
const buildValidSectionPayload = (): Partial<Section> & Record<string, unknown> => ({
  uuid: 'sec-uuid-1',
  name: 'Test Section',
  type: 'phase',
  cables_amount: 1,
  cable_name: 'ASTER600',
  supports: [
    {
      ...createEmptySupport(),
      number: '1',
      spanLength: 100,
      spanAngle: 0,
      chainLength: 1,
      attachmentHeight: 20
    },
    {
      ...createEmptySupport(),
      number: '2',
      spanLength: null, // last support — spanLength may be null
      spanAngle: 0,
      chainLength: 1,
      attachmentHeight: 20
    }
  ]
});

/** Builds a minimal valid Study containing no sections. */
const buildMockStudy = (sections: Section[] = []): Study => ({
  uuid: 'study-uuid-1',
  author_email: 'test@test.com',
  title: 'Test Study',
  shareable: false,
  created_at_offline: new Date().toISOString(),
  updated_at_offline: new Date().toISOString(),
  saved: true,
  sections
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('SectionImportService', () => {
  let service: SectionImportService;
  let sectionServiceMock: vi.Mocked<SectionService>;
  let messageServiceMock: vi.Mocked<MessageService>;
  let loggerSpy: vi.Mocked<LoggerService>;
  let maintenanceServiceMock: { getMaintenance: ReturnType<typeof vi.fn> };
  let attachmentServiceMock: {
    addSupportNamesIfAbsent: ReturnType<typeof vi.fn>;
    resolveCatalogAttachment: ReturnType<typeof vi.fn>;
  };
  let chainsServiceMock: { getChains: ReturnType<typeof vi.fn> };
  let linesServiceMock: { getLines: ReturnType<typeof vi.fn> };
  let workerPythonServiceMock: { runTask: ReturnType<typeof vi.fn>; ready: boolean };

  /** Default successful runTask mock: returns arrays matching the length of the input arrays. */
  const mockSuccessfulRunTask = (task: Task, inputs: Record<string, unknown>) => {
    if (task === Task.importLambert) {
      const lambertX = inputs['lambert_x'] as number[];
      return Promise.resolve({
        result: {
          latitude: lambertX.map((_, i) => 45 + i),
          longitude: lambertX.map((_, i) => 3 + i),
          azimuth: lambertX.map(() => 0),
          lambert_x: lambertX,
          lambert_y: inputs['lambert_y']
        },
        error: null,
        pythonErrorCode: null
      });
    }
    if (task === Task.importLambertAndValidate) {
      const lambertX = inputs['lambert_x'] as number[];
      return Promise.resolve({
        result: {
          localization: {
            latitude: lambertX.map((_, i) => 45 + i),
            longitude: lambertX.map((_, i) => 3 + i),
            azimuth: lambertX.slice(1).map(() => 0),
            lambert_x: lambertX,
            lambert_y: inputs['lambert_y']
          },
          positionErrorMeter: lambertX.map((_, i) => (i === 0 ? 0 : 0.0001)),
          startAzimuth: 12
        },
        error: null,
        pythonErrorCode: null
      });
    }
    if (task === Task.computeLocalization) {
      const spanLength = inputs['spanLength'] as number[];
      return Promise.resolve({
        result: {
          latitude: spanLength.map((_, i) => 45 + i),
          longitude: spanLength.map((_, i) => 3 + i),
          azimuth: spanLength.map(() => 0),
          lambert_x: spanLength.map((_, i) => 100 + i),
          lambert_y: spanLength.map((_, i) => 200 + i)
        },
        error: null,
        pythonErrorCode: null
      });
    }
    return Promise.resolve({ result: null, error: null, pythonErrorCode: null });
  };

  const mockMaintenanceData: CatalogMaintenance[] = [
    {
      maintenance_center: 'CM_01',
      maintenance_center_id: 'MC_ID_01',
      regional_team: 'GMR_01',
      regional_team_id: 'GMR_ID_01',
      maintenance_team: 'EEL_01',
      maintenance_team_id: 'EEL_ID_01'
    }
  ];

  beforeEach(() => {
    sectionServiceMock = {
      createOrUpdateSection: vi.fn().mockResolvedValue(undefined),
      deleteSection: vi.fn().mockResolvedValue(undefined),
      duplicateSection: vi.fn(),
      getSectionByUuid: vi.fn()
    } as unknown as vi.Mocked<SectionService>;

    messageServiceMock = { add: vi.fn() } as unknown as vi.Mocked<MessageService>;

    loggerSpy = {
      log: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      info: vi.fn()
    } as unknown as vi.Mocked<LoggerService>;

    maintenanceServiceMock = {
      getMaintenance: vi.fn().mockResolvedValue(mockMaintenanceData)
    };

    attachmentServiceMock = {
      addSupportNamesIfAbsent: vi.fn().mockResolvedValue(undefined),
      resolveCatalogAttachment: vi.fn().mockResolvedValue(undefined)
    };

    chainsServiceMock = {
      getChains: vi.fn().mockResolvedValue([])
    };

    linesServiceMock = {
      getLines: vi.fn().mockResolvedValue([])
    };

    workerPythonServiceMock = {
      runTask: vi.fn(mockSuccessfulRunTask),
      ready: true
    };

    TestBed.configureTestingModule({
      providers: [
        ...SECTION_IMPORT_ADAPTER_PROVIDERS,
        SectionImportService,
        { provide: SectionService, useValue: sectionServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: LoggerService, useValue: loggerSpy },
        { provide: MaintenanceService, useValue: maintenanceServiceMock },
        { provide: AttachmentService, useValue: attachmentServiceMock },
        { provide: ChainsService, useValue: chainsServiceMock },
        { provide: LinesService, useValue: linesServiceMock },
        { provide: WorkerPythonService, useValue: workerPythonServiceMock },
        {
          provide: TranslocoService,
          useValue: {
            translate: (key: string, params?: Record<string, unknown>): string => {
              if (key === 'section-import.position-error-notice') {
                return `Maximum support position gap: ${params?.['error']} m on support ${params?.['support']} (threshold ${params?.['threshold']} m).`;
              }
              if (key === 'section-import.azimuth-reprojection-notice') {
                return `Maximum span azimuth gap after reprojection: ${params?.['error']}° (threshold ${params?.['threshold']}°).`;
              }
              return sectionImportTranslations[key] ?? key;
            },
            selectTranslate: (key: string, _params?: Record<string, unknown>, scope?: { scope?: string }) =>
              of(sectionImportTranslations[scope?.scope ? `${scope.scope}.${key}` : key] ?? key)
          }
        }
      ]
    });
    service = TestBed.inject(SectionImportService);
  });

  // -------------------------------------------------------------------------
  // accepts()
  // -------------------------------------------------------------------------

  describe('accepts()', () => {
    it('should accept .json files', () => {
      expect(service.accepts(new File([], 'section.json'))).toBe(true);
    });

    it('should accept .JSON files (case-insensitive)', () => {
      expect(service.accepts(new File([], 'section.JSON'))).toBe(true);
    });

    it('should reject non-json files', () => {
      expect(service.accepts(new File([], 'section.csv'))).toBe(false);
      expect(service.accepts(new File([], 'section.clst'))).toBe(false);
      expect(service.accepts(new File([], 'section.txt'))).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // checkCollision()
  // -------------------------------------------------------------------------

  describe('checkCollision()', () => {
    it('should return null when studyContext is not set', async () => {
      const file = makeJsonFile({ uuid: 'sec-uuid-1' });
      const result = await service.checkCollision(file);
      expect(result).toBeNull();
    });

    it('should return null when no section in study matches the UUID', async () => {
      service.setStudyContext(buildMockStudy());
      const file = makeJsonFile({ uuid: 'unknown-uuid' });
      expect(await service.checkCollision(file)).toBeNull();
    });

    it('should return collision info when UUID matches an existing section', async () => {
      const existing = { ...createEmptySection(), uuid: 'sec-uuid-1', name: 'Existing Section' } as Section;
      service.setStudyContext(buildMockStudy([existing]));
      const file = makeJsonFile({ uuid: 'sec-uuid-1' });

      const result = await service.checkCollision(file);
      expect(result).toEqual({ uuid: 'sec-uuid-1', label: 'Existing Section' });
    });

    it('should return null when file has no uuid field', async () => {
      service.setStudyContext(buildMockStudy());
      const file = makeJsonFile({ name: 'No UUID here' });
      expect(await service.checkCollision(file)).toBeNull();
    });

    it('should return null when file content is invalid JSON', async () => {
      service.setStudyContext(buildMockStudy());
      const file = makeTextFile('{invalid json}');
      expect(await service.checkCollision(file)).toBeNull();
    });
  });

  // -------------------------------------------------------------------------
  // processFile() — no study context
  // -------------------------------------------------------------------------

  describe('processFile() — no study context', () => {
    it('should throw PERSISTENCE_ERROR when no study context is set', async () => {
      const file = makeJsonFile(buildValidSectionPayload());
      await expect(service.processFile(file, neverAccept)).rejects.toMatchObject({
        code: 'PERSISTENCE_ERROR',
        stage: 'PERSISTENCE'
      });
    });
  });

  // -------------------------------------------------------------------------
  // processFile() — parsing
  // -------------------------------------------------------------------------

  describe('processFile() — parsing', () => {
    beforeEach(() => {
      service.setStudyContext(buildMockStudy());
    });

    it('should throw FILE_PARSE_ERROR for malformed JSON', async () => {
      const file = makeTextFile('{invalid}');
      await expect(service.processFile(file, neverAccept)).rejects.toMatchObject({
        code: 'FILE_PARSE_ERROR',
        stage: 'PARSING'
      });
      expect(loggerSpy.error).toHaveBeenCalledWith('Error parsing section JSON', expect.anything());
    });
  });

  // -------------------------------------------------------------------------
  // processFile() — validation
  // -------------------------------------------------------------------------

  describe('processFile() — validation', () => {
    beforeEach(() => {
      service.setStudyContext(buildMockStudy());
    });

    it('should throw VALIDATION_ERROR when name is empty', async () => {
      const payload = { ...buildValidSectionPayload(), name: '' };
      await expect(service.processFile(makeJsonFile(payload), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION',
        message: expect.stringContaining('name')
      });
    });

    it('should throw VALIDATION_ERROR when cable_name is missing', async () => {
      const payload = { ...buildValidSectionPayload(), cable_name: undefined };
      await expect(service.processFile(makeJsonFile(payload), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION',
        message: expect.stringContaining('cable_name')
      });
    });

    it('should throw VALIDATION_ERROR when cables_amount is 0', async () => {
      const payload = { ...buildValidSectionPayload(), cables_amount: 0 };
      await expect(service.processFile(makeJsonFile(payload), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION',
        message: expect.stringContaining('cables_amount')
      });
    });

    it('should throw VALIDATION_ERROR when a support spanLength is out of bounds (> 5000)', async () => {
      const payload = buildValidSectionPayload();
      (payload.supports as ReturnType<typeof createEmptySupport>[])[0].spanLength = 99999;
      await expect(service.processFile(makeJsonFile(payload), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION'
      });
    });

    it('should throw VALIDATION_ERROR when a support attachmentHeight is out of bounds (< -100)', async () => {
      const payload = buildValidSectionPayload();
      (payload.supports as ReturnType<typeof createEmptySupport>[])[0].attachmentHeight = -200;
      await expect(service.processFile(makeJsonFile(payload), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION'
      });
    });
  });

  // -------------------------------------------------------------------------
  // processFile() — success
  // -------------------------------------------------------------------------

  describe('processFile() — success', () => {
    it('should persist the section and emit success notification', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = buildValidSectionPayload();
      const file = makeJsonFile(payload);

      const result = await service.processFile(file, neverAccept);

      expect(sectionServiceMock.createOrUpdateSection).toHaveBeenCalledTimes(1);
      expect(result).not.toBeNull();
      expect(result?.uuid).toBe('sec-uuid-1');
      expect(messageServiceMock.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }));
    });

    it('should merge imported data on top of createEmptySection defaults', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = buildValidSectionPayload();
      const file = makeJsonFile(payload);

      const result = await service.processFile(file, neverAccept);

      // Fields from the payload are preserved
      expect(result?.name).toBe('Test Section');
      expect(result?.cable_name).toBe('ASTER600');
    });

    it('should merge supports on top of createEmptySupport defaults', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = buildValidSectionPayload();
      const file = makeJsonFile(payload);

      const result = await service.processFile(file, neverAccept);

      expect(result?.supports[0].number).toBe('1');
      expect(result?.supports[0].spanLength).toBe(100);
    });
  });

  // -------------------------------------------------------------------------
  // processFile() — UUID collision flow
  // -------------------------------------------------------------------------

  describe('processFile() — UUID collision flow', () => {
    it('should return null when user rejects collision replacement', async () => {
      const existing = { ...createEmptySection(), uuid: 'sec-uuid-1', name: 'Existing' } as Section;
      service.setStudyContext(buildMockStudy([existing]));
      const file = makeJsonFile(buildValidSectionPayload());

      const result = await service.processFile(file, neverAccept);

      expect(result).toBeNull();
      expect(sectionServiceMock.deleteSection).not.toHaveBeenCalled();
      expect(sectionServiceMock.createOrUpdateSection).not.toHaveBeenCalled();
    });

    it('should delete existing section and re-create when user accepts collision replacement', async () => {
      const existing = { ...createEmptySection(), uuid: 'sec-uuid-1', name: 'Existing' } as Section;
      service.setStudyContext(buildMockStudy([existing]));
      const file = makeJsonFile(buildValidSectionPayload());

      const result = await service.processFile(file, alwaysAccept);

      expect(sectionServiceMock.deleteSection).toHaveBeenCalledWith(expect.anything(), existing);
      expect(sectionServiceMock.createOrUpdateSection).toHaveBeenCalledTimes(1);
      expect(result).not.toBeNull();
    });

    it('should throw PERSISTENCE_ERROR when deleteSection fails during collision replacement', async () => {
      const existing = { ...createEmptySection(), uuid: 'sec-uuid-1', name: 'Existing' } as Section;
      service.setStudyContext(buildMockStudy([existing]));
      sectionServiceMock.deleteSection.mockRejectedValue(new Error('delete failed'));
      const file = makeJsonFile(buildValidSectionPayload());

      await expect(service.processFile(file, alwaysAccept)).rejects.toMatchObject({
        code: 'PERSISTENCE_ERROR',
        stage: 'PERSISTENCE'
      });
      expect(loggerSpy.error).toHaveBeenCalledWith('Error deleting existing section', expect.any(Error));
    });
  });

  // -------------------------------------------------------------------------
  // processFile() — persistence error
  // -------------------------------------------------------------------------

  describe('processFile() — persistence error', () => {
    it('should throw PERSISTENCE_ERROR when createOrUpdateSection fails', async () => {
      service.setStudyContext(buildMockStudy());
      sectionServiceMock.createOrUpdateSection.mockRejectedValue(new Error('db error'));
      const file = makeJsonFile(buildValidSectionPayload());

      await expect(service.processFile(file, neverAccept)).rejects.toMatchObject({
        code: 'PERSISTENCE_ERROR',
        stage: 'PERSISTENCE'
      });
      expect(loggerSpy.error).toHaveBeenCalledWith('Error persisting section', expect.any(Error));
    });

    it('should restore the existing section when re-creation fails after a collision replacement', async () => {
      const existing = { ...createEmptySection(), uuid: 'sec-uuid-1', name: 'Existing' } as Section;
      service.setStudyContext(buildMockStudy([existing]));
      sectionServiceMock.createOrUpdateSection
        .mockRejectedValueOnce(new Error('persist failed'))
        .mockResolvedValueOnce({ removedGeometryBoundObjects: false });
      const file = makeJsonFile(buildValidSectionPayload());

      await expect(service.processFile(file, alwaysAccept)).rejects.toMatchObject({
        code: 'PERSISTENCE_ERROR',
        stage: 'PERSISTENCE'
      });

      expect(sectionServiceMock.createOrUpdateSection).toHaveBeenCalledTimes(2);
      expect(sectionServiceMock.createOrUpdateSection).toHaveBeenNthCalledWith(2, expect.anything(), existing);
      expect(loggerSpy.error).toHaveBeenCalledWith('Error persisting section', expect.any(Error));
      expect(loggerSpy.error).not.toHaveBeenCalledWith(
        'Failed to restore section after failed replacement',
        expect.anything()
      );
    });

    it('should log an error when restoring the existing section also fails after a collision replacement', async () => {
      const existing = { ...createEmptySection(), uuid: 'sec-uuid-1', name: 'Existing' } as Section;
      service.setStudyContext(buildMockStudy([existing]));
      sectionServiceMock.createOrUpdateSection
        .mockRejectedValueOnce(new Error('persist failed'))
        .mockRejectedValueOnce(new Error('restore failed'));
      const file = makeJsonFile(buildValidSectionPayload());

      await expect(service.processFile(file, alwaysAccept)).rejects.toMatchObject({
        code: 'PERSISTENCE_ERROR',
        stage: 'PERSISTENCE'
      });

      expect(sectionServiceMock.createOrUpdateSection).toHaveBeenCalledTimes(2);
      expect(loggerSpy.error).toHaveBeenCalledWith('Error persisting section', expect.any(Error));
      expect(loggerSpy.error).toHaveBeenCalledWith(
        'Failed to restore section after failed replacement',
        expect.any(Error)
      );
    });
  });

  // -------------------------------------------------------------------------
  // setStudyContext() / studyContext signal
  // -------------------------------------------------------------------------

  describe('setStudyContext()', () => {
    it('should update the studyContext signal', () => {
      const study = buildMockStudy();
      service.setStudyContext(study);
      expect(service.studyContext()).toBe(study);
    });
  });

  // -------------------------------------------------------------------------
  // Legacy Section JSON — fallback intact
  // -------------------------------------------------------------------------

  describe('processFile() — legacy Section JSON fallback', () => {
    it('should still process a valid legacy section JSON (no cantons key)', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = buildValidSectionPayload();
      const file = makeJsonFile(payload);

      const result = await service.processFile(file, neverAccept);
      expect(result).not.toBeNull();
      expect(result?.uuid).toBe('sec-uuid-1');
    });

    it('should build the complete merged Section object, preserving unknown extra fields (full snapshot)', async () => {
      service.setStudyContext(buildMockStudy());
      const payload: Record<string, unknown> = {
        uuid: 'sec-uuid-legacy-1',
        name: 'Legacy Section',
        type: 'phase',
        cables_amount: 3,
        cable_name: 'ASTER600',
        branch_idr: '5',
        voltage_idr: '225kV',
        someUnknownField: 'should be preserved',
        supports: [
          {
            uuid: 'sup-uuid-1',
            number: '1',
            name: 'S1',
            spanLength: 100,
            spanAngle: 0,
            attachmentSet: 10,
            attachmentHeight: 20,
            heightBelowConsole: 2,
            towerModel: 'T1',
            cableType: null,
            armLength: 3,
            chainName: 'C1',
            chainLength: 5,
            chainWeight: 50,
            chainV: true,
            counterWeight: 1,
            supportFootAltitude: 100,
            attachmentPosition: '1',
            chainSurface: 0.5,
            spanAzimut: 10,
            footLongitude: 3,
            footLatitude: 45
          },
          {
            uuid: 'sup-uuid-2',
            number: '2',
            name: 'S2',
            spanLength: null,
            spanAngle: 0,
            attachmentSet: 11,
            attachmentHeight: 21,
            heightBelowConsole: 3,
            towerModel: 'T2',
            cableType: null,
            armLength: 4,
            chainName: 'C2',
            chainLength: 6,
            chainWeight: 60,
            chainV: false,
            counterWeight: 2,
            supportFootAltitude: 110,
            attachmentPosition: '2',
            chainSurface: 0.6,
            spanAzimut: 20,
            footLongitude: 4,
            footLatitude: 46
          }
        ]
      };

      const result = await service.processFile(makeJsonFile(payload), neverAccept);

      const { uuid, created_at, updated_at, ...rest } = result as unknown as Record<string, unknown>;
      expect(uuid).toBe('sec-uuid-legacy-1');
      expect(typeof created_at).toBe('string');
      expect(typeof updated_at).toBe('string');

      const { uuid: _pu, ...expectedRest } = payload;
      const {
        uuid: _du,
        created_at: _dc,
        updated_at: _dup,
        supports: _ds,
        ...emptySectionDefaults
      } = createEmptySection();

      // A raw `.json` section is a legacy file: it is upgraded and its geolocation is always removed.
      expect(rest).toEqual(
        stripLocalization({
          ...emptySectionDefaults,
          ...expectedRest,
          data_version: DATA_MODEL_VERSION
        } as unknown as Section)
      );
      expect((rest['supports'] as Support[]).map((support) => support.spanAzimut)).toEqual([null, null]);
    });

    it('should throw VALIDATION_ERROR when the "supports" key is absent', async () => {
      service.setStudyContext(buildMockStudy());
      const { supports: _supports, ...payloadWithoutSupports } = buildValidSectionPayload();

      await expect(service.processFile(makeJsonFile(payloadWithoutSupports), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION',
        message: expect.stringContaining('supports')
      });
    });

    it('should throw VALIDATION_ERROR when "supports" is an empty array', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = { ...buildValidSectionPayload(), supports: [] };

      await expect(service.processFile(makeJsonFile(payload), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION',
        message: expect.stringContaining('supports')
      });
    });

    it('should throw VALIDATION_ERROR when "supports" is not an array', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = { ...buildValidSectionPayload(), supports: 'not-an-array' };

      await expect(service.processFile(makeJsonFile(payload), neverAccept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION',
        message: expect.stringContaining('supports')
      });
    });

    it('should generate a UUID when the imported uuid is not a string', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = { ...buildValidSectionPayload(), uuid: 12345 };

      const result = await service.processFile(makeJsonFile(payload), neverAccept);

      expect(result?.uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('should trim a string uuid with surrounding whitespace', async () => {
      service.setStudyContext(buildMockStudy());
      const payload = { ...buildValidSectionPayload(), uuid: '  sec-uuid-1  ' };

      const result = await service.processFile(makeJsonFile(payload), neverAccept);

      expect(result?.uuid).toBe('sec-uuid-1');
    });
  });

  describe('processFile() — addSupportNamesIfAbsent', () => {
    beforeEach(() => {
      service.setStudyContext(buildMockStudy());
    });

    it('should not call addSupportNamesIfAbsent for legacy JSON import', async () => {
      const file = makeJsonFile(buildValidSectionPayload());
      await service.processFile(file, neverAccept);

      expect(attachmentServiceMock.addSupportNamesIfAbsent).not.toHaveBeenCalled();
    });
  });
});
