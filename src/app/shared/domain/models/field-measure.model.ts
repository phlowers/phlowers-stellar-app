/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/**
 * Sky cover (nebulosity) scale, from N0 (clear sky) to N8 (fully covered).
 * Canonical values exchanged with the Python engine; display labels live in the presentation layer.
 */
export enum SkyCover {
  N0 = 'N0',
  N1 = 'N1',
  N2 = 'N2',
  N3 = 'N3',
  N4 = 'N4',
  N5 = 'N5',
  N6 = 'N6',
  N7 = 'N7',
  N8 = 'N8'
}

/** Complete data model for a field measurement session, including inputs, settings, and computed outputs. */
export interface FieldMeasure {
  uuid: string;
  name: string;
  link: string | null;
  voltage: string | null;
  spanType: string | null;
  phaseNumber: number | null;
  numberOfConductors: number | null;
  span: number[] | null;
  longitude: number | null;
  latitude: number | null;
  altitude: number | null;
  azimuth: number | null;
  date: Date | null;
  time: Date | null;
  season: 'summer' | 'winter';
  ambientTemperature: number | null;
  windSpeed: number | null;
  windSpeedUnit: 'kmh' | 'ms';
  windDirection: string | null;
  skyCover: SkyCover | null;
  // Parameter calculation fields
  calculationMethod: 'papoto' | 'tangente-aiming' | 'tangente-aiming-exterior' | 'tangente-aiming-interior' | 'pep';
  leftSupport: string | null;
  // Papoto fields
  spanLength: number | null;
  measuredElevationDifference: number | null;
  HL: number | null;
  H1: number | null;
  H2: number | null;
  H3: number | null;
  HR: number | null;
  VL: number | null;
  V1: number | null;
  V2: number | null;
  V3: number | null;
  VR: number | null;
  // Visées tangentes fields
  cableHAccDistance: number | null;
  cableVerticalAccAngle: number | null;
  /** Names the result of the tangent aiming: `parametre` (tangent angle entered) or `tangente` (parameter entered). */
  calculationType: 'parametre' | 'tangente';
  cableTangentAngle: number | null;
  cableParameter: number | null;
  tangentLeftSupport: string | null;
  tangentSpanLength: number | null;
  // Visées tangentes (extérieur) fields
  exteriorLeftSupport: string | null;
  exteriorSpanLength: number | null;
  exteriorHAccDistance: number | null;
  exteriorVerticalAccAngleLeft: number | null;
  exteriorVerticalAccAngleRight: number | null;
  exteriorCalculationType: 'parametre' | 'tangente';
  exteriorParameter: number | null;
  exteriorTangentAngle: number | null;
  // Visées tangentes (intérieur) fields
  interiorLeftSupport: string | null;
  interiorSpanLength: number | null;
  interiorHAccDistance: number | null;
  interiorVerticalAccAngleLeft: number | null;
  interiorVerticalAccAngleRight: number | null;
  interiorCalculationType: 'parametre' | 'tangente';
  interiorParameter: number | null;
  interiorTangentAngle: number | null;
  // PEP fields
  pepLeftSupport: string | null;
  lengthBetweenSightGD: number | null;
  elevationDifferenceBetweenSightGD: number | null;
  xSight1: number | null;
  xSight2: number | null;
  xSight3: number | null;
  ySight1: number | null;
  ySight2: number | null;
  ySight3: number | null;
  // Temperature calculation fields
  cableName: string | null;
  transit: number | null;
  windIncidence: number | null;
  windIncidenceMode: 'auto' | 'perpendicular';
  diffuseSolarFlux: number | null;
  directSolarFlux: number | null;
  diffuseDirectSolarFlux: number | null;
  diffusedSolarFlux: number | null;
  measuredDiffusedPlusDirectSolarFlux: number | null;
  measuredDiffusedSolarFlux: number | null;
  diffusedPlusDirectSolarFlux: number | null;
  // Parameter at 15°C without wind fields
  updateMode15C: 'auto' | 'manual';
  parameterPapoto: number | null;
  parameterUncertaintyPapoto: number | null;
  cableTemperatureCalibration: number | null;
  cableTemperatureCalibrationUncertainty: number | null;
  manualParameterCalculation15CWithoutWind: ManualParameterCalculation15CWithoutWind | null;
  /** Tab displayed when the measure was last saved, restored when it is reopened. */
  savedTab?: FieldMeasureTab | null;
  outputs: FieldMeasureOutputs;
}

/** Tabs of the field measuring dialog. */
export type FieldMeasureTab =
  'terrainData' | 'parameterCalculation' | 'temperatureCalculation' | 'parameterAt15CWithoutWind';

/** Aggregated output results of a field measurement calculation. */
export interface FieldMeasureOutputs {
  /** PAPOTO calculation result, if computed. */
  papoto: PapotoResult | null;
  /** Cable temperature calculation result, if computed. */
  cableTemperature: TemperatureCalculationResult | null;
  /** Parameter at 15°C calculation result, if computed. */
  parameter15C: Parameter15CResult | null;
  /** Tangent aiming (support) calculation result, if computed. */
  tangentAimingSupport: TangentAimingSupportResult | null;
  /** Tangent aiming (exterior) calculation result, if computed. */
  tangentAimingExterior: TangentAimingSupportResult | null;
  /** Tangent aiming (interior) calculation result, if computed. */
  tangentAimingInterior: TangentAimingSupportResult | null;
  /** PEP calculation result, if computed (absent from measures saved before PEP existed). */
  pep?: PepResult | null;
}

/** Result of a tangent aiming calculation (support, interior or exterior). */
export interface TangentAimingSupportResult {
  /** Parameter in meters: computed from the tangent angle, or the entered parameter in `tangente` calculation type. */
  parameter: number;
  uncertainty: number;
  criterion: number;
  checkValidity: boolean;
  /** Cable tangent angle in grads computed from the entered parameter; only set in `tangente` calculation type. */
  tangentAngle?: number;
}

/** Result of the parameter at 15°C without wind calculation including uncertainty bounds. */
export interface Parameter15CResult {
  parameter15CMinusUncertainty: number;
  parameter15C: number;
  parameter15CPlusUncertainty: number;
}

/** Result of the cable temperature calculation from environmental conditions. */
export interface TemperatureCalculationResult {
  cableSolarFlux: number;
  cableTemperature: number;
  cableTemperatureUncertainty: number;
}

/** Result of the PAPOTO parameter calculation with validity check. */
export interface PapotoResult {
  parameter: number;
  parameter_1_2: number;
  parameter_2_3: number;
  parameter_1_3: number;
  checkValidity: boolean;
  uncertainty: number;
}

/** Result of the PEP parameter calculation with validity check. */
export interface PepResult {
  parameter: number;
  parameter_1: number;
  parameter_2: number;
  parameter_3: number;
  checkValidity: boolean;
  uncertainty: number;
}

/** Manual input values for the 15°C without wind parameter calculation. */
export interface ManualParameterCalculation15CWithoutWind {
  parameterPapoto: number | null;
  parameterUncertaintyPapoto: number | null;
  cableTemperatureCalibration: number | null;
  cableTemperatureCalibrationUncertainty: number | null;
}
