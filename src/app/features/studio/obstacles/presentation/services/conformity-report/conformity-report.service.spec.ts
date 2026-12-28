/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import jsPDF from 'jspdf';
import Plotly from 'plotly.js-dist-min';

import { FileExportTarget } from '@core/services/file-export/file-export.interfaces';
import { FileExportService } from '@core/services/file-export/file-export.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { PAGE_MARGIN } from '@shared/pdf/pdf-layout.constantes';

import {
  CONFORMITY_REPORT_DIAGRAM_SIZE,
  CONFORMITY_REPORT_FILE_PICKER_TYPES,
  CONFORMITY_REPORT_IMAGE_SIZE
} from './conformity-report.constantes';
import { ConformityReportData } from './conformity-report.interfaces';
import { ConformityReportService } from './conformity-report.service';

vi.mock('plotly.js-dist-min', () => ({
  default: { toImage: vi.fn().mockResolvedValue('data:image/png;base64,AAAA') }
}));

vi.mock('jspdf', () => {
  const mockDoc = {
    setFont: vi.fn(),
    setFontSize: vi.fn(),
    setPage: vi.fn(),
    setLineWidth: vi.fn(),
    text: vi.fn(),
    line: vi.fn(),
    rect: vi.fn(),
    addPage: vi.fn(),
    addImage: vi.fn(),
    addFileToVFS: vi.fn(),
    addFont: vi.fn(),
    getNumberOfPages: vi.fn().mockReturnValue(1),
    internal: {
      write: vi.fn(),
      events: { subscribe: vi.fn() },
      pageSize: { getWidth: vi.fn().mockReturnValue(210), getHeight: vi.fn().mockReturnValue(297) }
    },
    getTextWidth: vi.fn().mockReturnValue(30),
    splitTextToSize: vi.fn().mockImplementation((text: string) => [text]),
    output: vi.fn(() => new Blob(['pdf']))
  };
  const mockJsPDF = vi.fn(function () {
    return mockDoc;
  });
  return { default: mockJsPDF, jsPDF: mockJsPDF };
});

const data: ConformityReportData = {
  generatedAt: new Date(2026, 11, 10, 14, 5),
  cartouche: {
    author: 'author@example.test',
    studyTitle: 'Fake study',
    studyDescription: '',
    cantonName: 'Canton',
    comment: '',
    icName: 'IC',
    chargeName: 'Load case',
    chargeDescription: ''
  },
  obstacle: {
    name: 'Oak',
    typeName: 'Isolated tree',
    pointLabel: 'Point 1',
    spanLabel: '12-13',
    referenceSupportLabel: '12',
    distanceToRefSupport: 10,
    altitude: 100,
    distanceToLineAxis: 5
  },
  assumptions: {
    voltage: '90 KV',
    windZone: '200',
    windMinus: false,
    redZonePresence: false,
    repartitionTemperature: 65,
    lateralDistanceTemperature: 65
  },
  conformityType: 'cable_track',
  rules: [{ value: 'rule_a', label: 'AT' }],
  results: {
    rule_a: {
      overhangCableAltitude: 1,
      lateralCableAltitude: 1,
      overhangCableLineAxisDistance: 1,
      lateralCableLineAxisDistance: 1,
      overhangDistanceToComply: 1,
      lateralDistanceToComply: 1,
      overhangComplianceAltitude: 1,
      lateralComplianceLineAxisDistance: 1,
      conformityCompliance: true
    }
  },
  plot: {
    obstacle: { name: 'Oak', points: [{ x: 0, y: 0 }] },
    conformity: {
      rule_a: { zonePlot: { zonePoints: [], zoneBorder: [] }, points: [{ x: 1, y: 2, radius: 1 }] },
      rule_b: { zonePlot: { zonePoints: [], zoneBorder: [] }, points: [{ x: 3, y: 4, radius: 1 }] }
    }
  },
  ruleColors: { rule_a: '#a80000' }
};

const PICKED_TARGET: FileExportTarget = { filename: 'picked.pdf', mimeType: 'application/pdf', handle: null };

