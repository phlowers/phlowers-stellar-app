/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { PEP_FIELD_RULES } from '@features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.constantes';
import { PepNumericField } from '@features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.interfaces';
import { clearAutoParameter15C } from '@features/studio/field-measuring/presentation/helpers';
import { NumberInputErrorParams } from '@shared/helpers/formErrors.interfaces';
import { formatSupportNumber } from '@shared/helpers/formatSupportNumber';
import { getCalculatedSpanLength } from '@features/studio/field-measuring/presentation/components/calculus-setting/tangent-aiming-common/tangent-aiming-common.helpers';
import { GetSectionOutput, Task, TaskInputs } from '@services/worker_python/tasks/types';

const hasValidDecimals = (value: number, decimals: number): boolean =>
  Number.isInteger(Number((value * 10 ** decimals).toFixed(6)));

/**
 * Validation error of a numeric input, as the Transloco key and params to display.
 * @param field - The numeric input
 * @param value - Its current value
 * @returns The first violated rule (required, min, max, decimals), or `null` when valid
 */
export const getPepFieldError = (
  field: PepNumericField,
  value: number | null | undefined
): NumberInputErrorParams | null => {
  const { min, max, decimals } = PEP_FIELD_RULES[field];
  if (typeof value !== 'number') return { key: 'common.required', params: {} };
  if (value < min) return { key: 'common.min-value-error', params: { min } };
  if (value > max) return { key: 'common.max-value-error', params: { max } };
  if (!hasValidDecimals(value, decimals)) {
    return { key: 'common.max-decimals-error', params: { maxDecimals: decimals } };
  }
  return null;
};

/**
 * Whether the left support is chosen and every numeric input is a number within its bounds and decimals.
 * @param data - The field measure
 * @returns `true` when the PEP form can be calculated
 */
export const isPepDataValid = (data: FieldMeasure): boolean =>
  data.pepLeftSupport !== null &&
  (Object.keys(PEP_FIELD_RULES) as PepNumericField[]).every((field) => getPepFieldError(field, data[field]) === null);

/**
 * Options of the left support selector: every support of the section, value = support index (RG.PEP.SUP.1).
 * @param supports - The section supports
 * @returns One option per support, labelled with its truncated number
 */
export const buildPepSupportOptions = (supports: { number: string | null }[]): { label: string; value: string }[] =>
  supports.map((support, index) => ({ label: formatSupportNumber(support.number), value: index.toString() }));

/**
 * Number displayed for the left support selected in the PEP form, which stores a support index.
 * @param supports - The section supports
 * @param pepLeftSupport - The selected support index
 * @returns The truncated support number, or `null` when none is selected or the support is unknown
 */
export const getPepLeftSupportLabel = (
  supports: { number: string | null }[],
  pepLeftSupport: string | null | undefined
): string | null => buildPepSupportOptions(supports).find((option) => option.value === pepLeftSupport)?.label ?? null;

/**
 * Fills the inputs left empty with their default: the departure support of the span (RG.PEP.SUP.3) and 0 for the
 * numeric inputs (RG.PEP.*.2), so a measure saved before PEP existed opens complete.
 * @param data - The field measure
 * @param defaultLeftSupport - Departure support of the current span
 * @returns The measure with its empty PEP inputs filled
 */
export const applyPepDefaults = (data: FieldMeasure, defaultLeftSupport: string | null): FieldMeasure => ({
  ...data,
  ...Object.fromEntries((Object.keys(PEP_FIELD_RULES) as PepNumericField[]).map((field) => [field, data[field] ?? 0])),
  pepLeftSupport: data.pepLeftSupport ?? defaultLeftSupport
});

/**
 * Drops a PEP result saved with the former mocked shape (PAPOTO-like `parameter_1_2`/`parameter_2_3`/`parameter_1_3`,
 * no `parameter_1/2/3`), which is not an engine result, together with the automatic 15°C result derived from it.
 * @param data - The stored field measure
 * @returns The measure itself, or without its legacy PEP result so that a real calculation is required
 */
export const dropLegacyPepResult = (data: FieldMeasure): FieldMeasure => {
  const pep = data.outputs.pep;
  if (!pep || typeof pep.parameter_1 === 'number') return data;
  return clearAutoParameter15C({ ...data, outputs: { ...data.outputs, pep: null } });
};

/**
 * Inputs of `Task.calculatePep` read from the measure; an empty input counts as 0.
 * @param data - The field measure
 * @returns The span and the three measured points sent to the engine
 */
export const buildPepTaskInputs = (data: FieldMeasure): TaskInputs[Task.calculatePep] => ({
  spanLength: data.lengthBetweenSightGD || 0,
  elevationDifference: data.elevationDifferenceBetweenSightGD || 0,
  x1: data.xSight1 || 0,
  z1: data.ySight1 || 0,
  x2: data.xSight2 || 0,
  z2: data.ySight2 || 0,
  x3: data.xSight3 || 0,
  z3: data.ySight3 || 0
});

/**
 * Span starting at the selected left support (the PEP form stores a support index).
 * @param pepLeftSupport - The selected support index
 * @param supportCount - Number of supports of the section
 * @returns The `[left, right]` support indexes, or `null` when none is selected or for the last support of the section
 */
export const getPepSelectedSpan = (
  pepLeftSupport: string | null | undefined,
  supportCount: number
): number[] | null => {
  const leftIndex = Number(pepLeftSupport ?? Number.NaN);
  return Number.isNaN(leftIndex) || leftIndex + 1 >= supportCount ? null : [leftIndex, leftIndex + 1];
};

/**
 * Span length (`span_length`, as displayed by the PEP form) and elevation difference of the span starting at the
 * PEP left support, as calculated by the engine. Shared by the form, the report and the export.
 * @param litData - The current section output parameters (or `null`)
 * @param pepLeftSupport - The selected support index
 * @param supportCount - Number of supports of the section
 * @returns Both distances in meters, each `null` when unavailable
 */
export const getPepCalculatedDistances = (
  litData: GetSectionOutput | null,
  pepLeftSupport: string | null | undefined,
  supportCount: number
): { horizontal: number | null; vertical: number | null } => {
  const span = getPepSelectedSpan(pepLeftSupport, supportCount);
  return {
    horizontal: getCalculatedSpanLength(span, litData?.output_parameters.span_length),
    vertical: getCalculatedSpanLength(span, litData?.output_parameters.elevation)
  };
};
