/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

// ─── PDF LAYOUT OVERVIEW ─────────────────────────────────────────────────────
//  A4 portrait, one column of sections: header, study & canton cartouche, obstacle (2 columns),
//  conformity assumptions (2 columns), then one block per checked conformity (its results table, and the
//  minimum distance case table for cable tracks). A block is never split across pages. Then one A4 landscape page
//  per checked conformity, holding its diagram at full size.
// ─────────────────────────────────────────────────────────────────────────────

import type jsPDF from 'jspdf';

import {
  ConformityRuleResult,
  ResultRow
} from '@features/studio/obstacles/presentation/components/conformity/conformity.model';
import { formatGenerationDate, sanitizeFilenamePart } from '@shared/helpers/filename.helpers';
import {
  LANDSCAPE_PAGE,
  LINE_HEIGHT,
  PAGE_MARGIN,
  PAGE_SIZE,
  PARAGRAPH_INDENT,
  PDF_UNITS,
  SECTION_TITLE_HEIGHT
} from '@shared/pdf/pdf-layout.constantes';
import {
  drawBulletItem,
  drawCompactHeader,
  drawHeader,
  drawSectionEndSeparator,
  drawSectionTitle,
  drawStudyCartoucheSection,
  drawTwoColumnBulletSection,
  ensurePortraitSpace,
  formatValue
} from '@shared/pdf/pdf-primitives.helpers';
import { PdfBulletItem } from '@shared/pdf/pdf-report.interfaces';
import { TABLE_VERTICAL_GAP } from '@shared/pdf/pdf-table.constantes';
import { computeLabelColWidth, computeTableHeight, drawTable } from '@shared/pdf/pdf-table.helpers';
import { PdfTableModel, PdfTableRow } from '@shared/pdf/pdf-table.interfaces';

import {
  CONFORMITY_REPORT_DECIMALS,
  CONFORMITY_REPORT_DIAGRAM_SIZE,
  CONFORMITY_REPORT_TABLE_OFFSET
} from './conformity-report.constantes';
import {
  ConformityReportBlock,
  ConformityReportData,
  ConformityReportDiagram,
  ConformityReportLabels,
  ConformityReportRows
} from './conformity-report.interfaces';

// Empty bullet, keeping the two columns of a section aligned
const SPACER: PdfBulletItem = { label: '', value: '' };

// Builds "<report title>_<canton>_<obstacle>_<YYYY-MM-DD HH-mm>.pdf", each part stripped of illegal characters
export function buildConformityReportFilename(reportTitle: string, data: ConformityReportData): string {
  const parts = [reportTitle, data.cartouche.cantonName, data.obstacle.name].map(sanitizeFilenamePart);
  return `${parts.join('_')}_${formatGenerationDate(data.generatedAt, true)}.pdf`;
}

function formatReportValue(value: number | null | undefined, unit: string): string {
  return formatValue(value, unit, CONFORMITY_REPORT_DECIMALS[unit]);
}

// Left and right columns of the obstacle section
export function buildObstacleColumns(
  data: ConformityReportData,
  labels: ConformityReportLabels
): [PdfBulletItem[], PdfBulletItem[]] {
  const { obstacle } = data;
  const meters = (value: number | null) => formatReportValue(value, PDF_UNITS.meters);
  return [
    [
      { label: labels.obstacleName, value: obstacle.name || '-' },
      { label: labels.obstacleType, value: obstacle.typeName || '-' },
      { label: labels.span, value: obstacle.spanLabel || '-' }
    ],
    [
      { label: labels.obstaclePoint, value: obstacle.pointLabel },
      SPACER,
      { label: labels.referenceSupport, value: obstacle.referenceSupportLabel || '-' },
      { label: labels.distanceToRefSupport, value: meters(obstacle.distanceToRefSupport) },
      { label: labels.altitude, value: meters(obstacle.altitude) },
      { label: labels.distanceToLineAxis, value: meters(obstacle.distanceToLineAxis) }
    ]
  ];
}

