/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { LabelType } from '@angular-slider/ngx-slider';
import { formatSupportNumber } from '@shared/helpers/formatSupportNumber';
import { SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS } from '@shared/helpers/supportSliderLabel.constantes';
import {
  SupportSliderTickLabelParams,
  SupportSliderTranslateParams
} from '@shared/helpers/supportSliderLabel.interfaces';

/**
 * Full label of a support: its truncated number, or its one-based index when it has none.
 * Used for the slider handles, which must never be empty.
 */
export function getSupportSliderFullLabel(index: number, supportNumber: string | null | undefined): string {
  return supportNumber ? formatSupportNumber(supportNumber) : String(index + 1);
}

/**
 * Label of a slider tick: only selected supports are labelled, and above
 * `SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS` supports only the selection ends are, so labels do not overlap.
 * A selection end beyond the last support (the slider ceiling) is clamped to it, so the right end stays labelled.
 *
 * @returns The support label, or an empty string when the tick must stay unlabelled
 */
export function getSupportSliderTickLabel({
  index,
  supportNumber,
  supportsCount,
  selection
}: SupportSliderTickLabelParams): string {
  const end = Math.min(selection.end, supportsCount - 1);
  if (index < selection.start || index > end) return '';
  const isLabelled =
    supportsCount <= SUPPORT_SLIDER_MAX_LABELLED_SUPPORTS || index === selection.start || index === end;
  return isLabelled ? getSupportSliderFullLabel(index, supportNumber) : '';
}

/**
 * `translate` implementation shared by the support sliders: tick values follow
 * {@link getSupportSliderTickLabel}, every other label (handles, floor, ceil) stays complete.
 */
export function translateSupportSliderValue(
  value: number,
  label: LabelType,
  { supportNumber, supportsCount, selection }: SupportSliderTranslateParams
): string {
  return label === LabelType.TickValue
    ? getSupportSliderTickLabel({ index: value, supportNumber, supportsCount, selection })
    : getSupportSliderFullLabel(value, supportNumber);
}
