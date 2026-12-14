/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { buildCsv } from '@shared/helpers/csv-export.helpers';
import { formatGenerationDate, sanitizeFilenamePart } from '@shared/helpers/filename.helpers';

import {
  VTL_AND_GUYING_EXPORT_COLUMNS,
  VTL_AND_GUYING_EXPORT_FILENAME_PREFIX,
  VTL_GUYING_EXPORT_EXTENSION,
  VTL_GUYING_EXPORT_NUMBER_FORMATS,
  VTL_GUYING_EXPORT_PULLEY_NO,
  VTL_GUYING_EXPORT_PULLEY_YES,
  VTL_WITHOUT_GUYING_EXPORT_COLUMNS,
  VTL_WITHOUT_GUYING_EXPORT_FILENAME_PREFIX
} from './vtl-guying-export.constantes';
import { VtlGuyingExportData } from './vtl-guying-export.interfaces';

const isFiniteNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value);

// A spreadsheet runs a cell starting with these characters as a formula: every user or import provided text
// (support numbers, attachment position, comment) is prefixed with "'"
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

const neutralizeFormula = (text: string): string => (FORMULA_TRIGGER.test(text) ? `'${text}` : text);

/**
 * Identifier of a support in a CSV export: its full number, or its 1-based index when it has none.
 * Unlike the display label of the PlotSpanService, it is never truncated, so distinct supports stay distinct.
 */
export const getSupportExportLabel = (support: { number?: string | null } | undefined, index: number): string =>
  support?.number ? support.number : String(index + 1);

/** Identifier of the span starting at `index` in a CSV export, e.g. "12 - 13". */
export const getSpanExportLabel = (supports: ({ number?: string | null } | undefined)[], index: number): string =>
  `${getSupportExportLabel(supports[index], index)} - ${getSupportExportLabel(supports[index + 1], index + 1)}`;

// The columns shared by both exports, or null when the reference support or a load without guying is missing
function withoutGuyingColumns(data: VtlGuyingExportData): string[] | null {
  const { load } = VTL_GUYING_EXPORT_NUMBER_FORMATS;
  const { vtlChargeV, vtlChargeH, vtlChargeL, vtlResultant } = data;
  if (
    !data.guyingSpan ||
    !data.referenceSupport ||
    !data.supportType ||
    !isFiniteNumber(vtlChargeV) ||
    !isFiniteNumber(vtlChargeH) ||
    !isFiniteNumber(vtlChargeL) ||
    !isFiniteNumber(vtlResultant)
  ) {
    return null;
  }
  return [
    neutralizeFormula(data.guyingSpan),
    neutralizeFormula(data.referenceSupport),
    neutralizeFormula(data.supportType),
    data.attachmentSet === null ? '' : String(data.attachmentSet),
    neutralizeFormula(data.attachmentPosition ?? ''),
    load.format(vtlChargeV),
    load.format(vtlChargeH),
    load.format(vtlChargeL),
    load.format(vtlResultant)
  ];
}

/**
 * Builds the export of the state without guying: the header line and one data line.
 * @returns The CSV content, or null when the reference support or a load is missing or not finite
 */
export function buildVtlWithoutGuyingCsv(data: VtlGuyingExportData): string | null {
  const row = withoutGuyingColumns(data);
  return row && buildCsv([[...VTL_WITHOUT_GUYING_EXPORT_COLUMNS], row]);
}

/**
 * Builds the export of both states, without then with guying: the header line and one data line.
 * @returns The CSV content, or null when the state without guying is incomplete, or when the guying inputs or
 * results are missing or not finite
 */
export function buildVtlAndGuyingCsv(data: VtlGuyingExportData): string | null {
  const row = withoutGuyingColumns(data);
  const { load, altitude, horizontalDistance } = VTL_GUYING_EXPORT_NUMBER_FORMATS;
  if (
    !row ||
    !isFiniteNumber(data.altitude) ||
    !isFiniteNumber(data.horizontalDistance) ||
    !isFiniteNumber(data.tensionInGuy) ||
    !isFiniteNumber(data.chargeVUnderConsole) ||
    !isFiniteNumber(data.chargeHUnderConsole) ||
    !isFiniteNumber(data.chargeLIfPulley)
  ) {
    return null;
  }
  return buildCsv([
    [...VTL_AND_GUYING_EXPORT_COLUMNS],
    [
      ...row,
      altitude.format(data.altitude),
      horizontalDistance.format(data.horizontalDistance),
      data.hasPulley ? VTL_GUYING_EXPORT_PULLEY_YES : VTL_GUYING_EXPORT_PULLEY_NO,
      load.format(data.tensionInGuy),
      load.format(data.chargeVUnderConsole),
      load.format(data.chargeHUnderConsole),
      load.format(data.chargeLIfPulley),
      neutralizeFormula(data.comment)
    ]
  ]);
}

function buildExportFilename(prefix: string, studyName: string, sectionName: string, generationDate: Date): string {
  return (
    [
      prefix,
      sanitizeFilenamePart(studyName),
      sanitizeFilenamePart(sectionName),
      formatGenerationDate(generationDate)
    ].join('_') + VTL_GUYING_EXPORT_EXTENSION
  );
}

/** Builds the file name `Export VHL Sans Haubanage_<study>_<section>_<YYYY-MM-DD>.csv`. */
export function buildVtlWithoutGuyingFilename(
  studyName: string,
  sectionName: string,
  generationDate: Date = new Date()
): string {
  return buildExportFilename(VTL_WITHOUT_GUYING_EXPORT_FILENAME_PREFIX, studyName, sectionName, generationDate);
}

/** Builds the file name `Export VHL & Haubanage_<study>_<section>_<YYYY-MM-DD>.csv`. */
export function buildVtlAndGuyingFilename(
  studyName: string,
  sectionName: string,
  generationDate: Date = new Date()
): string {
  return buildExportFilename(VTL_AND_GUYING_EXPORT_FILENAME_PREFIX, studyName, sectionName, generationDate);
}