// Left and right columns of the conformity assumptions section
export function buildAssumptionColumns(
  data: ConformityReportData,
  labels: ConformityReportLabels
): [PdfBulletItem[], PdfBulletItem[]] {
  const { assumptions } = data;
  const yesNo = (value: boolean) => (value ? labels.yes : labels.no);
  const celsius = (value: number | null) => formatReportValue(value, PDF_UNITS.celsius);
  return [
    [
      { label: labels.voltage, value: assumptions.voltage },
      { label: labels.windZone, value: assumptions.windZone ?? '-' },
      { label: labels.windMinus, value: yesNo(assumptions.windMinus) },
      { label: labels.redZonePresence, value: yesNo(assumptions.redZonePresence) }
    ],
    [
      SPACER,
      { label: labels.repartitionTemperature, value: celsius(assumptions.repartitionTemperature) },
      { label: labels.lateralDistanceTemperature, value: celsius(assumptions.lateralDistanceTemperature) },
      // One conformity per line
      { label: labels.conformities, value: data.rules.map((rule) => rule.label).join('\n') }
    ]
  ];
}

// Builds the tables of every checked conformity, with the columns and rows of the form's results table
export function buildConformityBlocks(
  data: ConformityReportData,
  rows: ConformityReportRows,
  labels: ConformityReportLabels
): ConformityReportBlock[] {
  const showLateral = data.conformityType !== 'overhang';

  return data.rules.map((rule) => {
    const result = data.results[rule.value];
    const header: PdfTableRow = {
      label: '',
      values: [`${rule.label} ${labels.overhang}`, ...(showLateral ? [`${rule.label} ${labels.lateral}`] : [])],
      bold: true
    };
    // A cell stays blank when the row has no value on that side
    const cell = (key: keyof ConformityRuleResult | null, unit: string) =>
      key ? formatReportValue(result[key] as number | undefined, unit) : '';
    const toTableRow = (row: ResultRow): PdfTableRow => ({
      label: row.label,
      values: [cell(row.overhangKey, row.unit), ...(showLateral ? [cell(row.lateralKey, row.unit)] : [])]
    });

    const resultRows = rows.common.map(toTableRow);
    if (showLateral) {
      // Listed by the report only: the swinging angle is not computed by the engine
      const afterCableAxisDistance =
        rows.common.findIndex((row) => row.overhangKey === 'overhangCableLineAxisDistance') + 1;
      resultRows.splice(afterCableAxisDistance, 0, { label: labels.swingingAngle, values: ['-', '-'] });
    }

    let compliance = labels.unknownCompliance;
    if (typeof result.conformityCompliance === 'boolean') {
      compliance = result.conformityCompliance ? labels.yes : labels.no;
    }

    return {
      ruleLabel: rule.label,
      table: {
        fullWidth: true,
        rows: [header, ...resultRows, { label: labels.compliance, values: [compliance], merged: true }]
      },
      minimumCaseTable:
        data.conformityType === 'cable_track'
          ? { fullWidth: true, rows: [header, ...rows.minimumCase.map(toTableRow)] }
          : null
    };
  });
}

// Height (mm) from the baseline of a block's conformity line to the bottom of its last table
function computeBlockHeight(doc: jsPDF, block: ConformityReportBlock, labelColWidth: number): number {
  const tableHeight = (table: PdfTableModel) => computeTableHeight(doc, table, PAGE_SIZE.width, labelColWidth);
  const minimumCaseHeight = block.minimumCaseTable
    ? LINE_HEIGHT + CONFORMITY_REPORT_TABLE_OFFSET + tableHeight(block.minimumCaseTable)
    : 0;
  return CONFORMITY_REPORT_TABLE_OFFSET + tableHeight(block.table) + minimumCaseHeight;
}

