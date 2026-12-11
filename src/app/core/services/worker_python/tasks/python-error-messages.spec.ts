/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { formatPythonError, formatPythonWarnings } from './python-error-messages';
import { PythonDiagnostic } from './python-diagnostic.interfaces';
import { PythonErrorCode } from './types';

describe('formatPythonError', () => {
  let translocoService: TranslocoService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'shared.python-errors.solver-error': 'A solver error occurred.',
              'shared.python-errors.suspected-chain-reversal':
                'The insulator chain is suspected to have reversed (above horizontal position).',
              'shared.python-errors.convergence-error': 'The solver failed to converge.',
              'shared.python-errors.shape-error': 'A shape mismatch was detected in arrays.',
              'shared.python-errors.data-warning': 'A data-related warning was raised.',
              'shared.python-errors.balance-engine-warning': 'A balance engine warning was raised.',
              'shared.python-errors.rts-data-not-available':
                'RTS catalog data (rts_cable, rts_layer_*) is missing or contains NaN values.',
              'shared.python-errors.no-intersection-plane-warning':
                'The object position imposes a distance plane that does not intersect the cable.',
              'shared.python-errors.no-intersection-plane-for-distance-error':
                'No intersection plane was found for the distance calculation.',
              'shared.python-errors.measurement-data-not-available': 'Measurement data is not available.',
              'shared.python-errors.uncertainty-not-available': 'Uncertainty data is not available.',
              'shared.python-errors.invalid-manipulation-index': 'The manipulation index provided is invalid.',
              'shared.python-errors.invalid-manipulation-keys': 'The manipulation keys provided are invalid.',
              'shared.python-errors.invalid-manipulation-range': 'The manipulation range provided is invalid.',
              'shared.python-errors.support-out-of-range-error': 'The support is out of the valid range.',
              'shared.python-errors.generated-points-none-error': 'No generated points were found after computation.',
              'shared.python-errors.obstacle-not-found-error':
                'The obstacle is not registered in the calculation engine.',
              'shared.python-errors.estimate-on-split-support-error':
                'Estimation is not possible on a span split by a virtual support.',
              'shared.python-errors.estimation-input-error': 'The estimation inputs are missing or invalid.',
              'shared.python-errors.estimation-load-position-error':
                'The load position must be strictly inside the span, not on a support.',
              'shared.python-errors.estimation-not-converged-error':
                'The distance to the obstacle cannot be computed within the estimation bounds.',
              'shared.python-errors.estimation-not-converged-warning':
                'The target cannot be reached within the estimation bounds.',
              'shared.python-errors.estimation-target-above-bounds-warning':
                'The target cannot be reached: it needs more than {{ upperBound }}.',
              'shared.python-errors.estimation-target-below-bounds-warning':
                'The target cannot be reached: it needs less than {{ lowerBound }}.',
              'shared.python-errors.estimation-warning': 'The existing load on the estimated span was ignored.',
              'shared.python-errors.conformity-input-error': 'The conformity inputs are missing or invalid.',
              'shared.python-errors.engine-config-warning': 'Hidden engine options were modified.',
              'shared.python-errors.pep-point-out-of-span-error':
                'The PEP measured points must be strictly inside the span.',
              'shared.python-errors.pep-point-near-support-error': 'A PEP measured point is too close to a support.',
              'shared.python-errors.pep-parameter-out-of-range-error':
                'The calculated PEP parameter is outside the accepted range.'
            }
          },
          translocoConfig: {
            availableLangs: ['en'],
            defaultLang: 'en'
          },
          preloadLangs: true
        })
      ]
    });
    translocoService = TestBed.inject(TranslocoService);
    translocoService.setActiveLang('en');
  });

  it('should return null when code is null', () => {
    expect(formatPythonError(null, translocoService)).toBeNull();
  });

  it('should return the localized message for a known code', () => {
    expect(formatPythonError(PythonErrorCode.SolverError, translocoService)).toBe('A solver error occurred.');
  });

  it.each([
    [PythonErrorCode.EstimateOnSplitSupportError, 'Estimation is not possible on a span split by a virtual support.'],
    [PythonErrorCode.EstimationInputError, 'The estimation inputs are missing or invalid.'],
    [
      PythonErrorCode.EstimationLoadPositionError,
      'The load position must be strictly inside the span, not on a support.'
    ],
    [
      PythonErrorCode.EstimationNotConvergedError,
      'The distance to the obstacle cannot be computed within the estimation bounds.'
    ],
    [PythonErrorCode.EstimationNotConvergedWarning, 'The target cannot be reached within the estimation bounds.'],
    [PythonErrorCode.EstimationWarning, 'The existing load on the estimated span was ignored.'],
    [PythonErrorCode.ObstacleNotFoundError, 'The obstacle is not registered in the calculation engine.'],
    [PythonErrorCode.ConformityInputError, 'The conformity inputs are missing or invalid.'],
    [PythonErrorCode.EngineConfigWarning, 'Hidden engine options were modified.'],
    [PythonErrorCode.PepPointOutOfSpanError, 'The PEP measured points must be strictly inside the span.'],
    [PythonErrorCode.PepPointNearSupportError, 'A PEP measured point is too close to a support.'],
    [PythonErrorCode.PepParameterOutOfRangeError, 'The calculated PEP parameter is outside the accepted range.']
  ])('should return the localized message for %s', (code, expected) => {
    expect(formatPythonError(code, translocoService)).toBe(expected);
  });

  it('should interpolate the given params in the message', () => {
    expect(
      formatPythonError(PythonErrorCode.EstimationTargetAboveBoundsWarning, translocoService, {
        upperBound: '250 °C'
      })
    ).toBe('The target cannot be reached: it needs more than 250 °C.');
    expect(
      formatPythonError(PythonErrorCode.EstimationTargetBelowBoundsWarning, translocoService, {
        lowerBound: '-50 °C'
      })
    ).toBe('The target cannot be reached: it needs less than -50 °C.');
  });

  it.each(Object.values(PythonErrorCode))('should format code %s to a non-null, non-empty message', (code) => {
    const message = formatPythonError(code, translocoService);
    expect(message).not.toBeNull();
    expect(typeof message).toBe('string');
    expect(message?.length).toBeGreaterThan(0);
  });

  describe('formatPythonWarnings', () => {
    const diagnostic = (code: PythonErrorCode, origin: PythonDiagnostic['origin']): PythonDiagnostic => ({
      code,
      severity: 'warning',
      origin,
      rawText: `${code}: raw`
    });

    it('returns one message per captured warning code, in order', () => {
      const messages = formatPythonWarnings(
        [
          diagnostic(PythonErrorCode.BalanceEngineWarning, 'warning'),
          diagnostic(PythonErrorCode.EstimationWarning, 'warning'),
          diagnostic(PythonErrorCode.BalanceEngineWarning, 'warning')
        ],
        translocoService
      );

      expect(messages).toEqual([
        'A balance engine warning was raised.',
        'The existing load on the estimated span was ignored.'
      ]);
    });

    it('ignores exception diagnostics', () => {
      expect(
        formatPythonWarnings([diagnostic(PythonErrorCode.ConvergenceError, 'exception')], translocoService)
      ).toEqual([]);
    });
  });
});
