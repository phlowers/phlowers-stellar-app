import { vi } from 'vitest';
import jsPDF from 'jspdf';

import { APP_NAME, CONTENT_WIDTH, PAGE_MARGIN, PARAGRAPH_INDENT } from '@shared/pdf/pdf-layout.constantes';
import { drawFooter, drawHeader, formatValue, loadImageAsBase64 } from '@shared/pdf/pdf-primitives.helpers';

import {
  drawStudySection,
  drawVtlWithoutGuyingSection,
  drawGuyingSection,
  drawVtlWithGuyingSection
} from './vtl-guying-report.helpers';
import { VtlGuyingReportData, PdfLabels } from './vtl-guying-report.interfaces';
import { DIAGRAM_WIDTH } from './vtl-guying-report.constantes';

const MOCK_LABELS: PdfLabels = {
  reportTitle: 'VTL & Guying report',
  studySectionTitle: 'Study and section',
  author: 'Author',
  date: 'Date',
  study: 'Study',
  section: 'Section',
  studyDescription: 'Description',
  sectionComment: 'Comment',
  initialCondition: 'Initial condition',
  chargeName: 'Load case',
  chargeDescription: 'Description',
  vtlWithoutGuyingTitle: 'VTL without guying',
  chargeV: 'V load',
  chargeH: 'H load',
  chargeL: 'L load',
  resultant: 'Resultant',
  guyingTitle: 'Guying',
  guyingSpan: 'Guyed span',
  referenceSupport: 'Reference support',
  supportType: 'Support type',
  altitude: 'Altitude',
  horizontalDistance: 'Horizontal distance',
  hasPulley: 'With pulley',
  yes: 'Yes',
  no: 'No',
  vtlWithGuyingTitle: 'VTL with guying',
  tensionInGuy: 'Tension in the guy wire',
  guyAngle: 'Guy wire angle / horizon',
  chargeVUnderConsole: 'V load under cantilever',
  chargeHUnderConsole: 'H load under cantilever',
  chargeLIfPulley: 'L load (if pulley)',
  comment: 'Comment',
  vtlWithGuyingExplanation1:
    'For a dead-end or a suspension without pulley, the tension in the guy wire balances longitudinal loads at cantilever level (no L).',
  vtlWithGuyingExplanation2:
    'For a suspension with pulley, the tension in the guy wire equals the maximum tension across all bundle cables and a longitudinal load appears.',
  pageLabel: 'Page'
};

function createMockDoc(): jsPDF {
  return {
    setFont: vi.fn(),
    setFontSize: vi.fn(),
    setLineWidth: vi.fn(),
    setDrawColor: vi.fn(),
    text: vi.fn(),
    line: vi.fn(),
    rect: vi.fn(),
    addImage: vi.fn(),
    getTextWidth: vi.fn().mockReturnValue(30),
    splitTextToSize: vi.fn().mockImplementation((text: string) => [text]),
    internal: { write: vi.fn() }
  } as unknown as jsPDF;
}

function createMockReportData(overrides: Partial<VtlGuyingReportData> = {}): VtlGuyingReportData {
  return {
    author: 'test@example.com',
    date: '20/05/2026',
    studyTitle: 'Test Study',
    studyDescription: 'A test study description',
    sectionName: 'Section A-B',
    sectionComment: 'Test section comment',
    initialConditionName: 'CI 1',
    chargeName: 'Charge 1',
    chargeDescription: 'Test charge description',
    guyingSpan: '42 - 43',
    referenceSupport: '42',
    supportType: 'Suspension',
    altitude: 150,
    horizontalDistance: 25,
    hasPulley: false,
    vtlChargeV: 1234.5678,
    vtlChargeH: 987.654,
    vtlChargeL: 456.789,
    vtlResultant: 1500.123,
    tensionInGuy: 2000.456,
    guyAngle: 35.789,
    chargeVUnderConsole: 1100.234,
    chargeHUnderConsole: 800.567,
    chargeLIfPulley: null,
    comment: 'Test comment',
    diagramImageBase64: 'data:image/png;base64,iVBORw0KGgo=',
    ...overrides
  };
}

