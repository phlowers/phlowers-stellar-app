/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { FieldMeasure, FieldMeasureOutputs } from '@shared/domain/models/field-measure.model';

/** Default calculation type of a tangent aiming form: the parameter is the result, computed from the tangent angle. */
export const TANGENT_AIMING_CALCULATION_TYPE: FieldMeasure['calculationType'] = 'parametre';

/** Min/max bounds and default for the measured solar beam input (in W/m²). Decimals are not allowed. */
export const MEASURED_SOLAR_FLUX_BOUNDS = { min: 0, max: 2000, default: 0 };

/** Default values of the papoto calculation inputs. */
export const PAPOTO_INPUT_DEFAULTS = {
  leftSupport: null,
  spanLength: null,
  measuredElevationDifference: null,
  HL: null,
  H1: null,
  H2: null,
  H3: null,
  HR: null,
  VL: null,
  V1: null,
  V2: null,
  V3: null,
  VR: null
} satisfies Partial<FieldMeasure>;

/** Default values of the PEP calculation inputs. */
export const PEP_INPUT_DEFAULTS = {
  pepLeftSupport: null,
  lengthBetweenSightGD: 0,
  elevationDifferenceBetweenSightGD: 0,
  xSight1: 0,
  xSight2: 0,
  xSight3: 0,
  ySight1: 0,
  ySight2: 0,
  ySight3: 0
} satisfies Partial<FieldMeasure>;

/** Default empty outputs for a new field measure. */
export const initialFieldMeasureOutputs: FieldMeasureOutputs = {
  papoto: null,
  cableTemperature: null,
  parameter15C: null,
  tangentAimingSupport: null,
  tangentAimingExterior: null,
  tangentAimingInterior: null,
  pep: null
};

/**
 * Section-independent defaults of a field measure: every field except the identity (`uuid`), the moment of the
 * measure (`date`, `time`, `season`) and the `outputs`. The section-derived fields (`link`, `voltage`, …) default
 * to `null`; `createInitialMeasureData` fills them from the section. Used by `createInitialMeasureData` and by the
 * deep normalization of imported files.
 */
export const FIELD_MEASURE_INPUT_DEFAULTS: Omit<FieldMeasure, 'uuid' | 'date' | 'time' | 'season' | 'outputs'> = {
  name: '',
  link: null,
  voltage: null,
  spanType: null,
  phaseNumber: null,
  numberOfConductors: null,
  cableName: null,
  span: null,
  longitude: null,
  latitude: null,
  altitude: null,
  azimuth: null,
  ambientTemperature: null,
  windSpeed: null,
  windSpeedUnit: 'kmh',
  windDirection: null,
  skyCover: null,
  calculationMethod: 'papoto',
  ...PAPOTO_INPUT_DEFAULTS,
  cableHAccDistance: null,
  cableVerticalAccAngle: null,
  calculationType: TANGENT_AIMING_CALCULATION_TYPE,
  cableTangentAngle: null,
  cableParameter: null,
  tangentLeftSupport: null,
  tangentSpanLength: null,
  exteriorLeftSupport: null,
  exteriorSpanLength: null,
  exteriorHAccDistance: null,
  exteriorVerticalAccAngleLeft: null,
  exteriorVerticalAccAngleRight: null,
  exteriorCalculationType: TANGENT_AIMING_CALCULATION_TYPE,
  exteriorParameter: null,
  exteriorTangentAngle: null,
  interiorLeftSupport: null,
  interiorSpanLength: null,
  interiorHAccDistance: null,
  interiorVerticalAccAngleLeft: null,
  interiorVerticalAccAngleRight: null,
  interiorCalculationType: TANGENT_AIMING_CALCULATION_TYPE,
  interiorParameter: null,
  interiorTangentAngle: null,
  ...PEP_INPUT_DEFAULTS,
  transit: null,
  windIncidence: null,
  windIncidenceMode: 'auto',
  diffuseSolarFlux: 123,
  directSolarFlux: null,
  diffuseDirectSolarFlux: 246,
  diffusedSolarFlux: null,
  measuredDiffusedPlusDirectSolarFlux: MEASURED_SOLAR_FLUX_BOUNDS.default,
  measuredDiffusedSolarFlux: null,
  diffusedPlusDirectSolarFlux: null,
  updateMode15C: 'auto',
  parameterPapoto: null,
  parameterUncertaintyPapoto: null,
  cableTemperatureCalibration: null,
  cableTemperatureCalibrationUncertainty: null,
  manualParameterCalculation15CWithoutWind: null
};
