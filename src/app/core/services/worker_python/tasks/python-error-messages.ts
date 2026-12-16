/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { TranslocoService } from '@jsverse/transloco';
import { PythonDiagnostic } from './python-diagnostic.interfaces';
import { PythonErrorCode } from './types';

/** Map of Python exception class names to their i18n translation keys. */
const PYTHON_ERROR_KEYS: Record<PythonErrorCode, string> = {
  [PythonErrorCode.SolverError]: 'shared.python-errors.solver-error',
  [PythonErrorCode.SuspectedChainReversal]: 'shared.python-errors.suspected-chain-reversal',
  [PythonErrorCode.ConvergenceError]: 'shared.python-errors.convergence-error',
  [PythonErrorCode.ShapeError]: 'shared.python-errors.shape-error',
  [PythonErrorCode.DataWarning]: 'shared.python-errors.data-warning',
  [PythonErrorCode.BalanceEngineWarning]: 'shared.python-errors.balance-engine-warning',
  [PythonErrorCode.NonLinearCableNotAvailable]: 'shared.python-errors.non-linear-cable-not-available',
  [PythonErrorCode.RtsDataNotAvailable]: 'shared.python-errors.rts-data-not-available',
  [PythonErrorCode.NoIntersectionPlaneWarning]: 'shared.python-errors.no-intersection-plane-warning',
  [PythonErrorCode.NoIntersectionPlaneForDistanceError]:
    'shared.python-errors.no-intersection-plane-for-distance-error',
  [PythonErrorCode.MeasurementDataNotAvailable]: 'shared.python-errors.measurement-data-not-available',
  [PythonErrorCode.UncertaintyNotAvailable]: 'shared.python-errors.uncertainty-not-available',
  [PythonErrorCode.InvalidManipulationIndex]: 'shared.python-errors.invalid-manipulation-index',
  [PythonErrorCode.InvalidManipulationKeys]: 'shared.python-errors.invalid-manipulation-keys',
  [PythonErrorCode.InvalidManipulationRange]: 'shared.python-errors.invalid-manipulation-range',
  [PythonErrorCode.SupportOutOfRangeError]: 'shared.python-errors.support-out-of-range-error',
  [PythonErrorCode.GeneratedPointsNoneError]: 'shared.python-errors.generated-points-none-error',
  [PythonErrorCode.NightTimeError]: 'shared.python-errors.night-time-error',
  [PythonErrorCode.ObstacleNotFoundError]: 'shared.python-errors.obstacle-not-found-error',
  [PythonErrorCode.EstimateOnSplitSupportError]: 'shared.python-errors.estimate-on-split-support-error',
  [PythonErrorCode.EstimationInputError]: 'shared.python-errors.estimation-input-error',
  [PythonErrorCode.EstimationLoadPositionError]: 'shared.python-errors.estimation-load-position-error',
  [PythonErrorCode.EstimationNotConvergedError]: 'shared.python-errors.estimation-not-converged-error',
  [PythonErrorCode.EstimationNotConvergedWarning]: 'shared.python-errors.estimation-not-converged-warning',
  [PythonErrorCode.EstimationTargetAboveBoundsWarning]: 'shared.python-errors.estimation-target-above-bounds-warning',
  [PythonErrorCode.EstimationTargetBelowBoundsWarning]: 'shared.python-errors.estimation-target-below-bounds-warning',
  [PythonErrorCode.EstimationWarning]: 'shared.python-errors.estimation-warning',
  [PythonErrorCode.ConformityInputError]: 'shared.python-errors.conformity-input-error',
  [PythonErrorCode.EngineConfigWarning]: 'shared.python-errors.engine-config-warning',
  [PythonErrorCode.PepPointOutOfSpanError]: 'shared.python-errors.pep-point-out-of-span-error',
  [PythonErrorCode.PepPointNearSupportError]: 'shared.python-errors.pep-point-near-support-error',
  [PythonErrorCode.PepParameterOutOfRangeError]: 'shared.python-errors.pep-parameter-out-of-range-error'
};

/**
 * Formats a `PythonErrorCode` into a localized human-readable string.
 * Returns `null` when the code is `null` or unrecognized, allowing the caller to apply its own fallback.
 *
 * @param code - The Python exception class name, or `null`
 * @param translocoService - The translation service (injected by caller)
 * @param params - Interpolation parameters of the message (e.g. the search bounds of an estimation)
 * @returns The localized message, or `null` if no mapping exists
 */
export const formatPythonError = (
  code: PythonErrorCode | null,
  translocoService: TranslocoService,
  params?: Record<string, unknown>
): string | null => {
  if (code === null) {
    return null;
  }
  const key = PYTHON_ERROR_KEYS[code];
  return key ? translocoService.translate(key, params) : null;
};

/**
 * Formats the captured Python warnings (`warnings.warn()`, e.g. `BalanceEngineWarning`) into
 * localized messages, one per code: warnings are collected per entity (obstacle, floor…) but
 * their message only carries the code, so several of them would repeat the same text.
 *
 * @param diagnostics - The diagnostics returned by the worker task
 * @param translocoService - The translation service (injected by caller)
 * @param params - Interpolation parameters of the messages (e.g. the search bounds of an estimation)
 * @returns The localized warning messages, without duplicates nor unmapped codes
 */
export const formatPythonWarnings = (
  diagnostics: PythonDiagnostic[],
  translocoService: TranslocoService,
  params?: Record<string, unknown>
): string[] => {
  const warningCodes = new Set(
    diagnostics.filter((diagnostic) => diagnostic.origin === 'warning').map((diagnostic) => diagnostic.code)
  );
  return [...warningCodes]
    .map((code) => formatPythonError(code, translocoService, params))
    .filter((message): message is string => message !== null);
};
