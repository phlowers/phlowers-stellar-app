/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { VtlGuyingReportData } from '../vtl-guying-report/vtl-guying-report.interfaces';

/**
 * Data of the VHL & Guying CSV exports, read from the current state of the form.
 * Shares its field names with the PDF report data, plus the attachment of the cable on the reference support.
 */
export type VtlGuyingExportData = Pick<
  VtlGuyingReportData,
  | 'guyingSpan'
  | 'referenceSupport'
  | 'supportType'
  | 'altitude'
  | 'horizontalDistance'
  | 'hasPulley'
  | 'vtlChargeV'
  | 'vtlChargeH'
  | 'vtlChargeL'
  | 'vtlResultant'
  | 'tensionInGuy'
  | 'chargeVUnderConsole'
  | 'chargeHUnderConsole'
  | 'chargeLIfPulley'
  | 'comment'
> & {
  /** Attachment set of the cable on the reference support, from the section data. */
  attachmentSet: number | null;
  /** Attachment position of the cable on the reference support, from the section data. */
  attachmentPosition: string | null;
};