describe('ConformityReportService', () => {
  let service: ConformityReportService;
  let mockFileExport: { pickTarget: ReturnType<typeof vi.fn>; write: ReturnType<typeof vi.fn> };
  let mockNotification: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockFileExport = {
      pickTarget: vi.fn().mockResolvedValue(PICKED_TARGET),
      write: vi.fn().mockResolvedValue('saved')
    };
    mockNotification = { success: vi.fn(), error: vi.fn() };
    // Fonts are not served in tests
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 404 } as Response);

    TestBed.configureTestingModule({
      providers: [
        ConformityReportService,
        { provide: FileExportService, useValue: mockFileExport },
        { provide: NotificationService, useValue: mockNotification },
        { provide: LoggerService, useValue: { error: vi.fn(), log: vi.fn() } },
        { provide: TranslocoService, useValue: { translate: (key: string) => key, getActiveLang: () => 'fr' } }
      ]
    });
    service = TestBed.inject(ConformityReportService);
  });

  afterEach(() => vi.restoreAllMocks());

  it('should save the PDF where the user chooses and notify success', async () => {
    await service.generateReport(data);

    expect(mockFileExport.pickTarget).toHaveBeenCalledWith(
      'studio.conformity-report.title_Canton_Oak_2026-12-10 14-05.pdf',
      { mimeType: 'application/pdf', pickerTypes: CONFORMITY_REPORT_FILE_PICKER_TYPES }
    );
    expect(mockFileExport.write).toHaveBeenCalledWith(PICKED_TARGET, expect.any(Blob));
    expect(mockNotification.success).toHaveBeenCalled();
  });

  it('should open the picker before loading the fonts and drawing the diagrams', async () => {
    vi.mocked(Plotly.toImage).mockClear();

    await service.generateReport(data);

    const pickOrder = mockFileExport.pickTarget.mock.invocationCallOrder[0];
    expect(pickOrder).toBeLessThan(fetchSpy.mock.invocationCallOrder[0]);
    expect(pickOrder).toBeLessThan(vi.mocked(Plotly.toImage).mock.invocationCallOrder[0]);
    expect(mockFileExport.write.mock.invocationCallOrder[0]).toBeGreaterThan(
      vi.mocked(Plotly.toImage).mock.invocationCallOrder[0]
    );
  });

  it('should draw one diagram per checked conformity, showing that conformity alone', async () => {
    vi.mocked(Plotly.toImage).mockClear();

    await service.generateReport(data);

    expect(Plotly.toImage).toHaveBeenCalledTimes(1);
    const [figure, options] = vi.mocked(Plotly.toImage).mock.calls[0] as unknown as [
      { data: { name?: string }[] },
      object
    ];
    expect(figure.data.map((trace) => trace.name).filter(Boolean)).toEqual([
      'AT',
      'studio.conformity.cable-points-legend',
      'Oak'
    ]);
    expect(options).toEqual({ format: 'png', ...CONFORMITY_REPORT_IMAGE_SIZE });
  });

  it('should put each diagram at full size on its own landscape page', async () => {
    const doc = new jsPDF();
    vi.mocked(doc.addPage).mockClear();
    vi.mocked(doc.addImage).mockClear();

    await service.generateReport({
      ...data,
      rules: [...data.rules, { value: 'rule_b', label: 'CDT' }],
      results: { ...data.results, rule_b: data.results['rule_a'] }
    });

    const addPage = vi.mocked(doc.addPage).mock;
    const pageOrders = addPage.invocationCallOrder.filter(
      (_, index) => String(addPage.calls[index][1]) === 'landscape'
    );
    const [firstImage, secondImage] = vi.mocked(doc.addImage).mock.invocationCallOrder;
    expect(pageOrders).toHaveLength(2);
    expect(pageOrders[0]).toBeLessThan(firstImage);
    expect(pageOrders[1]).toBeGreaterThan(firstImage);
    expect(pageOrders[1]).toBeLessThan(secondImage);
    expect(doc.addImage).toHaveBeenLastCalledWith(
      expect.any(String),
      'PNG',
      PAGE_MARGIN.left,
      expect.any(Number),
      CONFORMITY_REPORT_DIAGRAM_SIZE.width,
      CONFORMITY_REPORT_DIAGRAM_SIZE.height,
      undefined,
      'FAST'
    );
  });

  it('should stay silent and build nothing when the user cancels the picker', async () => {
    vi.mocked(Plotly.toImage).mockClear();
    mockFileExport.pickTarget.mockResolvedValue('cancelled');

    await service.generateReport(data);

    expect(Plotly.toImage).not.toHaveBeenCalled();
    expect(mockFileExport.write).not.toHaveBeenCalled();
    expect(mockNotification.success).not.toHaveBeenCalled();
    expect(mockNotification.error).not.toHaveBeenCalled();
  });

  it('should notify an error and write nothing when the report cannot be built', async () => {
    await service.generateReport({ ...data, results: {} });

    expect(mockNotification.error).toHaveBeenCalledWith('common.failed-to-generate-report');
    expect(mockFileExport.write).not.toHaveBeenCalled();
  });
});