describe('vtl-guying-report helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('formatValue', () => {
    it('should format a positive number with 3 decimals and unit', () => {
      expect(formatValue(123.456789, 'daN')).toBe('123.457 daN');
    });

    it('should format zero with 3 decimals and unit', () => {
      expect(formatValue(0, 'daN')).toBe('0.000 daN');
    });

    it('should format a negative number with 3 decimals and unit', () => {
      expect(formatValue(-42.1, 'm')).toBe('-42.100 m');
    });

    it('should return "-" when value is null', () => {
      expect(formatValue(null, 'daN')).toBe('-');
    });

    it('should return "-" when value is undefined', () => {
      expect(formatValue(undefined, '°')).toBe('-');
    });
  });

  describe('drawHeader', () => {
    it('should draw the app name and report title', () => {
      const doc = createMockDoc();
      const nextY = drawHeader(doc, '20/05/2026', MOCK_LABELS.reportTitle);

      expect(doc.setFont).toHaveBeenCalledWith('Nunito', 'bold');
      expect(doc.text).toHaveBeenCalledWith(APP_NAME, expect.any(Number), expect.any(Number), { align: 'right' });
      expect(doc.text).toHaveBeenCalledWith(MOCK_LABELS.reportTitle, expect.any(Number), expect.any(Number));
      expect(doc.line).toHaveBeenCalled();
      expect(nextY).toBeGreaterThan(0);
    });

    it('should return a Y position greater than the starting margin', () => {
      const doc = createMockDoc();
      const nextY = drawHeader(doc, '20/05/2026', MOCK_LABELS.reportTitle);
      expect(nextY).toBeGreaterThan(15);
    });
  });

  describe('drawFooter', () => {
    it('should draw the page number at bottom right', () => {
      const doc = createMockDoc();
      drawFooter(doc, `${MOCK_LABELS.pageLabel} 1 / 1`);

      expect(doc.setFont).toHaveBeenCalledWith('Nunito', 'bold');
      expect(doc.text).toHaveBeenCalledWith(`${MOCK_LABELS.pageLabel} 1 / 1`, expect.any(Number), expect.any(Number), {
        align: 'right'
      });
    });
  });

  describe('drawStudySection', () => {
    it('should draw the section title with underline', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      const nextY = drawStudySection(doc, data, MOCK_LABELS, 40);

      expect(doc.text).toHaveBeenCalledWith(MOCK_LABELS.studySectionTitle, expect.any(Number), expect.any(Number));
      expect(doc.line).toHaveBeenCalled();
      expect(nextY).toBeGreaterThan(40);
    });

    it('should draw a separator line after the section', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawStudySection(doc, data, MOCK_LABELS, 40);

      expect(doc.rect).not.toHaveBeenCalled();
      expect(doc.line).toHaveBeenCalled();
    });

    it('should handle empty description gracefully', () => {
      const doc = createMockDoc();
      const data = createMockReportData({ studyDescription: '' });
      const nextY = drawStudySection(doc, data, MOCK_LABELS, 40);

      expect(nextY).toBeGreaterThan(40);
    });

    it('should use splitTextToSize for long descriptions', () => {
      const doc = createMockDoc();
      const data = createMockReportData({
        studyDescription: 'A very long description that should be wrapped across multiple lines in the PDF document'
      });
      drawStudySection(doc, data, MOCK_LABELS, 40);

      expect(doc.splitTextToSize).toHaveBeenCalled();
    });

    it('should wrap a long study title without overflowing section column', () => {
      const doc = createMockDoc();
      (doc.splitTextToSize as ReturnType<typeof vi.fn>).mockReturnValueOnce(['line1', 'line2']);
      const data = createMockReportData({ studyTitle: 'A'.repeat(100) });
      const nextY = drawStudySection(doc, data, MOCK_LABELS, 40);

      expect(doc.splitTextToSize).toHaveBeenCalled();
      expect(nextY).toBeGreaterThan(40);
    });

    it('should draw the author bullet row', () => {
      const doc = createMockDoc();
      const data = createMockReportData({ author: 'alice@test.com' });
      drawStudySection(doc, data, MOCK_LABELS, 40);

      const textCalls = (doc.text as unknown as { mock: { calls: unknown[][] } }).mock.calls;
      const authorLabelCall = textCalls.find((call) => {
        const text = call[0] as string;
        return typeof text === 'string' && text.includes(MOCK_LABELS.author);
      });
      expect(authorLabelCall).toBeDefined();
    });

    it('should draw every metadata label (author, study, description, section, comment, initial condition, load case)', () => {
      const doc = createMockDoc();
      drawStudySection(doc, createMockReportData(), MOCK_LABELS, 40);

      const calls = (doc.text as unknown as { mock: { calls: unknown[][] } }).mock.calls;
      const texts = calls.flatMap((c) => (Array.isArray(c[0]) ? (c[0] as string[]) : [String(c[0])]));
      for (const label of ['Author', 'Study', 'Description', 'Section', 'Comment', 'Initial condition', 'Load case']) {
        expect(texts.some((t) => t.includes(label))).toBe(true);
      }
    });
  });

  describe('drawVtlWithoutGuyingSection', () => {
    it('should draw the section title', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawVtlWithoutGuyingSection(doc, data, MOCK_LABELS, 80);

      expect(doc.text).toHaveBeenCalledWith(MOCK_LABELS.vtlWithoutGuyingTitle, expect.any(Number), expect.any(Number));
    });

    it('should draw separator line at the end', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawVtlWithoutGuyingSection(doc, data, MOCK_LABELS, 80);

      expect(doc.line).toHaveBeenCalled();
    });

    it('should return Y position greater than start', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      const nextY = drawVtlWithoutGuyingSection(doc, data, MOCK_LABELS, 80);

      expect(nextY).toBeGreaterThan(80);
    });

    it('should handle null values gracefully', () => {
      const doc = createMockDoc();
      const data = createMockReportData({
        vtlChargeV: null,
        vtlChargeH: null,
        vtlChargeL: null,
        vtlResultant: null
      });
      const nextY = drawVtlWithoutGuyingSection(doc, data, MOCK_LABELS, 80);

      expect(nextY).toBeGreaterThan(80);
    });

    it('should render Résultante value in bold', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawVtlWithoutGuyingSection(doc, data, MOCK_LABELS, 80);

      // chargeV, chargeH, chargeL each contribute 1 'normal' call for their value
      // Résultante uses boldValue=true, so it contributes 0 'normal' calls
      const calls = (doc.setFont as unknown as { mock: { calls: string[][] } }).mock.calls;
      const normalCount = calls.filter(([, style]) => style === 'normal').length;
      expect(normalCount).toBe(3);
    });
  });

  describe('drawGuyingSection', () => {
    it('should draw the section title', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawGuyingSection(doc, data, MOCK_LABELS, 110);

      expect(doc.text).toHaveBeenCalledWith(MOCK_LABELS.guyingTitle, expect.any(Number), expect.any(Number));
    });

    it('should add the diagram image when base64 is provided', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawGuyingSection(doc, data, MOCK_LABELS, 110);

      expect(doc.addImage).toHaveBeenCalledWith(
        data.diagramImageBase64,
        'SVG',
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        undefined,
        'FAST'
      );
    });

    it('should not add image when diagramImageBase64 is empty', () => {
      const doc = createMockDoc();
      const data = createMockReportData({ diagramImageBase64: '' });
      drawGuyingSection(doc, data, MOCK_LABELS, 110);

      expect(doc.addImage).not.toHaveBeenCalled();
    });

    it('should add diagram image aligned with right column at DIAGRAM_WIDTH', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawGuyingSection(doc, data, MOCK_LABELS, 110);

      const expectedImgX = PAGE_MARGIN.left + CONTENT_WIDTH / 2 + PARAGRAPH_INDENT;
      expect(doc.addImage).toHaveBeenCalledWith(
        data.diagramImageBase64,
        'SVG',
        expectedImgX,
        expect.any(Number),
        DIAGRAM_WIDTH,
        expect.any(Number),
        undefined,
        'FAST'
      );
    });

    it('should draw separator line at the end', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawGuyingSection(doc, data, MOCK_LABELS, 110);

      expect(doc.line).toHaveBeenCalled();
    });
  });

  describe('drawVtlWithGuyingSection', () => {
    it('should draw the section title', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawVtlWithGuyingSection(doc, data, MOCK_LABELS, 180);

      expect(doc.text).toHaveBeenCalledWith(MOCK_LABELS.vtlWithGuyingTitle, expect.any(Number), expect.any(Number));
    });

    it('should draw explanatory text in italic', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawVtlWithGuyingSection(doc, data, MOCK_LABELS, 180);

      expect(doc.setFont).toHaveBeenCalledWith('Nunito', 'italic');
    });

    it('should use splitTextToSize for explanatory text', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawVtlWithGuyingSection(doc, data, MOCK_LABELS, 180);

      expect(doc.splitTextToSize).toHaveBeenCalledWith(MOCK_LABELS.vtlWithGuyingExplanation1, expect.any(Number));
      expect(doc.splitTextToSize).toHaveBeenCalledWith(MOCK_LABELS.vtlWithGuyingExplanation2, expect.any(Number));
    });

    it('should handle null results gracefully', () => {
      const doc = createMockDoc();
      const data = createMockReportData({
        tensionInGuy: null,
        guyAngle: null,
        chargeVUnderConsole: null,
        chargeHUnderConsole: null,
        chargeLIfPulley: null
      });
      const nextY = drawVtlWithGuyingSection(doc, data, MOCK_LABELS, 180);

      expect(nextY).toBeGreaterThan(180);
    });

    it('should draw comment section', () => {
      const doc = createMockDoc();
      const data = createMockReportData({ comment: 'Important note' });
      drawVtlWithGuyingSection(doc, data, MOCK_LABELS, 180);

      expect(doc.splitTextToSize).toHaveBeenCalledWith('Important note', expect.any(Number));
    });

    it('should handle empty comment with fallback', () => {
      const doc = createMockDoc();
      const data = createMockReportData({ comment: '' });
      drawVtlWithGuyingSection(doc, data, MOCK_LABELS, 180);

      expect(doc.splitTextToSize).toHaveBeenCalledWith('-', expect.any(Number));
    });

    it('should render all result values (tension, angles, charges) in bold', () => {
      const doc = createMockDoc();
      const data = createMockReportData();
      drawVtlWithGuyingSection(doc, data, MOCK_LABELS, 180);

      // 5 result values use boldValue=true; only the comment wrapping helper uses 'normal' once
      const calls = (doc.setFont as unknown as { mock: { calls: string[][] } }).mock.calls;
      const normalCount = calls.filter(([, style]) => style === 'normal').length;
      expect(normalCount).toBe(1);
    });
  });

  describe('PO decimal precision', () => {
    function collectTexts(doc: jsPDF): string[] {
      const calls = (doc.text as unknown as { mock: { calls: unknown[][] } }).mock.calls;
      return calls.flatMap((c) => (Array.isArray(c[0]) ? (c[0] as string[]) : [String(c[0])]));
    }

    it('should render loads with 1 decimal in the VTL without guying section', () => {
      const doc = createMockDoc();
      drawVtlWithoutGuyingSection(doc, createMockReportData(), MOCK_LABELS, 80);

      const texts = collectTexts(doc);
      for (const expected of ['1234.6 daN', '987.7 daN', '456.8 daN', '1500.1 daN']) {
        expect(texts.some((t) => t.includes(expected))).toBe(true);
      }
    });

    it('should render altitude and horizontal distance with 2 decimals', () => {
      const doc = createMockDoc();
      drawGuyingSection(doc, createMockReportData({ altitude: 150, horizontalDistance: 25.456 }), MOCK_LABELS, 110);

      const texts = collectTexts(doc);
      expect(texts.some((t) => t.includes('150.00 m'))).toBe(true);
      expect(texts.some((t) => t.includes('25.46 m'))).toBe(true);
    });

    it('should render guy angle with 0 decimals and other results with 1 decimal', () => {
      const doc = createMockDoc();
      drawVtlWithGuyingSection(doc, createMockReportData({ chargeLIfPulley: 12.34 }), MOCK_LABELS, 180);

      const texts = collectTexts(doc);
      for (const expected of ['2000.5 daN', '36 °', '1100.2 daN', '800.6 daN', '12.3 daN']) {
        expect(texts.some((t) => t.includes(expected))).toBe(true);
      }
    });
  });

  describe('loadImageAsBase64', () => {
    it('should fetch the image and convert to base64', async () => {
      const mockBlob = new Blob(['fake-image-data'], { type: 'image/png' });
      const mockResponse = { ok: true, blob: vi.fn().mockResolvedValue(mockBlob) };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse as unknown as Response);

      const result = await loadImageAsBase64('img/test.png');

      expect(globalThis.fetch).toHaveBeenCalledWith('img/test.png');
      expect(result).toContain('data:');
    });

    it('should reject when fetch fails', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'));

      await expect(loadImageAsBase64('img/missing.png')).rejects.toThrow('Network error');
    });
  });
});
