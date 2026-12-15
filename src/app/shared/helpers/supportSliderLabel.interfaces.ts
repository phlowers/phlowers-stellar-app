/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Inputs of {@link getSupportSliderTickLabel}. */
export interface SupportSliderTickLabelParams {
  /** Zero-based support index of the tick. */
  index: number;
  /** Support number, when known. */
  supportNumber: string | null | undefined;
  /** Total number of supports shown by the slider. */
  supportsCount: number;
  /** Selected supports (`start <= end`), as zero-based indexes. */
  selection: { start: number; end: number };
}

/** Inputs of `translateSupportSliderValue` that do not depend on the slider value. */
export type SupportSliderTranslateParams = Omit<SupportSliderTickLabelParams, 'index'>;
