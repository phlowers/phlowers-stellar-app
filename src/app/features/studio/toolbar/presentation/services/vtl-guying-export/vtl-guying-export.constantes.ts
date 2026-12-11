/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { VTL_GUYING_DECIMALS } from '../vtl-guying-report/vtl-guying-report.constantes';

// The file names, column names and value formats are a contract with a third-party application: never translated
export const VTL_WITHOUT_GUYING_EXPORT_FILENAME_PREFIX = 'Export VHL Sans Haubanage';
export const VTL_AND_GUYING_EXPORT_FILENAME_PREFIX = 'Export VHL & Haubanage';
export const VTL_GUYING_EXPORT_EXTENSION = '.csv';
export const VTL_GUYING_EXPORT_PICKER_TYPES = [{ description: 'CSV', accept: { 'text/csv': ['.csv'] } }];

/** Columns of the export without guying, in file order. */
export const VTL_WITHOUT_GUYING_EXPORT_COLUMNS = [
  'PORTEE',
  'SUPPORT',
  'TYPE_DE_SUPPORT',
  'SET_ACCROCHE',
  'POSITION_ACCROCHE',
  'V_SANS_HAUBANAGE',
  'H_SANS_HAUBANAGE',
  'L_SANS_HAUBANAGE',
  'R_SANS_HAUBANAGE'
] as const;

/** Columns of the export with and without guying, in file order. */
export const VTL_AND_GUYING_EXPORT_COLUMNS = [
  ...VTL_WITHOUT_GUYING_EXPORT_COLUMNS,
  'HAUBAN_ALTITUDE',
  'HAUBAN_DISTANCE_H',
  'HAUBAN_POULIE',
  'TENSION_HAUBAN',
  'V_AVEC_HAUBANAGE',
  'H_AVEC_HAUBANAGE',
  'L_AVEC_HAUBANAGE',
  'COMMENTAIRE'
] as const;

export const VTL_GUYING_EXPORT_PULLEY_YES = 'OUI';
export const VTL_GUYING_EXPORT_PULLEY_NO = 'NON';

// Decimals follow the PDF report; "," decimal separator, no thousands grouping
const numberFormat = (maximumFractionDigits: number): Intl.NumberFormat =>
  new Intl.NumberFormat('fr-FR', { useGrouping: false, maximumFractionDigits, signDisplay: 'negative' });

export const VTL_GUYING_EXPORT_NUMBER_FORMATS = {
  load: numberFormat(VTL_GUYING_DECIMALS.load),
  altitude: numberFormat(VTL_GUYING_DECIMALS.altitude),
  horizontalDistance: numberFormat(VTL_GUYING_DECIMALS.horizontalDistance)
} as const;
