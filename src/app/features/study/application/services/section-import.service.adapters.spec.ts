/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { TranslocoService } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';
import { SectionService } from '@services/section/section.service';
import { Task } from '@services/worker_python/tasks/types';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Section, Study } from '@shared/domain';
import { createEmptySection, createEmptySupport } from '@shared/domain/helpers/sections.helpers';
import {
  SECTION_IMPORT_ADAPTERS,
  SectionImportAdapter,
  SectionImportPayload
} from '@shared/import/section-adapter/section-import-adapter';
import { SectionImportService } from './section-import.service';
import { AttachmentService } from '@shared/catalog/services/attachment.service';
import { AttachmentCorrectionService } from './catalog-correction/attachment-correction.service';
import { ChainCorrectionService } from './catalog-correction/chain-correction.service';
import { LineCorrectionService } from './catalog-correction/line-correction.service';
import { MaintenanceCorrectionService } from './catalog-correction/maintenance-correction.service';

// jsdom does not implement File.prototype.text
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

const makeFile = (content: string, name = 'section.fake'): File => new File([content], name);
const accept = () => Promise.resolve(true);

const buildSection = (overrides: Partial<Section> = {}): Section => ({
  ...createEmptySection(),
  uuid: 'sec-1',
  name: 'Adapter Section',
  type: 'phase',
  cables_amount: 1,
  cable_name: 'ASTER570',
  supports: [
    { ...createEmptySupport(), number: '1', spanLength: 100, spanAngle: 0, chainLength: 1, attachmentHeight: 20 },
    { ...createEmptySupport(), number: '2', spanLength: null, spanAngle: 0, chainLength: 1, attachmentHeight: 20 }
  ],
  ...overrides
});

const buildStudy = (sections: Section[] = []): Study => ({
  uuid: 'study-1',
  author_email: 'test@test.com',
  title: 'Study',
  shareable: false,
  created_at_offline: new Date().toISOString(),
  updated_at_offline: new Date().toISOString(),
  saved: true,
  sections
});

const buildAdapter = (overrides: Partial<SectionImportAdapter> = {}): SectionImportAdapter => ({
  id: 'fake',
  formatLabel: 'Fake',
  extensions: ['.fake'],
  canHandle: () => true,
  extractUuid: () => 'sec-1',
  import: () => Promise.resolve({ section: buildSection() }),
  ...overrides
});

