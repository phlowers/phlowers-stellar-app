/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { CatalogCable } from '@shared/domain';
import { DEFAULT_AMBIENT_TEMPERATURE, DEFAULT_SOLAR_FLUX } from './ist-reduction.constantes';
import { toIstInputs, toIstReductionResult, toUniqueSortedOptions } from './ist-reduction.helpers';
import { IstReductionFormValue } from './ist-reduction.interfaces';

const CABLE = { name: 'Fake cable' } as CatalogCable;

function buildFormValue(overrides: Partial<IstReductionFormValue> = {}): IstReductionFormValue {
  return {
    cableName: CABLE.name,
    linkAdr: 'Fake link',
    litAdr: 'Fake LIT',
    measuredIntensity: 500,
    measuredTemperatureDelta: 12.5,
    thermalLimit: 100,
    windSpeed: 0.6,
    winter: { ambientTemperature: DEFAULT_AMBIENT_TEMPERATURE.winter, solarFlux: DEFAULT_SOLAR_FLUX.winter },
    intermediate: {
      ambientTemperature: DEFAULT_AMBIENT_TEMPERATURE.intermediate,
      solarFlux: DEFAULT_SOLAR_FLUX.intermediate
    },
    summer: { ambientTemperature: DEFAULT_AMBIENT_TEMPERATURE.summer, solarFlux: DEFAULT_SOLAR_FLUX.summer },
    ...overrides
  };
}

describe('toIstInputs', () => {
  it('builds the task inputs from a complete form, without the link and the LIT', () => {
    expect(toIstInputs(buildFormValue(), CABLE)).toEqual({
      cable: CABLE,
      measuredIntensity: 500,
      measuredTemperatureDifference: 12.5,
      maxConductorTemperature: 100,
      windSpeed: 0.6,
      ambientTemperatureWinter: 10,
      ambientTemperatureIntermediate: 20,
      ambientTemperatureSummer: 30,
      solarIrradianceWinter: 400,
      solarIrradianceIntermediate: 600,
      solarIrradianceSummer: 30
    });
  });

  it('keeps a zero value, which is not an empty field', () => {
    const inputs = toIstInputs(buildFormValue({ measuredIntensity: 0, windSpeed: 0 }), CABLE);
    expect(inputs).toMatchObject({ measuredIntensity: 0, windSpeed: 0 });
  });

  it.each([
    ['measuredIntensity', buildFormValue({ measuredIntensity: null })],
    ['measuredTemperatureDelta', buildFormValue({ measuredTemperatureDelta: null })],
    ['thermalLimit', buildFormValue({ thermalLimit: null })],
    ['windSpeed', buildFormValue({ windSpeed: null })],
    ['winter temperature', buildFormValue({ winter: { ambientTemperature: null, solarFlux: 400 } })],
    ['intermediate flux', buildFormValue({ intermediate: { ambientTemperature: 20, solarFlux: null } })],
    ['summer temperature', buildFormValue({ summer: { ambientTemperature: null, solarFlux: 30 } })]
  ])('returns null while %s is empty', (_field, value) => {
    expect(toIstInputs(value, CABLE)).toBeNull();
  });
});

describe('toIstReductionResult', () => {
  it('maps each Python output field to its season without inverting them', () => {
    expect(toIstReductionResult({ istReductionWinter: 3, istReductionIntermediate: 2, istReductionSummer: 1 })).toEqual(
      { winter: 3, intermediate: 2, summer: 1 }
    );
  });
});

describe('toUniqueSortedOptions', () => {
  it('removes duplicates and sorts by the key text', () => {
    const items = [{ name: 'Beta' }, { name: 'Alpha' }, { name: 'Beta' }, { name: 'Gamma' }];
    expect(toUniqueSortedOptions(items, 'name')).toEqual([
      { label: 'Alpha', value: 'Alpha' },
      { label: 'Beta', value: 'Beta' },
      { label: 'Gamma', value: 'Gamma' }
    ]);
  });

  it('ignores empty and blank values', () => {
    const items = [{ link_adr: '' }, { link_adr: '  ' }, { link_adr: 'Fake link' }];
    expect(toUniqueSortedOptions(items, 'link_adr')).toEqual([{ label: 'Fake link', value: 'Fake link' }]);
  });

  it('returns no option for an empty list', () => {
    expect(toUniqueSortedOptions([], 'lit_adr')).toEqual([]);
  });
});
