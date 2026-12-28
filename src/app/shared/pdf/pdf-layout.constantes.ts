/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { environment } from '@src/environments/environment';

/** Page margins in mm. */
export const PAGE_MARGIN = { top: 10, right: 15, bottom: 15, left: 15 } as const;

/** A4 page dimensions in mm. */
export const PAGE_SIZE = { width: 210, height: 297 } as const;

/** Landscape A4 page dimensions in mm, used for pages/footers that flip to landscape. */
export const LANDSCAPE_PAGE = { width: 297, height: 210 } as const;

/** Content area width (page width minus left and right margins). */
export const CONTENT_WIDTH = PAGE_SIZE.width - PAGE_MARGIN.left - PAGE_MARGIN.right;

// Lowest baseline of the content on a portrait page (page height minus bottom margin), above the footer
export const CONTENT_BOTTOM = PAGE_SIZE.height - PAGE_MARGIN.bottom;

/** Line height in mm. */
export const LINE_HEIGHT = 5;

/** Thin line width in mm, used for title underlines and section separators. */
export const LINE_WIDTH_THIN = 0.05;

/**
 * Vertical margin (mm) applied above and below a horizontal separator line, so it never sits
 * flush against the content drawn before/after it. The total vertical space a separator consumes
 * is therefore `2 * SEPARATOR_MARGIN_Y`.
 */
export const SEPARATOR_MARGIN_Y = LINE_HEIGHT;

/**
 * Total vertical space (mm) consumed by a horizontal separator, margins included.
 * Callers that need to reserve room for a separator before drawing it must use this constant
 * rather than recomputing it, so `drawSeparator` stays the single source of truth.
 */
export const SEPARATOR_HEIGHT = 2 * SEPARATOR_MARGIN_Y;

/**
 * Total vertical space (mm) consumed by an underlined section title.
 * Callers that need to reserve room for a section title before drawing it must use this constant
 * rather than recomputing it, so `drawSectionTitle` stays the single source of truth.
 */
export const SECTION_TITLE_HEIGHT = LINE_HEIGHT + 2;

/** Paragraph indent in mm (11 pt × 0.35 mm/pt). Applied as left-column offset from PAGE_MARGIN.left. */
export const PARAGRAPH_INDENT = 3.85;

/** Font sizes in pt (spec values in px converted at 96 dpi → pt = px × 72/96). */
export const FONT_SIZES = {
  title: 11,
  sectionTitle: 10,
  label: 9,
  value: 9,
  footer: 8,
  appName: 8
} as const;

/** Distance (mm) from the page bottom to the footer text baseline. */
export const FOOTER_BASELINE_OFFSET = 8;

/** Distance (mm) between the footer separator line and the footer text baseline. */
export const FOOTER_LINE_GAP = 4;

/** Opens a PDF marked-content sequence flagging what follows as a page footer artifact. */
export const FOOTER_ARTIFACT_BEGIN = '/Artifact << /Type /Pagination /Subtype /Footer >> BDC';

/** Closes a PDF marked-content sequence. */
export const MARKED_CONTENT_END = 'EMC';

/** PDF catalog entry declaring the document as using marked content. */
export const MARK_INFO_CATALOG_ENTRY = '/MarkInfo << /Marked true >>';

// Spacing (mm) jsPDF leaves between the lines of a multi-line value: FONT_SIZES.value at its default line height
// factor (1.15), converted from pt (1 pt = 25.4 / 72 mm)
export const VALUE_LINE_SPACING = (FONT_SIZES.value * 1.15 * 25.4) / 72;

// Width (mm) available to one column of a two-column bullet section, minus the indent kept before the next column
export const TWO_COLUMN_WIDTH = CONTENT_WIDTH / 2 - PARAGRAPH_INDENT;

/** Application name displayed in the PDF header. */
export const APP_NAME = environment.appName;

/** Bullet point character used in lists. */
export const BULLET = '\u2022';

/** Number of decimal places for numeric values. */
export const DECIMAL_PLACES = 3;

/** Unit labels shared across PDF report metrics. */
export const PDF_UNITS = {
  meters: 'm',
  daN: 'daN',
  degrees: '°',
  grad: 'gr',
  percent: '%',
  kilograms: 'kg',
  pascal: 'Pa',
  celsius: '°C',
  cra: '%CRA',
  centimeters: 'cm',
  squareMeters: 'm\u00B2',
  metersPerSecond: 'm/s',
  ampere: 'A',
  wattsPerSquareMeter: 'W/m\u00B2'
} as const;