describe('SectionImportService — adapter orchestration', () => {
  let service: SectionImportService;
  let adapters: SectionImportAdapter[];
  let sectionServiceMock: { createOrUpdateSection: ReturnType<typeof vi.fn>; deleteSection: ReturnType<typeof vi.fn> };
  let notificationMock: Record<'success' | 'info' | 'warning' | 'error', ReturnType<typeof vi.fn>>;
  let loggerMock: Record<'error' | 'warn' | 'log' | 'info', ReturnType<typeof vi.fn>>;
  let runTaskMock: ReturnType<typeof vi.fn>;
  let attachmentServiceMock: { addSupportNamesIfAbsent: ReturnType<typeof vi.fn> };
  let maintenanceCorrectionMock: { correctMaintenance: ReturnType<typeof vi.fn> };
  let lineCorrectionMock: { correctVoltage: ReturnType<typeof vi.fn> };
  let attachmentCorrectionMock: { correctSupports: ReturnType<typeof vi.fn> };
  let chainCorrectionMock: { correctSupports: ReturnType<typeof vi.fn> };

  const configure = (list: SectionImportAdapter[]) => {
    adapters = list;
    TestBed.configureTestingModule({
      providers: [
        SectionImportService,
        { provide: SECTION_IMPORT_ADAPTERS, useValue: adapters },
        { provide: SectionService, useValue: sectionServiceMock },
        { provide: NotificationService, useValue: notificationMock },
        { provide: LoggerService, useValue: loggerMock },
        { provide: WorkerPythonService, useValue: { runTask: runTaskMock, ready: true } },
        { provide: AttachmentService, useValue: attachmentServiceMock },
        { provide: MaintenanceCorrectionService, useValue: maintenanceCorrectionMock },
        { provide: LineCorrectionService, useValue: lineCorrectionMock },
        { provide: AttachmentCorrectionService, useValue: attachmentCorrectionMock },
        { provide: ChainCorrectionService, useValue: chainCorrectionMock },
        { provide: TranslocoService, useValue: { translate: (key: string) => key } }
      ]
    });
    service = TestBed.inject(SectionImportService);
    service.setStudyContext(buildStudy());
  };

  beforeEach(() => {
    sectionServiceMock = {
      createOrUpdateSection: vi.fn().mockResolvedValue(undefined),
      deleteSection: vi.fn().mockResolvedValue(undefined)
    };
    notificationMock = { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() };
    loggerMock = { error: vi.fn(), warn: vi.fn(), log: vi.fn(), info: vi.fn() };
    runTaskMock = vi.fn();
    attachmentServiceMock = { addSupportNamesIfAbsent: vi.fn().mockResolvedValue(undefined) };
    maintenanceCorrectionMock = { correctMaintenance: vi.fn((section: Section) => Promise.resolve(section)) };
    lineCorrectionMock = { correctVoltage: vi.fn((section: Section) => Promise.resolve(section)) };
    attachmentCorrectionMock = {
      correctSupports: vi.fn((supports: Section['supports']) =>
        Promise.resolve({ supports, hasMissingCatalogEntries: false })
      )
    };
    chainCorrectionMock = { correctSupports: vi.fn((supports: Section['supports']) => Promise.resolve(supports)) };
  });

  describe('accepts()', () => {
    it('should accept the extensions declared by any adapter, case-insensitively', () => {
      configure([buildAdapter({ extensions: ['.fake'] }), buildAdapter({ extensions: ['.other'] })]);

      expect(service.accepts(new File([], 'a.FAKE'))).toBe(true);
      expect(service.accepts(new File([], 'a.other'))).toBe(true);
      expect(service.accepts(new File([], 'a.json'))).toBe(false);
    });
  });

  describe('adapter selection', () => {
    it('should use the first adapter that handles the content', async () => {
      const first = buildAdapter({ id: 'first', canHandle: () => false, import: vi.fn() });
      const second = buildAdapter({ id: 'second', import: vi.fn().mockResolvedValue({ section: buildSection() }) });
      const third = buildAdapter({ id: 'third', import: vi.fn() });
      configure([first, second, third]);

      await service.processFile(makeFile('{}'), accept);

      expect(second.import).toHaveBeenCalledTimes(1);
      expect(first.import).not.toHaveBeenCalled();
      expect(third.import).not.toHaveBeenCalled();
    });

    it('should hand the decoded text and parsed JSON to the adapter', async () => {
      const importFn = vi.fn().mockResolvedValue({ section: buildSection() });
      configure([buildAdapter({ import: importFn })]);

      await service.processFile(makeFile('{"a":1}', 'x.fake'), accept);

      expect(importFn).toHaveBeenCalledWith({ fileName: 'x.fake', text: '{"a":1}', json: { a: 1 } });
    });

    it('should reject content no adapter recognizes with FILE_TYPE_NOT_ALLOWED', async () => {
      configure([buildAdapter({ canHandle: () => false })]);

      await expect(service.processFile(makeFile('{}'), accept)).rejects.toMatchObject({
        code: 'FILE_TYPE_NOT_ALLOWED',
        stage: 'FILE_VALIDATION',
        message: 'section-import.no-matching-adapter'
      });
    });

    it('should report FILE_PARSE_ERROR when nothing handles a file that is not valid JSON', async () => {
      configure([buildAdapter({ canHandle: () => false })]);

      await expect(service.processFile(makeFile('{oops'), accept)).rejects.toMatchObject({
        code: 'FILE_PARSE_ERROR',
        stage: 'PARSING'
      });
    });
  });

  describe('checkCollision()', () => {
    it('should use the UUID extracted by the matching adapter', async () => {
      const existing = buildSection({ uuid: 'from-adapter', name: 'Existing' });
      configure([buildAdapter({ extractUuid: () => 'from-adapter' })]);
      service.setStudyContext(buildStudy([existing]));

      expect(await service.checkCollision(makeFile('{}'))).toEqual({ uuid: 'from-adapter', label: 'Existing' });
    });

    it('should return null when no adapter matches or the adapter finds no UUID', async () => {
      configure([buildAdapter({ canHandle: () => false })]);
      expect(await service.checkCollision(makeFile('{}'))).toBeNull();

      TestBed.resetTestingModule();
      configure([buildAdapter({ extractUuid: () => null })]);
      expect(await service.checkCollision(makeFile('{}'))).toBeNull();
    });
  });

  describe('adapter errors', () => {
    it('should pass an adapter ImportError through unchanged', async () => {
      const adapterError = { code: 'MY_ADAPTER_ERROR', message: 'adapter message', stage: 'VALIDATION' };
      configure([buildAdapter({ import: () => Promise.reject(adapterError) })]);

      await expect(service.processFile(makeFile('{}'), accept)).rejects.toBe(adapterError);
    });

    it('should wrap an unexpected failure into a MAPPING_ERROR and log it', async () => {
      const cause = new Error('boom');
      configure([buildAdapter({ id: 'broken', import: () => Promise.reject(cause) })]);

      await expect(service.processFile(makeFile('{}'), accept)).rejects.toMatchObject({
        code: 'MAPPING_ERROR',
        stage: 'MAPPING',
        cause
      });
      expect(loggerMock.error).toHaveBeenCalledWith('Section import adapter "broken" failed', cause);
    });
  });

  describe('generic validation of the adapter output', () => {
    it('should reject a section missing required fields, whatever the adapter', async () => {
      configure([buildAdapter({ import: () => Promise.resolve({ section: buildSection({ name: '' }) }) })]);

      await expect(service.processFile(makeFile('{}'), accept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        message: expect.stringContaining('name')
      });
      expect(sectionServiceMock.createOrUpdateSection).not.toHaveBeenCalled();
    });

    const outOfBounds = (): SectionImportPayload => {
      const section = buildSection();
      section.supports[0].spanLength = 6000;
      return { section };
    };

    it('should enforce the supports bounds', async () => {
      configure([buildAdapter({ import: () => Promise.resolve(outOfBounds()) })]);

      await expect(service.processFile(makeFile('{}'), accept)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        message: 'section-import.validation-supports-bounds'
      });
    });

    it('should validate the adapter output before any catalog correction', async () => {
      configure([
        buildAdapter({
          import: () => Promise.resolve({ ...outOfBounds(), applyCatalogCorrections: true })
        })
      ]);

      await expect(service.processFile(makeFile('{}'), accept)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
      expect(maintenanceCorrectionMock.correctMaintenance).not.toHaveBeenCalled();
      expect(attachmentServiceMock.addSupportNamesIfAbsent).not.toHaveBeenCalled();
    });
  });

  describe('catalog correction', () => {
    it('should not correct nor register anything when the adapter does not ask for it', async () => {
      configure([buildAdapter()]);

      await service.processFile(makeFile('{}'), accept);

      expect(maintenanceCorrectionMock.correctMaintenance).not.toHaveBeenCalled();
      expect(lineCorrectionMock.correctVoltage).not.toHaveBeenCalled();
      expect(attachmentCorrectionMock.correctSupports).not.toHaveBeenCalled();
      expect(chainCorrectionMock.correctSupports).not.toHaveBeenCalled();
      expect(attachmentServiceMock.addSupportNamesIfAbsent).not.toHaveBeenCalled();
    });

    it('should run every catalog correction in order and persist the corrected section', async () => {
      const calls: string[] = [];
      maintenanceCorrectionMock.correctMaintenance.mockImplementation((section: Section) => {
        calls.push('maintenance');
        return Promise.resolve({ ...section, maintenance_center_id: 'center-id' });
      });
      lineCorrectionMock.correctVoltage.mockImplementation((section: Section) => {
        calls.push('line');
        return Promise.resolve({ ...section, voltage_idr: '225 KV' });
      });
      attachmentCorrectionMock.correctSupports.mockImplementation((supports: Section['supports']) => {
        calls.push('attachment');
        return Promise.resolve({
          supports: supports.map((s) => ({ ...s, armLength: 9 })),
          hasMissingCatalogEntries: false
        });
      });
      chainCorrectionMock.correctSupports.mockImplementation((supports: Section['supports']) => {
        calls.push('chain');
        return Promise.resolve(supports.map((s) => ({ ...s, chainWeight: 7 })));
      });
      attachmentServiceMock.addSupportNamesIfAbsent.mockImplementation(() => {
        calls.push('support-names');
        return Promise.resolve();
      });
      configure([
        buildAdapter({ import: () => Promise.resolve({ section: buildSection(), applyCatalogCorrections: true }) })
      ]);

      const result = await service.processFile(makeFile('{}'), accept);

      expect(calls).toEqual(['maintenance', 'line', 'attachment', 'chain', 'support-names']);
      expect(result?.maintenance_center_id).toBe('center-id');
      expect(result?.voltage_idr).toBe('225 KV');
      expect(result?.supports.every((s) => s.armLength === 9 && s.chainWeight === 7)).toBe(true);
      expect(sectionServiceMock.createOrUpdateSection).toHaveBeenCalledWith(expect.anything(), result);
    });

    it('should register the support names and towers of the corrected supports', async () => {
      const section = buildSection();
      section.supports[0] = { ...section.supports[0], name: 'FAKE-SUP-A', towerModel: 'FAKE-TOWER' };
      configure([buildAdapter({ import: () => Promise.resolve({ section, applyCatalogCorrections: true }) })]);

      await service.processFile(makeFile('{}'), accept);

      expect(attachmentServiceMock.addSupportNamesIfAbsent).toHaveBeenCalledWith([
        { supportName: 'FAKE-SUP-A', supportTower: 'FAKE-TOWER' }
      ]);
    });

    it('should add one catalog warning notice when a support is missing from the attachment catalog', async () => {
      attachmentCorrectionMock.correctSupports.mockImplementation((supports: Section['supports']) =>
        Promise.resolve({ supports, hasMissingCatalogEntries: true })
      );
      configure([
        buildAdapter({ import: () => Promise.resolve({ section: buildSection(), applyCatalogCorrections: true }) })
      ]);

      await service.processFile(makeFile('{}'), accept);

      expect(notificationMock.warning).toHaveBeenCalledTimes(1);
      expect(notificationMock.warning).toHaveBeenCalledWith('section-import.catalog-missing-warning');
    });

    it('should turn a catalog failure into a MAPPING_ERROR and persist nothing', async () => {
      const cause = new Error('db down');
      maintenanceCorrectionMock.correctMaintenance.mockRejectedValue(cause);
      configure([
        buildAdapter({ import: () => Promise.resolve({ section: buildSection(), applyCatalogCorrections: true }) })
      ]);

      await expect(service.processFile(makeFile('{}'), accept)).rejects.toMatchObject({
        code: 'MAPPING_ERROR',
        stage: 'MAPPING',
        cause
      });
      expect(sectionServiceMock.createOrUpdateSection).not.toHaveBeenCalled();
    });

    it('should correct before reprojecting the coordinates', async () => {
      const coordinates = { crs: 'WGS84' as const, x: [3.1, 3.2], y: [45.1, 45.2] };
      attachmentCorrectionMock.correctSupports.mockImplementation((supports: Section['supports']) =>
        Promise.resolve({ supports: supports.map((s) => ({ ...s, armLength: 9 })), hasMissingCatalogEntries: false })
      );
      configure([
        buildAdapter({
          import: () => Promise.resolve({ section: buildSection(), coordinates, applyCatalogCorrections: true })
        })
      ]);

      const result = await service.processFile(makeFile('{}'), accept);

      expect(result?.supports.map((s) => [s.armLength, s.footLatitude])).toEqual([
        [9, 45.1],
        [9, 45.2]
      ]);
    });
  });

  describe('coordinates', () => {
    it('should apply WGS84 coordinates as foot positions and validate them with Python', async () => {
      const coordinates = { crs: 'WGS84' as const, x: [3.1, 3.2], y: [45.1, 45.2] };
      configure([buildAdapter({ import: () => Promise.resolve({ section: buildSection(), coordinates }) })]);
      runTaskMock.mockResolvedValue({
        result: { azimuth: [90], startAzimuth: 12, positionErrorMeter: [0, 0.2] },
        error: null,
        diagnostics: []
      });

      const result = await service.processFile(makeFile('{}'), accept);

      expect(result?.supports.map((s) => [s.footLatitude, s.footLongitude])).toEqual([
        [45.1, 3.1],
        [45.2, 3.2]
      ]);
      expect(runTaskMock.mock.calls[0][0]).toBe(Task.validateGpsPositions);
      expect(result?.position_error_meters).toEqual([0, 0.2]);
    });

    it('should skip incomplete WGS84 coordinates and keep the section unchanged', async () => {
      const coordinates = { crs: 'WGS84' as const, x: [3.1, null], y: [45.1, 45.2] };
      configure([buildAdapter({ import: () => Promise.resolve({ section: buildSection(), coordinates }) })]);

      const result = await service.processFile(makeFile('{}'), accept);

      expect(result?.supports[0].footLatitude).toBeNull();
      expect(loggerMock.warn).toHaveBeenCalled();
    });

    it('should skip incomplete Lambert93 coordinates without calling Python', async () => {
      const coordinates = { crs: 'LAMBERT93' as const, x: [1, null], y: [1, 2] };
      configure([buildAdapter({ import: () => Promise.resolve({ section: buildSection(), coordinates }) })]);

      const result = await service.processFile(makeFile('{}'), accept);

      expect(result?.position_error_meters).toBeNull();
      expect(runTaskMock).not.toHaveBeenCalled();
      expect(loggerMock.error).toHaveBeenCalled();
    });
  });

  describe("line angles rebuilt from the coordinates (lineAngles: 'from-coordinates')", () => {
    /** Three supports without any line angle. */
    const buildSectionWithoutAngles = (): Section =>
      buildSection({
        supports: [1, 2, 3].map((n) => ({
          ...createEmptySupport(),
          number: String(n),
          spanLength: n === 3 ? null : 100,
          spanAngle: null,
          chainLength: 1,
          attachmentHeight: 20
        }))
      });
    const importWithoutAngles = (coordinates?: SectionImportPayload['coordinates']) => {
      configure([
        buildAdapter({
          import: () =>
            Promise.resolve({ section: buildSectionWithoutAngles(), coordinates, lineAngles: 'from-coordinates' })
        })
      ]);
      return service.processFile(makeFile('{}'), accept);
    };
    const wgs84 = { crs: 'WGS84' as const, x: [3, 3.1, 3.2], y: [45, 45.1, 45.2] };

    it('should import the section with the derived line angles and the position notice', async () => {
      runTaskMock.mockResolvedValue({
        result: { azimuth: [0, 90], startAzimuth: 0, positionErrorMeter: [0, 0.1, 1.5] },
        error: null,
        diagnostics: []
      });

      const result = await importWithoutAngles(wgs84);

      expect(result?.supports.map((s) => s.spanAngle)).toEqual([0, 100, 0]);
      expect(sectionServiceMock.createOrUpdateSection).toHaveBeenCalled();
      expect(notificationMock.warning).toHaveBeenCalledWith('section-import.position-error-notice');
    });

    it.each([
      ['missing', undefined],
      ['incomplete', { ...wgs84, x: [3, null, 3.2] }],
      ['degenerate', { ...wgs84, x: [3, 3, 3.2], y: [45, 45, 45.2] }]
    ])('should reject %s coordinates before any reprojection', async (_label, coordinates) => {
      const error = await importWithoutAngles(coordinates).catch((e: unknown) => e);

      expect(error).toMatchObject({
        code: 'VALIDATION_ERROR',
        stage: 'VALIDATION',
        message: 'section-import.validation-line-angles-coordinates'
      });
      expect(runTaskMock).not.toHaveBeenCalled();
    });

    it('should reject the section when the line angles cannot be rebuilt, instead of saving a straight line', async () => {
      runTaskMock.mockResolvedValue({ result: null, error: 'CALCULATION_ERROR', diagnostics: [] });

      const error = await importWithoutAngles(wgs84).catch((e: unknown) => e);

      expect(error).toMatchObject({ code: 'VALIDATION_ERROR', stage: 'VALIDATION' });
      expect(sectionServiceMock.createOrUpdateSection).not.toHaveBeenCalled();
    });

    it('should still require the line angles when the adapter provides them', async () => {
      configure([buildAdapter({ import: () => Promise.resolve({ section: buildSectionWithoutAngles() }) })]);

      const error = await service.processFile(makeFile('{}'), accept).catch((e: unknown) => e);

      expect(error).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.stringContaining('spanAngle') });
    });
  });

  describe('span azimuth and position error after Lambert93 reprojection', () => {
    const mockReprojection = (azimuth: number[], positionErrorMeter: number[] = [0, 0.5]) =>
      runTaskMock.mockImplementation(() => {
        const localization = { latitude: [45, 45.1], longitude: [3, 3.1], azimuth, lambert_x: [], lambert_y: [] };
        return Promise.resolve({
          result: { localization, positionErrorMeter, startAzimuth: 0 },
          error: null,
          diagnostics: []
        });
      });
    const importWithFileAzimuth = (spanAzimut: number | null) => {
      const section = buildSection();
      section.supports[0] = { ...section.supports[0], spanAzimut };
      configure([
        buildAdapter({
          import: () => Promise.resolve({ section, coordinates: { crs: 'LAMBERT93' as const, x: [1, 2], y: [3, 4] } })
        })
      ]);
      return service.processFile(makeFile('{}'), accept);
    };

    it('should overwrite the file azimuth, log the error vector and warn above the threshold', async () => {
      mockReprojection([92]);

      const result = await importWithFileAzimuth(90);

      expect(result?.supports[0].spanAzimut).toBe(92);
      expect(loggerMock.info).toHaveBeenCalledWith(expect.any(String), [2, null]);
      expect(notificationMock.warning).toHaveBeenCalledWith('section-import.azimuth-reprojection-notice');
    });

    it('should show an info notice when the azimuth gap equals the threshold', async () => {
      mockReprojection([91]);

      await importWithFileAzimuth(90);

      expect(notificationMock.info).toHaveBeenCalledWith('section-import.azimuth-reprojection-notice');
      expect(notificationMock.warning).not.toHaveBeenCalledWith('section-import.azimuth-reprojection-notice');
    });

    it('should show an info notice when the azimuth gap is within the threshold', async () => {
      mockReprojection([90.5]);

      await importWithFileAzimuth(90);

      expect(notificationMock.info).toHaveBeenCalledWith('section-import.azimuth-reprojection-notice');
      expect(notificationMock.warning).not.toHaveBeenCalledWith('section-import.azimuth-reprojection-notice');
    });

    it('should neither log nor show an azimuth notice when the file has no azimuth', async () => {
      mockReprojection([90.5]);

      await importWithFileAzimuth(null);

      expect(loggerMock.info).not.toHaveBeenCalledWith(
        'Span azimuth error vector after reprojection (deg)',
        expect.anything()
      );
      expect(notificationMock.info).not.toHaveBeenCalledWith('section-import.azimuth-reprojection-notice');
      expect(notificationMock.warning).not.toHaveBeenCalledWith('section-import.azimuth-reprojection-notice');
    });

    it('should show an info position notice when the maximum position error equals the threshold', async () => {
      mockReprojection([90], [0, 1]);

      const result = await importWithFileAzimuth(90);

      expect(result?.position_error_meters).toEqual([0, 1]);
      expect(loggerMock.info).toHaveBeenCalledWith(expect.any(String), [0, 1]);
      expect(notificationMock.info).toHaveBeenCalledWith('section-import.position-error-notice');
    });

    it('should show a warning position notice when the maximum position error exceeds the threshold', async () => {
      mockReprojection([90], [0, 1.5]);

      await importWithFileAzimuth(90);

      expect(notificationMock.warning).toHaveBeenCalledWith('section-import.position-error-notice');
    });

    it('should show no position notice when no finite position error was computed', async () => {
      mockReprojection([90], [null as unknown as number, NaN]);

      const result = await importWithFileAzimuth(90);

      expect(result?.position_error_meters).toEqual([null, null]);
      expect(notificationMock.info).not.toHaveBeenCalledWith('section-import.position-error-notice');
      expect(notificationMock.warning).not.toHaveBeenCalledWith('section-import.position-error-notice');
    });
  });

  describe('notifications', () => {
    it('should show the success toast then the adapter notices by severity', async () => {
      const notices = [
        { severity: 'warning' as const, message: 'careful' },
        { severity: 'info' as const, message: 'fyi' }
      ];
      configure([buildAdapter({ import: () => Promise.resolve({ section: buildSection(), notices }) })]);

      await service.processFile(makeFile('{}'), accept);

      expect(notificationMock.success).toHaveBeenCalledWith('section-import.import-success');
      expect(notificationMock.warning).toHaveBeenCalledWith('careful');
      expect(notificationMock.info).toHaveBeenCalledWith('fyi');
    });
  });
});
