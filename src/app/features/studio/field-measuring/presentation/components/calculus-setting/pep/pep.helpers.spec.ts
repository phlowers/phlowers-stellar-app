import { describe, it, expect } from 'vitest';
import { createTestMeasureData } from '@features/studio/field-measuring/presentation/helpers';
import { FieldMeasure, PepResult } from '@features/studio/field-measuring/domain/types';
import { PepNumericField } from './pep.interfaces';
import { GetSectionOutput } from '@services/worker_python/tasks/types';
import {
  applyPepDefaults,
  dropLegacyPepResult,
  getPepCalculatedDistances,
  getPepFieldError,
  getPepSelectedSpan,
  isPepDataValid
} from './pep.helpers';

const pepMeasure = (overrides: Partial<FieldMeasure> = {}) =>
  createTestMeasureData({ calculationMethod: 'pep', pepLeftSupport: '1', ...overrides });

describe('isPepDataValid', () => {
  it('accepts the default values with a left support (RG.PEP.*.2)', () => {
    expect(isPepDataValid(pepMeasure())).toBe(true);
  });

  it('requires a left support', () => {
    expect(isPepDataValid(pepMeasure({ pepLeftSupport: null }))).toBe(false);
  });

  it.each<[PepNumericField, number, boolean]>([
    ['lengthBetweenSightGD', 0, true],
    ['lengthBetweenSightGD', 5000, true],
    ['lengthBetweenSightGD', -0.01, false],
    ['lengthBetweenSightGD', 5000.01, false],
    ['lengthBetweenSightGD', 12.345, false],
    ['lengthBetweenSightGD', 12.34, true],
    ['elevationDifferenceBetweenSightGD', -1000, true],
    ['elevationDifferenceBetweenSightGD', 1000, true],
    ['elevationDifferenceBetweenSightGD', -1000.01, false],
    ['elevationDifferenceBetweenSightGD', 1000.01, false],
    ['xSight1', -1, false],
    ['xSight2', 5000.01, false],
    ['xSight3', 0.1, true],
    ['ySight1', -1000.01, false],
    ['ySight2', 1000, true],
    ['ySight3', 0.005, false]
  ])('%s = %s is valid: %s', (field, value, expected) => {
    expect(isPepDataValid(pepMeasure({ [field]: value }))).toBe(expected);
  });

  it('rejects an empty numeric input', () => {
    expect(isPepDataValid(pepMeasure({ xSight1: null }))).toBe(false);
  });
});

describe('getPepFieldError', () => {
  it.each<[PepNumericField, number | null, string | null, object]>([
    ['xSight1', null, 'common.required', {}],
    ['xSight1', -1, 'common.min-value-error', { min: 0 }],
    ['ySight1', 1000.01, 'common.max-value-error', { max: 1000 }],
    ['lengthBetweenSightGD', 12.345, 'common.max-decimals-error', { maxDecimals: 2 }],
    ['elevationDifferenceBetweenSightGD', -12.34, null, {}]
  ])('%s = %s gives %s', (field, value, key, params) => {
    expect(getPepFieldError(field, value)).toEqual(key ? { key, params } : null);
  });
});

describe('applyPepDefaults', () => {
  it('fills the empty inputs with the departure support and 0', () => {
    const result = applyPepDefaults(pepMeasure({ pepLeftSupport: null, xSight1: null, ySight2: null }), '4');
    expect(result.pepLeftSupport).toBe('4');
    expect(result.xSight1).toBe(0);
    expect(result.ySight2).toBe(0);
  });

  it('keeps the values already entered', () => {
    const result = applyPepDefaults(pepMeasure({ pepLeftSupport: '2', xSight1: 7 }), '4');
    expect(result.pepLeftSupport).toBe('2');
    expect(result.xSight1).toBe(7);
  });
});

describe('dropLegacyPepResult', () => {
  const pepResult = {
    parameter: 1500,
    parameter_1: 1490,
    parameter_2: 1510,
    parameter_3: 1500,
    checkValidity: true,
    uncertainty: 4
  };
  const legacyResult = {
    parameter: 2000,
    parameter_1_2: 1990,
    parameter_2_3: 2010,
    parameter_1_3: 2000,
    checkValidity: true,
    uncertainty: 5
  } as unknown as PepResult;
  const parameter15C = { parameter15CMinusUncertainty: 1, parameter15C: 2, parameter15CPlusUncertainty: 3 };
  const withOutputs = (pep: PepResult | null, updateMode15C: 'auto' | 'manual' = 'auto') => {
    const base = pepMeasure({ updateMode15C });
    return { ...base, outputs: { ...base.outputs, pep, parameter15C } };
  };

  it('drops the former mocked result and the automatic 15°C result derived from it', () => {
    const result = dropLegacyPepResult(withOutputs(legacyResult));
    expect(result.outputs.pep).toBeNull();
    expect(result.outputs.parameter15C).toBeNull();
  });

  it('keeps a manual 15°C result', () => {
    const result = dropLegacyPepResult(withOutputs(legacyResult, 'manual'));
    expect(result.outputs.pep).toBeNull();
    expect(result.outputs.parameter15C).toEqual(parameter15C);
  });

  it('keeps an engine result and a measure without PEP result untouched', () => {
    const calculated = withOutputs(pepResult);
    expect(dropLegacyPepResult(calculated)).toBe(calculated);
    const empty = withOutputs(null);
    expect(dropLegacyPepResult(empty)).toBe(empty);
  });
});

describe('getPepSelectedSpan', () => {
  it.each<[string | null | undefined, number | null]>([
    ['0', 0],
    ['1', 1],
    ['2', null],
    [null, null],
    [undefined, null],
    ['abc', null]
  ])('left support %s gives the span starting at %s', (left, start) => {
    expect(getPepSelectedSpan(left, 3)).toEqual(start === null ? null : [start, start + 1]);
  });
});

describe('getPepCalculatedDistances', () => {
  const litData = {
    output_parameters: {
      span_length: [250.4, 300.1, 0],
      horizontal_distance: [240, 290, 0],
      elevation: [12.3, -4.5, 0]
    }
  } as unknown as GetSectionOutput;

  it('reads the span length and elevation of the span starting at the left support', () => {
    expect(getPepCalculatedDistances(litData, '1', 3)).toEqual({ horizontal: 300.1, vertical: -4.5 });
  });

  it.each<[string, GetSectionOutput | null, string | null]>([
    ['without litData', null, '0'],
    ['without left support', litData, null],
    ['for the last support', litData, '2']
  ])('gives null distances %s', (_, data, left) => {
    expect(getPepCalculatedDistances(data, left, 3)).toEqual({ horizontal: null, vertical: null });
  });
});
