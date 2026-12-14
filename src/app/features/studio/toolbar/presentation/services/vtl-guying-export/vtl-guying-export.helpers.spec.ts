/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  buildVtlAndGuyingCsv,
  buildVtlAndGuyingFilename,
  buildVtlWithoutGuyingCsv,
  buildVtlWithoutGuyingFilename,
  getSpanExportLabel,
  getSupportExportLabel
} from './vtl-guying-export.helpers';
import { VtlGuyingExportData } from './vtl-guying-export.interfaces';

const BOM = '\uFEFF';

const baseData = (overrides: Partial<VtlGuyingExportData> = {}): VtlGuyingExportData => ({
  guyingSpan: '12 - 13',
  referenceSupport: '12',
  supportType: 'Suspension',
  attachmentSet: 2,
  attachmentPosition: 'left',
  altitude: -10,
  horizontalDistance: 500,
  hasPulley: false,
  vtlChargeV: 449.04,
  vtlChargeH: -62.5,
  vtlChargeL: 0,
  vtlResultant: 453.2,
  tensionInGuy: 4811.26,
  chargeVUnderConsole: 500,
  chargeHUnderConsole: 0,
  chargeLIfPulley: 0,
  comment: '',
  ...overrides
});

const lines = (csv: string | null): string[] => (csv ?? '').replace(BOM, '').trimEnd().split('\r\n');

describe('buildVtlWithoutGuyingCsv', () => {
  it('builds the 9 columns in order, with a header and one data line', () => {
    const csv = lines(buildVtlWithoutGuyingCsv(baseData()));
    expect(csv).toEqual([
      'PORTEE;SUPPORT;TYPE_DE_SUPPORT;SET_ACCROCHE;POSITION_ACCROCHE;V_SANS_HAUBANAGE;H_SANS_HAUBANAGE;L_SANS_HAUBANAGE;R_SANS_HAUBANAGE',
      '12 - 13;12;Suspension;2;left;449;-62,5;0;453,2'
    ]);
  });

  it('starts with a UTF-8 BOM', () => {
    expect(buildVtlWithoutGuyingCsv(baseData())?.startsWith(BOM)).toBe(true);
  });

  it('leaves the attachment columns empty when the section has no attachment', () => {
    const csv = lines(buildVtlWithoutGuyingCsv(baseData({ attachmentSet: null, attachmentPosition: null })));
    expect(csv[1]).toBe('12 - 13;12;Suspension;;;449;-62,5;0;453,2');
  });

  it.each([
    ['vtlChargeV', { vtlChargeV: null }],
    ['vtlChargeH', { vtlChargeH: Number.NaN }],
    ['vtlChargeL', { vtlChargeL: Number.POSITIVE_INFINITY }],
    ['vtlResultant', { vtlResultant: null }],
    ['referenceSupport', { referenceSupport: '' }],
    ['supportType', { supportType: '' }]
  ])('returns null when %s is missing or not finite', (_name, overrides) => {
    expect(buildVtlWithoutGuyingCsv(baseData(overrides))).toBeNull();
  });

  it('prefixes the support numbers and the attachment position that a spreadsheet would run as a formula', () => {
    const cells = lines(
      buildVtlWithoutGuyingCsv(
        baseData({
          guyingSpan: '=1+1 - 13',
          referenceSupport: '@SUM(A1)',
          supportType: '-1',
          attachmentPosition: '+cmd'
        })
      )
    )[1].split(';');
    expect([cells[0], cells[1], cells[2], cells[4]]).toEqual(["'=1+1 - 13", "'@SUM(A1)", "'-1", "'+cmd"]);
  });

  it('ignores the guying inputs and results', () => {
    expect(
      buildVtlWithoutGuyingCsv(baseData({ altitude: null, horizontalDistance: null, tensionInGuy: null }))
    ).not.toBeNull();
  });
});

