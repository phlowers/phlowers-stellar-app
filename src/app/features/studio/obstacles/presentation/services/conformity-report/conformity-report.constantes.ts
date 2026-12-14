/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  LANDSCAPE_PAGE,
  LINE_HEIGHT,
  PAGE_MARGIN,
  PDF_UNITS,
  SECTION_TITLE_HEIGHT
} from '@shared/pdf/pdf-layout.constantes';

import { ConformityReportLabels } from './conformity-report.interfaces';

// Decimal places per unit of the report values
export const CONFORMITY_REPORT_DECIMALS: Readonly<Record<string, number>> = {
  [PDF_UNITS.meters]: 2,
  [PDF_UNITS.celsius]: 0,
  [PDF_UNITS.pascal]: 0
};

export const CONFORMITY_REPORT_FILE_PICKER_TYPES = [{ description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }];

// Space (mm) between a line of text and the table below it
export const CONFORMITY_REPORT_TABLE_OFFSET = 2;

// Y (mm) of a diagram on its page: below the compact header, the section title and the line naming the conformity
const COMPACT_HEADER_BOTTOM = PAGE_MARGIN.top + 3 + LINE_HEIGHT;
const DIAGRAM_TOP = COMPACT_HEADER_BOTTOM + SECTION_TITLE_HEIGHT + CONFORMITY_REPORT_TABLE_OFFSET;

// Diagram size (mm): all the room left on its landscape page
export const CONFORMITY_REPORT_DIAGRAM_SIZE = {
  width: LANDSCAPE_PAGE.width - PAGE_MARGIN.left - PAGE_MARGIN.right,
  height: LANDSCAPE_PAGE.height - PAGE_MARGIN.bottom - DIAGRAM_TOP
} as const;

// Pixel size of the rendered image, at 96 dpi so that the plot texts print close to 9 pt. `scale` sharpens them
const PIXELS_PER_MM = 96 / 25.4;
export const CONFORMITY_REPORT_IMAGE_SIZE = {
  width: Math.round(CONFORMITY_REPORT_DIAGRAM_SIZE.width * PIXELS_PER_MM),
  height: Math.round(CONFORMITY_REPORT_DIAGRAM_SIZE.height * PIXELS_PER_MM),
  scale: 2
} as const;

// Transloco keys of the report's fixed labels; the results rows reuse the labels of the form
export const PDF_CONFORMITY_LABEL_KEYS: ConformityReportLabels = {
  reportTitle: 'studio.conformity-report.title',
  pageLabel: 'common.page-label',

  cartoucheTitle: 'common.study-and-section-label',
  author: 'common.author-label',
  study: 'common.study-label',
  studyDescription: 'common.study-description-label',
  canton: 'common.section-label',
  cantonComment: 'common.comment-label',
  initialCondition: 'common.initial-condition-label',
  chargeName: 'common.load-name-label',
  chargeDescription: 'common.load-description-label',

  obstacleTitle: 'studio.conformity.obstacle-legend',
  obstacleName: 'common.obstacle-name-label',
  obstaclePoint: 'studio.conformity.obstacle-point-label',
  obstacleType: 'common.obstacle-type-label',
  span: 'common.span-label',
  referenceSupport: 'common.reference-support-label',
  distanceToRefSupport: 'studio.conformity-report.distance-to-support-label',
  altitude: 'common.altitude-label',
  distanceToLineAxis: 'studio.conformity.distance-to-line-axis-label',

  assumptionsTitle: 'studio.conformity-report.assumptions-title',
  voltage: 'common.electric-tension-label',
  windZone: 'common.wind-zone-label',
  windMinus: 'studio.conformity-report.wind-minus-label',
  redZonePresence: 'common.red-zone-presence-label',
  repartitionTemperature: 'common.repartition-temperature-label',
  lateralDistanceTemperature: 'studio.conformity-report.lateral-distance-temperature-label',
  conformities: 'studio.conformity-report.conformities-label',

  verificationTitle: 'studio.conformity-report.verification-title',
  conformity: 'studio.shared.conformity-label',
  overhang: 'studio.conformity.overhang-column-suffix',
  lateral: 'studio.conformity.lateral-column-suffix',
  swingingAngle: 'studio.conformity-report.swinging-angle-label',
  compliance: 'studio.conformity.compliance-column-label',
  unknownCompliance: 'studio.conformity.unknown-compliance-label',
  minimumCaseTitle: 'studio.conformity.minimum-distance-case-label',
  yes: 'common.yes',
  no: 'common.no',

  diagramTitle: 'studio.conformity-report.diagram-title'
};
