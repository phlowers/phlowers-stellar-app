/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/**
 * Descriptor for one metric row of a result table.
 * `unit` is `null` for the (string) identifier row (e.g. span/support number), and `''` for a
 * numeric row whose unit is already carried by its label.
 * `decimals` is the number of decimal places to render (unused/0 when `unit` is `null`).
 */
export interface MetricDescriptor<T> {
  labelKey: string;
  unit: string | null;
  decimals: number;
  field: keyof T;
}

/** A single table row: a metric label plus one formatted value per column. */
export interface PdfTableRow {
  label: string;
  values: string[];
  // Draws the values in bold, e.g. for a header row
  bold?: boolean;
  // The row's single value spans every value column of the table
  merged?: boolean;
}

/** A rendered table model (a chunk of up to MAX_COLS_PER_TABLE columns). */
export interface PdfTableModel {
  rows: PdfTableRow[];
  // Spreads the value columns over the whole content width instead of keeping MAX_COLS_PER_TABLE slots
  fullWidth?: boolean;
}

/** A titled group of result tables, drawn together as one continuous section. */
export interface PdfResultSection {
  title: string;
  tables: PdfTableModel[];
}

/** Layout options of a result tables flow; the defaults give the layout shared by the other reports. */
export interface PdfResultTablesFlowOptions {
  /** Draws the compact header (app name + separator, no report title nor date) on every page. */
  compactHeader?: boolean;
  /** Vertical gap (mm) between two stacked tables of a section. Defaults to TABLE_VERTICAL_GAP. */
  tableGap?: number;
}