describe('buildVtlAndGuyingCsv', () => {
  it('builds the 17 columns in order, with a header and one data line', () => {
    const csv = lines(buildVtlAndGuyingCsv(baseData({ hasPulley: true, comment: 'A note' })));
    expect(csv[0].split(';')).toHaveLength(17);
    expect(csv[0]).toBe(
      'PORTEE;SUPPORT;TYPE_DE_SUPPORT;SET_ACCROCHE;POSITION_ACCROCHE;V_SANS_HAUBANAGE;H_SANS_HAUBANAGE;L_SANS_HAUBANAGE;R_SANS_HAUBANAGE;HAUBAN_ALTITUDE;HAUBAN_DISTANCE_H;HAUBAN_POULIE;TENSION_HAUBAN;V_AVEC_HAUBANAGE;H_AVEC_HAUBANAGE;L_AVEC_HAUBANAGE;COMMENTAIRE'
    );
    expect(csv[1]).toBe('12 - 13;12;Suspension;2;left;449;-62,5;0;453,2;-10;500;OUI;4811,3;500;0;0;A note');
  });

  it('writes NON when there is no pulley', () => {
    expect(lines(buildVtlAndGuyingCsv(baseData()))[1].split(';')[11]).toBe('NON');
  });

  it('quotes a comment holding the separator or a line break', () => {
    const csv = buildVtlAndGuyingCsv(baseData({ comment: 'a; b\nc' }));
    expect(csv).toContain('"a; b\nc"');
  });

  it('prefixes a comment that a spreadsheet would run as a formula', () => {
    expect(lines(buildVtlAndGuyingCsv(baseData({ comment: '=SUM(A1)' })))[1].endsWith(";'=SUM(A1)")).toBe(true);
  });

  it.each([
    ['altitude', { altitude: null }],
    ['horizontalDistance', { horizontalDistance: null }],
    ['tensionInGuy', { tensionInGuy: null }],
    ['chargeVUnderConsole', { chargeVUnderConsole: Number.NaN }],
    ['chargeHUnderConsole', { chargeHUnderConsole: null }],
    ['chargeLIfPulley', { chargeLIfPulley: null }],
    ['vtlChargeV', { vtlChargeV: null }]
  ])('returns null when %s is missing or not finite', (_name, overrides) => {
    expect(buildVtlAndGuyingCsv(baseData(overrides))).toBeNull();
  });
});

describe('export file names', () => {
  const date = new Date(2026, 11, 11, 10, 41);

  it('builds the name of the export without guying', () => {
    expect(buildVtlWithoutGuyingFilename('Study A', 'Section B', date)).toBe(
      'Export VHL Sans Haubanage_Study A_Section B_2026-12-11.csv'
    );
  });

  it('builds the name of the export with guying', () => {
    expect(buildVtlAndGuyingFilename('Study A', 'Section B', date)).toBe(
      'Export VHL & Haubanage_Study A_Section B_2026-12-11.csv'
    );
  });

  it('sanitizes the study and section names', () => {
    expect(buildVtlAndGuyingFilename('A/B', 'C:D', date)).toBe('Export VHL & Haubanage_A-B_C-D_2026-12-11.csv');
  });
});

describe('support and span identifiers', () => {
  it('keeps the full support number, without truncation', () => {
    expect(getSupportExportLabel({ number: 'SUPPORT-0001-A' }, 0)).toBe('SUPPORT-0001-A');
  });

  it('falls back to the 1-based index when the support has no number', () => {
    expect(getSupportExportLabel({ number: null }, 2)).toBe('3');
    expect(getSupportExportLabel(undefined, 0)).toBe('1');
  });

  it('joins the full numbers of the two supports of a span', () => {
    expect(getSpanExportLabel([{ number: 'ABCDEF-1' }, { number: 'ABCDEF-2' }, {}], 0)).toBe('ABCDEF-1 - ABCDEF-2');
    expect(getSpanExportLabel([{ number: 'A' }, {}], 0)).toBe('A - 2');
  });
});