// Draws one conformity block from the baseline `startY`. Returns the Y of its bottom
function drawConformityBlock(
  doc: jsPDF,
  block: ConformityReportBlock,
  labels: ConformityReportLabels,
  labelColWidth: number,
  startY: number
): number {
  drawBulletItem(doc, labels.conformity, block.ruleLabel, PAGE_MARGIN.left + PARAGRAPH_INDENT, startY);
  let y = drawTable(doc, block.table, startY + CONFORMITY_REPORT_TABLE_OFFSET, PAGE_SIZE.width, labelColWidth);

  if (block.minimumCaseTable) {
    y += LINE_HEIGHT;
    doc.setFont('Nunito', 'bold');
    doc.text(labels.minimumCaseTitle, PAGE_MARGIN.left, y);
    y = drawTable(doc, block.minimumCaseTable, y + CONFORMITY_REPORT_TABLE_OFFSET, PAGE_SIZE.width, labelColWidth);
  }
  return y;
}

// Draws the "conformity verification" section. The title moves to a new page with the first block
function drawVerificationSection(
  doc: jsPDF,
  blocks: ConformityReportBlock[],
  labels: ConformityReportLabels,
  startY: number
): void {
  const tables = blocks.flatMap((block) => [block.table, block.minimumCaseTable ?? { rows: [] }]);
  const labelColWidth = computeLabelColWidth(doc, tables);
  const firstBlockHeight = blocks.length ? computeBlockHeight(doc, blocks[0], labelColWidth) : 0;

  let y = drawSectionTitle(
    doc,
    labels.verificationTitle,
    ensurePortraitSpace(doc, startY, SECTION_TITLE_HEIGHT + firstBlockHeight)
  );
  blocks.forEach((block, index) => {
    if (index > 0) {
      y = ensurePortraitSpace(doc, y + TABLE_VERTICAL_GAP, computeBlockHeight(doc, block, labelColWidth));
    }
    y = drawConformityBlock(doc, block, labels, labelColWidth, y);
  });
  drawSectionEndSeparator(doc, y);
}

// Draws the "conformity diagram" section: one landscape page per diagram, under the name of its conformity
function drawDiagramPages(doc: jsPDF, diagrams: ConformityReportDiagram[], labels: ConformityReportLabels): void {
  const { width, height } = CONFORMITY_REPORT_DIAGRAM_SIZE;

  diagrams.forEach((diagram) => {
    doc.addPage('a4', 'landscape');
    const y = drawSectionTitle(doc, labels.diagramTitle, drawCompactHeader(doc, LANDSCAPE_PAGE.width));
    drawBulletItem(doc, labels.conformity, diagram.ruleLabel, PAGE_MARGIN.left + PARAGRAPH_INDENT, y);
    const imageY = y + CONFORMITY_REPORT_TABLE_OFFSET;
    doc.addImage(diagram.image, 'PNG', PAGE_MARGIN.left, imageY, width, height, undefined, 'FAST');
  });
}

// Draws the whole report, page footers excepted
export function drawConformityReport(
  doc: jsPDF,
  date: string,
  data: ConformityReportData,
  rows: ConformityReportRows,
  diagrams: ConformityReportDiagram[],
  labels: ConformityReportLabels
): void {
  let y = drawHeader(doc, date, labels.reportTitle);
  y = drawStudyCartoucheSection(
    doc,
    labels.cartoucheTitle,
    { ...labels, comment: labels.cantonComment },
    data.cartouche,
    y
  );
  y = drawTwoColumnBulletSection(doc, labels.obstacleTitle, ...buildObstacleColumns(data, labels), y);
  y = drawTwoColumnBulletSection(doc, labels.assumptionsTitle, ...buildAssumptionColumns(data, labels), y);
  drawVerificationSection(doc, buildConformityBlocks(data, rows, labels), labels, y);
  drawDiagramPages(doc, diagrams, labels);
}
