/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  CableAdjustmentInputs,
  CableAdjustmentResult,
  CableSpanManipulation,
  CableSupportManipItem,
  CatalogCable,
  ClimateCharge,
  PapotoResult,
  Section,
  SkyCover,
  SpanLoad,
  TangentAimingSupportResult,
  PepResult
} from '@shared/domain';
import { View } from '@shared/types/plot.types';
import { Obstacle } from '@shared/domain/models/obstacle.model';
import { PoseResults } from '@shared/domain/models/section.model';

/**
 * Available calculation tasks for the Python worker.
 *
 * @remarks
 * Each task corresponds to a specific calculation or operation
 * that can be performed by the mechaphlowers Python library.
 *
 * @category Worker Types
 */
export enum Task {
  //  Initialize line geometry (LIT - Ligne Informatisée de Transport)
  initLit = 'initLit',
  // Change climate/load state and recalculate
  changeState = 'changeState',
  // Refresh the projection view
  refreshProjection = 'refreshProjection',
  // Get coordinates for support display
  getSupportCoordinates = 'getSupportCoordinates',
  // Calculate PAPOTO (field measurement) parameters
  calculatePapoto = 'calculatePapoto',
  // Calculate the parameter by tangent aiming (ground measurement)
  calculateTangentAiming = 'calculateTangentAiming',
  // Calculate PEP (field measurement) parameters
  calculatePep = 'calculatePep',
  // Calculate guying forces and angles
  calculateGuying = 'calculateGuying',
  // Calculate sighting angles at mid-span sag for cable adjustment
  calculateCableAdjustment = 'calculateCableAdjustment',
  // Set Python logging level
  setLogLevel = 'setLogLevel',
  // Calculate cable temperature from ambient conditions
  temperatureCalculation = 'temperatureCalculation',
  // Calculate some sun radiations from datetime, coordinates and sky cover
  diffuseAndBeamRadiationsCalculation = 'diffuseAndBeamRadiationsCalculation',
  // Estimate sky cover from measured sun radiation
  estimateSkyCover = 'estimateSkyCover',
  // Calculate parameter at 15°C without wind
  calculateParameter15CWithoutWind = 'calculateParameter15CWithoutWind',
  // Set the number of calculation points per span
  setResolution = 'setResolution',
  // Get Python-side configuration constants
  getConfig = 'getConfig',
  // Get the live value of the hidden mechaphlowers options that can be overloaded
  getEngineConfig = 'getEngineConfig',
  // Overload hidden mechaphlowers options (not exposed in the interface)
  setEngineConfig = 'setEngineConfig',
  // Add obstacles in bulk
  addBulkObstacles = 'addBulkObstacles',
  // Add a single obstacle
  addSingleObstacle = 'addSingleObstacle',
  // Delete a single obstacle from the middleware state by UUID
  deleteObstacle = 'deleteObstacle',
  // Clear all obstacles from the middleware state
  clearObstacles = 'clearObstacles',
  // Apply all manipulations
  applyManipulations = 'applyManipulations',
  // get aspect ratio for plotting scale
  getAspectRatio = 'getAspectRatio',
  // get wind incidence angle for cable temperature calculation
  getWindIncidence = 'getWindIncidence',
  // compute gps and lambert 93 coordinates using section data and starting gps point
  computeLocalization = 'computeLocalization',
  // compute gps coordinates using imported lambert data
  importLambert = 'importLambert',
  // convert coordinates between two CRS (EPSG codes)
  convertCoordinates = 'convertCoordinates',
  // lambert to gps and compare to gps coordinates using section data
  importLambertAndValidate = 'importLambertAndValidate',
  // gps positions to span azimuths and per-support position error
  validateGpsPositions = 'validateGpsPositions',
  // gps of a new support 0 and start azimuth from the next support
  computeStartFromNextSupport = 'computeStartFromNextSupport',
  // get equivalent span/ruling span value
  getEquivalentSpan = 'getEquivalentSpan',
  // compute pose table at different temperatures
  getPoseTable = 'getPoseTable',
  // Remove all span loads from the engine
  deleteAllLoads = 'deleteAllLoads',
  // Remove a single span load from the engine by span index
  deleteLoad = 'deleteLoad',
  // Apply span loads to the engine (via apply_span_loads)
  setLoads = 'setLoads',
  // Measure distance and angle between 2 or 3 points
  measureDistance = 'measureDistance',
  // Add distance/angle measurement points to the study's position engine
  addMeasureDistanceAnglePoints = 'addMeasureDistanceAnglePoints',
  // Clear all distance/angle measurement points from the study's position engine
  clearMeasureDistanceAnglePoints = 'clearMeasureDistanceAnglePoints',
  // Compute obstacle conformity zones and points
  getConformity = 'getConformity',
  // Slice a span ground profile at evenly spaced points
  sliceGround = 'sliceGround',
  // Compute forest-trenches conformity on sliced ground points
  getForestTrenches = 'getForestTrenches',
  // Set the number of cut strands per cable layer
  setCutStrands = 'setCutStrands',
  // Get the current number of cut strands per cable layer
  getCutStrands = 'getCutStrands',
  // Get the residual rated tensile strength of the cable
  getRrts = 'getRrts',
  // Get the cable utilization rate per span
  getUtilizationRate = 'getUtilizationRate',
  // Set the high-safety flag on the cable
  setHighSafety = 'setHighSafety',
  // Estimate the rope length giving a target vertical distance above an obstacle
  estimateRope = 'estimateRope',
  // Estimate the cable temperature giving a target distance to an obstacle
  estimateTemperature = 'estimateTemperature',
  // Estimate the load mass giving a target distance to an obstacle
  estimateLoad = 'estimateLoad',
  // Estimate the load mass giving a target altitude change of the cable (no obstacle)
  estimateLoadRelative = 'estimateLoadRelative',
  // Estimate the wind pressure giving a target distance to an obstacle
  estimateWind = 'estimateWind',
  // Estimate the wind pressure bringing the cable closest to an obstacle
  estimateMinimumDistanceWind = 'estimateMinimumDistanceWind',
  // Convert a gust speed into the engineering wind speed and the pressure on the cables (stateless, no study)
  convertWindSpeedToPressure = 'convertWindSpeedToPressure',
  // 3D distance between the manipulated cable point and the fixed point of a span manipulation (not persisted)
  calculateSpanManipDistance = 'calculateSpanManipDistance',
  // Reduced IST (A) per season of a cable accessory (stateless, no study)
  calculateReducedIst = 'calculateReducedIst'
}

/**
 * Error codes for data-related issues.
 *
 * @category Worker Types
 */
export enum DataError {
  // Cable not found in catalog
  NO_CABLE_FOUND = 'NO_CABLE_FOUND',
  // No initial condition configured or selected for this section
  NO_INITIAL_CONDITION = 'NO_INITIAL_CONDITION'
}

/**
 * Python exception class names raised by the mechaphlowers library.
 * Used to map Python-side errors to localized user-facing messages.
 *
 * @category Worker Types
 */
export enum PythonErrorCode {
  // Generic solver error
  SolverError = 'SolverError',
  // Insulator chain suspected to have reversed above horizontal position
  SuspectedChainReversal = 'SuspectedChainReversal',
  // Numerical solver failed to converge
  ConvergenceError = 'ConvergenceError',
  // Shape mismatch detected in arrays
  ShapeError = 'ShapeError',
  // Data-related warning
  DataWarning = 'DataWarning',
  // Balance engine warning
  BalanceEngineWarning = 'BalanceEngineWarning',
  // Non-linear (polynomial) cable: its deformation model is not implemented in mechaphlowers yet
  NonLinearCableNotAvailable = 'NonLinearCableNotAvailable',
  // RTS catalog data missing or contains NaN values
  RtsDataNotAvailable = 'RtsDataNotAvailable',
  // Specific Python warning raised by mechaphlowers DistanceEngine
  NoIntersectionPlaneWarning = 'NoIntersectionPlaneWarning',
  // Raised when measurement data are not available for computation
  MeasurementDataNotAvailable = 'MeasurementDataNotAvailable',
  // Raised when attempting to read uncertainty while it hasn't been computed
  UncertaintyNotAvailable = 'UncertaintyNotAvailable',
  // Raised when an invalid index is used in manipulation
  InvalidManipulationIndex = 'InvalidManipulationIndex',
  // Raised when invalid keys are used in manipulation
  InvalidManipulationKeys = 'InvalidManipulationKeys',
  // Raised when a value is out of the allowed range in manipulation
  InvalidManipulationRange = 'InvalidManipulationRange',
  // Raised when no intersection plane can be found for distance computation
  NoIntersectionPlaneForDistanceError = 'NoIntersectionPlaneForDistanceError',
  // Raised when a support index is out of range for the number of spans.
  SupportOutOfRangeError = 'SupportOutOfRangeError',
  // Raised when generated points (spans, supports, insulators, others) are None after computation.
  GeneratedPointsNoneError = 'GeneratedPointsNoneError',
  // Raised when the provided time is during the night but the computation requires daytime.
  NightTimeError = 'NightTimeError',
  // Raised when an obstacle uuid is not registered in the engine study
  ObstacleNotFoundError = 'ObstacleNotFoundError',
  // Raised when an estimation is requested on a span split by a virtual support
  EstimateOnSplitSupportError = 'EstimateOnSplitSupportError',
  // Raised when an estimation input is missing or invalid
  EstimationInputError = 'EstimationInputError',
  // Raised when the load position of an estimation is not strictly inside its span
  EstimationLoadPositionError = 'EstimationLoadPositionError',
  // Raised when the distance to the obstacle cannot be computed at the estimation search bounds
  EstimationNotConvergedError = 'EstimationNotConvergedError',
  // Warning raised when an estimation cannot reach its target within the search bounds (closest value returned)
  EstimationNotConvergedWarning = 'EstimationNotConvergedWarning',
  // Warning raised when the estimation target needs a value above the upper search bound
  EstimationTargetAboveBoundsWarning = 'EstimationTargetAboveBoundsWarning',
  // Warning raised when the estimation target needs a value below the lower search bound
  EstimationTargetBelowBoundsWarning = 'EstimationTargetBelowBoundsWarning',
  // Warning raised when an existing load on the estimation target span is ignored
  EstimationWarning = 'EstimationWarning',
  // Raised when a conformity input (ground slicing, forest trenches...) is missing or invalid
  ConformityInputError = 'ConformityInputError',
  // Hidden engine options were overloaded (set from the console)
  EngineConfigWarning = 'EngineConfigWarning',
  // Raised when a PEP measured point is not strictly inside the span
  PepPointOutOfSpanError = 'PepPointOutOfSpanError',
  // Raised when a PEP measured point is in the forbidden zone near a support
  PepPointNearSupportError = 'PepPointNearSupportError',
  // Raised when a calculated PEP parameter is outside the accepted range (RG.PEP.PAR-RES.1)
  PepParameterOutOfRangeError = 'PepParameterOutOfRangeError'
}

/**
 * Error codes for task execution failures.
 *
 * @category Worker Types
 */
export enum TaskError {
  // Failed to load Pyodide runtime
  PYODIDE_LOAD_ERROR = 'PYODIDE_LOAD_ERROR',
  // Error during calculation execution
  CALCULATION_ERROR = 'CALCULATION_ERROR',
  // Numerical solver did not converge
  SOLVER_DID_NOT_CONVERGE = 'SOLVER_DID_NOT_CONVERGE',
  // Unspecified error occurred
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

/**
 * Coordinate data from the position engine's get_coordinates output.
 *
 * @category Worker Types
 */
export interface SectionCoords {
  // 3D coordinates of span catenary curves
  spans: number[][][];
  // 3D coordinates of support structures
  supports: number[][][];
  // 3D coordinates of insulator chains
  insulators: number[][][];
  // Obstacle coordinate arrays keyed by UUID from position engine (null if none registered)
  obstacles: Record<string, number[][]> | null;
  // Distance data from position engine keyed by obstacle UUID (null if none computed)
  distances: Record<string, unknown> | null;
  // Coordinates of virtual supports
  virtual_supports: number[][][] | null;
  // Coordinates of the insulators of the virtual support
  virtual_insulators: number[][][] | null;
  // Span index (before insertion) of each virtual support, in the order of `virtual_supports`
  virtual_supports_span_indices?: number[] | null;
  // Coordinates of applied loads by span index before manipulation (virtual supports do not shift it)
  loads: Record<string, number[]>;
}

/**
 * Computed output parameters from the balance engine.
 *
 * @category Worker Types
 */
export interface SectionOutputParameters {
  // Line angle at each support (grad)
  line_angle: number[];
  // VTL under chain for each support
  vtl_under_chain: number[][];
  // VTL under console for each support
  vtl_under_console: number[][];
  // Resultant force under chain
  r_under_chain: number[];
  // Resultant force under console
  r_under_console: number[];
  // Ground altitude at each support
  ground_altitude: number[];
  // Cable displacement values
  displacement: number[][];
  // Load angle at each support
  load_angle: number[];
  // Span lengths
  span_length: number[];
  // Coordinates of applied loads by span index before manipulation (virtual supports do not shift it)
  loads_coords: Record<string, number[]>;
  // Utilization rate per span (descending order)
  utilization_rate: number[];
  // Elevation values at each support
  elevation: number[];
  // Cable sag parameter (unitless) at each span
  parameter: number[];
  // Slope angle of the left support of the span
  slope_left: number[];
  // Slope angle of the right support of the span
  slope_right: number[];
  // Superior (upper) tension at each support (daN)
  tension_sup: number[];
  // Inferior (lower) tension at each support (daN)
  tension_inf: number[];
  // L0 parameter values for each span
  L0: number[];
  // Horizontal distance at each span (m)
  horizontal_distance: number[];
  // Arc length of cable in each span (m)
  arc_length: number[];
  // Horizontal component of cable tension at each span (daN)
  T_h: number[];
  // Sag S1
  sag: number[];
  // Sag S2
  sag_s2: number[];
}

/**
 * Output structure from section geometry calculations (get_coordinates).
 *
 * @remarks
 * Contains nested coords (geometry) and output_parameters (computed values).
 * The optional `obstacles` field holds structured annotation data merged by
 * TypeScript from refreshProjection — it is NOT part of the Python output.
 *
 * @category Worker Types
 */
export interface GetSectionOutput {
  // Coordinate arrays for rendering section geometry
  coords: SectionCoords;
  // Computed parameters from the balance/span engine
  output_parameters: SectionOutputParameters;
  // Structured obstacle annotations (merged from refreshProjection, not from Python directly)
  obstacles?: {
    uuid: string;
    points: [number, number, number][];
  }[];
}

/**
 * Output structure containing both current and base state calculation results.
 *
 * @remarks
 * Used by tasks that compare a modified state against a reference (base) state.
 * The base output is null when no base state comparison is requested.
 *
 * @category Worker Types
 */
export interface GetSectionWithBaseOutput {
  current: GetSectionOutput;
  base: GetSectionOutput | null;
}

/**
 * Log level values for Python logging.
 *
 * @category Worker Types
 */
export enum LogLevel {
  // Detailed debug information
  DEBUG = 10,
  // General information messages
  INFO = 20,
  // Warning messages
  WARNING = 30,
  // Error messages
  ERROR = 40,
  // Critical error messages
  CRITICAL = 50
}

/**
 * Input type mapping for each task.
 *
 * @remarks
 * Defines the expected input structure for each calculation task.
 *
 * @category Worker Types
 */
export interface TaskInputs {
  // Inputs for initLit task: initialize the section study in the engine
  [Task.initLit]: { section: Section; cable: CatalogCable; obstacles?: Obstacle[] };
  // Inputs for changeState task
  [Task.changeState]: {
    climate: ClimateCharge;
    reload?: boolean;
  };
  // Inputs for refreshProjection task
  [Task.refreshProjection]: {
    startSupport: number;
    endSupport: number;
    view: View;
  };
  // Inputs for getSupportCoordinates task
  [Task.getSupportCoordinates]: {
    coordinates: (number | undefined)[][];
    attachmentSetNumbers: number[];
  };
  // Inputs for calculatePapoto task
  [Task.calculatePapoto]: {
    spanLength: number;
    measuredElevationDifference: number;
    HL: number;
    H1: number;
    H2: number;
    H3: number;
    HR: number;
    VL: number;
    V1: number;
    V2: number;
    V3: number;
    VR: number;
  };
  // Inputs for calculateTangentAiming task (angles in grad, lengths in meters)
  // The calculation type names the result.
  // `parametre`: the cable tangent angle is entered and the parameter is computed.
  // `tangente`: the parameter replaces the cable tangent angle and the expected tangent angle is computed
  // (returned as `tangentAngle`).
  [Task.calculateTangentAiming]: {
    calculationType: 'parametre' | 'tangente';
    angleToCableTangent?: number;
    parameter?: number;
    angleToLeftSupport: number;
    angleToRightSupport: number;
    spanLength: number;
    inputHeight: number;
    distance: number;
  };
  // Inputs for calculatePep task
  [Task.calculatePep]: {
    spanLength: number;
    elevationDifference: number;
    x1: number;
    z1: number;
    x2: number;
    z2: number;
    x3: number;
    z3: number;
  };
  // Inputs for calculateGuying task
  [Task.calculateGuying]: {
    altitude: number;
    horizontalDistance: number;
    hasPulley: boolean;
    selectedSpanIndex: number;
    selectedSupport: 'LEFT' | 'RIGHT' | null;
  };
  // Inputs for calculateCableAdjustment task
  [Task.calculateCableAdjustment]: CableAdjustmentInputs;
  // Inputs for setLogLevel task
  [Task.setLogLevel]: {
    activateDebugLogs: boolean;
  };
  // Inputs for temperatureCalculation task
  [Task.temperatureCalculation]: {
    cableName: string;
    ambientTemperature: number;
    longitude: number;
    latitude: number;
    altitude: number;
    azimuth: number;
    transit: number;
    date: Date | null;
    time: Date | null;
    windSpeed: number;
    windSpeedUnit: 'kmh' | 'ms';
    windIncidence: number;
    skyCover: SkyCover;
  };
  // Inputs for computeDiffuseAndBeamRadiation task
  [Task.diffuseAndBeamRadiationsCalculation]: {
    date: Date | null;
    time: Date | null;
    longitude: number;
    latitude: number;
    skyCover: SkyCover;
  };
  // Inputs for estimateSkyCover task
  [Task.estimateSkyCover]: {
    date: Date | null;
    time: Date | null;
    longitude: number;
    latitude: number;
    measuredSolarRadiation: number;
  };
  // Inputs for calculateParameter15CWithoutWind task
  [Task.calculateParameter15CWithoutWind]: {
    parameterPapoto: number | null;
    parameterUncertaintyPapoto: number | null;
    cableTemperatureCalibration: number | null;
    cableTemperatureCalibrationUncertainty: number | null;
    span_index: number | null;
  };
  // Inputs for setResolution task
  [Task.setResolution]: {
    resolution: number;
  };
  // Inputs for getConfig task: no inputs
  [Task.getConfig]: undefined;
  // Inputs for getEngineConfig task: no inputs
  [Task.getEngineConfig]: undefined;
  // Inputs for setEngineConfig task: mechaphlowers option path (e.g. 'solver.acceleration.banded_jacobian.active') -> value
  [Task.setEngineConfig]: Record<string, unknown>;
  // Inputs for addBulkObstacles task: all current obstacles to register at once
  [Task.addBulkObstacles]: {
    obstacles: Obstacle[];
    startSupport: number;
    endSupport: number;
    view: View;
  };
  // Inputs for addSingleObstacle task: one obstacle from the form
  [Task.addSingleObstacle]: {
    obstacle: Obstacle;
    startSupport: number;
    endSupport: number;
    view: View;
  };
  // Inputs for deleteObstacle task
  [Task.deleteObstacle]: {
    uuid: string;
    startSupport: number;
    endSupport: number;
    view: View;
  };
  // Inputs for clearObstacles task: no inputs
  [Task.clearObstacles]: undefined;
  [Task.applyManipulations]: {
    cableModifParams: LengthCableInputs[];
    supportManipParams: SupportManipInputs[];
    spanManipParams: SpanManipInputs[];
  };
  [Task.getWindIncidence]: {
    azimuth: number;
    windDirection: string;
  };
  [Task.getAspectRatio]: {
    x: number;
    y: number;
    z: number;
    startSupport: number;
    endSupport: number;
    view: View;
  };
  [Task.computeLocalization]: {
    startLatitude: number;
    startLongitude: number;
    startAzimuth: number;
    spanLength: number[];
    lineAngle: number[];
  };
  [Task.convertCoordinates]: {
    sourceCrs: string;
    targetCrs: string;
    x: number[];
    y: number[];
  };
  [Task.importLambert]: {
    lambert_x: number[];
    lambert_y: number[];
  };
  [Task.importLambertAndValidate]: {
    lambert_x: number[];
    lambert_y: number[];
    spanLength: number[];
    lineAngle: number[];
  };
  [Task.validateGpsPositions]: {
    latitude: number[];
    longitude: number[];
    spanLength: (number | null)[];
    lineAngle: (number | null)[];
  };
  [Task.computeStartFromNextSupport]: {
    latitude: number;
    longitude: number;
    nextSpanAzimuth: number;
    spanLength: number;
    lineAngle: [number, number];
  };
  // Inputs for getEquivalentSpan task: no inputs
  [Task.getEquivalentSpan]: undefined;
  [Task.getPoseTable]: {
    stepTemperature: number;
    baseTemperature: number;
    numberValues: number;
  };
  // Inputs for deleteAllLoads task: no inputs
  [Task.deleteAllLoads]: undefined;
  // Inputs for deleteLoad task
  [Task.deleteLoad]: {
    supportIndex: number;
  };
  // Inputs for setLoads task: apply span loads via apply_span_loads
  [Task.setLoads]: {
    spanLoads: SpanLoad[];
  };
  // Inputs for measureDistance task: compute distance/angle between 2 or 3 points
  [Task.measureDistance]: {
    points: [MeasurePointGroup];
    supportIndex: number;
    startSupport: number;
    endSupport: number;
    view: View;
  };
  // Inputs for addMeasureDistanceAnglePoints task: register measurement points in the position engine
  [Task.addMeasureDistanceAnglePoints]: {
    points: [MeasurePointGroup];
    supportIndex: number;
    startSupport: number;
    endSupport: number;
    view: View;
  };
  // Inputs for clearMeasureDistanceAnglePoints task: no inputs
  [Task.clearMeasureDistanceAnglePoints]: undefined;
  // Inputs for getConformity task
  [Task.getConformity]: ConformityTaskInput;
  // Inputs for sliceGround task
  [Task.sliceGround]: SliceGroundInput;
  // Inputs for getForestTrenches task
  [Task.getForestTrenches]: ForestTrenchesTaskInput;
  // Inputs for convertWindSpeedToPressure task
  [Task.convertWindSpeedToPressure]: ConvertWindSpeedToPressureInput;
  // Inputs for setCutStrands task: number of cut strands per layer
  [Task.setCutStrands]: {
    cutStrands: number[];
  };
  // Inputs for getCutStrands task: no inputs
  [Task.getCutStrands]: undefined;
  // Inputs for getRrts task: no inputs
  [Task.getRrts]: undefined;
  // Inputs for getUtilizationRate task: no inputs
  [Task.getUtilizationRate]: undefined;
  // Inputs for setHighSafety task: high-safety flag value
  [Task.setHighSafety]: {
    highSafety: boolean;
  };
  // Inputs for estimateRope task
  [Task.estimateRope]: EstimateRopeInputs;
  // Inputs for estimateTemperature task
  [Task.estimateTemperature]: EstimateTemperatureInputs;
  // Inputs for estimateLoad task
  [Task.estimateLoad]: EstimateLoadInputs;
  // Inputs for estimateLoadRelative task
  [Task.estimateLoadRelative]: EstimateLoadRelativeInputs;
  // Inputs for estimateWind task
  [Task.estimateWind]: EstimateWindInputs;
  // Inputs for estimateMinimumDistanceWind task
  [Task.estimateMinimumDistanceWind]: EstimateMinimumDistanceWindInputs;
  // Inputs for calculateSpanManipDistance task
  [Task.calculateSpanManipDistance]: SpanManipDistanceInputs;
  // Inputs for calculateReducedIst task
  [Task.calculateReducedIst]: CalculateReducedIstInput;
}

/**
 * Inputs shared by every estimation task.
 *
 * @category Worker Types
 */
export interface EstimationBaseInputs {
  // Index of the span (before manipulation) where the obstacle is located
  spanIndex: number;
  // Obstacle coordinates [x, y, z] in meters (section frame); ignored when obstacleUuid is set
  obstaclePoint?: [number, number, number] | null;
  // Uuid of an obstacle registered in the engine: its point pointIndex is the obstacle point
  obstacleUuid?: string | null;
  // Index of the obstacle point, required with obstacleUuid
  pointIndex?: number | null;
  // Search interval [lower, upper] of the estimated variable; engine defaults when omitted
  bounds?: [number, number] | null;
  // Fixed ice thickness in cm
  iceThickness?: number | null;
}

/**
 * Inputs for the estimateTemperature task (estimated value in °C).
 *
 * @category Worker Types
 */
export interface EstimateTemperatureInputs extends EstimationBaseInputs {
  // Target distance between cable and obstacle in meters
  targetDistance: number;
  // Fixed wind pressure in Pa
  windPressure?: number | null;
}

/**
 * Inputs for the estimateWind task (estimated value in Pa).
 *
 * @category Worker Types
 */
export interface EstimateWindInputs extends EstimationBaseInputs {
  // Target distance between cable and obstacle in meters
  targetDistance: number;
  // Fixed cable temperature in °C
  temperature?: number | null;
}

/**
 * Inputs for the estimateMinimumDistanceWind task: no target distance, the distance to the obstacle is minimized
 * over the wind pressure `bounds` (Pa).
 *
 * @category Worker Types
 */
export interface EstimateMinimumDistanceWindInputs extends EstimationBaseInputs {
  // Fixed cable temperature in °C
  temperature: number;
}

/**
 * Inputs for the estimateLoad task (estimated value in kg).
 *
 * @category Worker Types
 */
export interface EstimateLoadInputs extends EstimationBaseInputs {
  // Target distance between cable and obstacle in meters
  targetDistance: number;
  // Load position from the left support of the span in meters
  loadPositionDistance: number;
  // Fixed cable temperature in °C
  temperature?: number | null;
  // Fixed wind pressure in Pa
  windPressure?: number | null;
}

/**
 * Inputs for the estimateLoadRelative task (estimated value in kg, `bounds` in daN): no obstacle, the target is the
 * altitude change of the cable at the load position.
 *
 * @category Worker Types
 */
export interface EstimateLoadRelativeInputs extends Omit<
  EstimationBaseInputs,
  'obstaclePoint' | 'obstacleUuid' | 'pointIndex'
> {
  // Search interval [lower, upper] of the load in daN (the effort unit): the engine converts it to kg
  bounds?: [number, number] | null;
  // Signed altitude change of the cable at the load position in meters (usually negative: a load lowers the cable)
  targetDistance: number;
  // Load position from the left support of the span in meters
  loadPositionDistance: number;
  // Fixed cable temperature in °C
  temperature?: number | null;
  // Fixed wind pressure in Pa
  windPressure?: number | null;
}

/**
 * Inputs for the estimateRope task (estimated value in m).
 *
 * @category Worker Types
 */
export interface EstimateRopeInputs extends EstimationBaseInputs {
  // Index of the support (before manipulation) where the rope is set
  supportIndex: number;
  // Target vertical distance (cable altitude minus obstacle altitude) in meters
  targetVerticalDistance: number;
  // Rope linear mass in kg/m; study or default value when omitted
  ropeLineicMass?: number | null;
  // Fixed cable temperature in °C
  temperature?: number | null;
  // Fixed wind pressure in Pa
  windPressure?: number | null;
}

/**
 * Output of every estimation task.
 *
 * @category Worker Types
 */
export interface EstimationResult {
  // Estimated value (°C, Pa, kg or m depending on the task)
  value: number;
  // Final residual of the objective function
  residual: number;
  // Number of solver iterations
  iterations: number;
  // Whether the solver converged within tolerance
  converged: boolean;
  // Additional named values computed by the estimation (e.g. `x_shift` in m for estimateLoadRelative)
  extra: Record<string, number>;
}

/**
 * Output of the estimateMinimumDistanceWind task.
 *
 * @category Worker Types
 */
export interface MinimumDistanceWindEstimationResult {
  // Wind pressure (Pa) bringing the cable closest to the obstacle
  value: number;
  // Minimum oblique (3D) distance between cable and obstacle in meters
  distance: number;
  // Number of distance evaluations
  iterations: number;
}

/**
 * Output of the estimateLoadRelative task: `value` is the load mass in kg (negative for a traction, positive for a
 * weight), `extra.x_shift` the shift of the cable abscissa at the load point in meters (initial minus final).
 *
 * @category Worker Types
 */
export interface LoadRelativeEstimationResult extends EstimationResult {
  // Same load as `value` in daN: negative for a traction, positive for a weight
  effort: number;
}

/**
 * Obstacle-specific output from Python obstacle registration tasks.
 *
 * @remarks
 * Returned by `refreshProjection` task.
 * Contains only the rendered 3D positions of the registered obstacles — not the full
 * section geometry. Use `initLit` + `refreshProjection` when full `GetSectionOutput` is needed.
 *
 * @category Worker Types
 */

export interface LengthCableInputs {
  spanIndex: number;
  modificationType: 'lengthening' | 'shortening';
  modifiedLengthCable: number;
  distanceSupportRef: number;
  supportRef: 'LEFT' | 'RIGHT';
}

export interface SupportManipInputs {
  supportIndex: number;
  manip1: CableSupportManipItem;
  manip2: CableSupportManipItem | null;
}

export interface SpanManipInputs extends Omit<
  CableSpanManipulation,
  'uuid' | 'spanUuid' | 'chargeUuid' | 'chainName' | 'chainLength' | 'chainWeight' | 'chainSurface' | 'counterWeight'
> {
  spanIndex: number;
}

/**
 * Inputs for the calculateSpanManipDistance task: the manipulated cable point (located from the reference support)
 * and the fixed point of the manipulation. All distances and the altitude are in meters.
 *
 * @category Worker Types
 */
export interface SpanManipDistanceInputs extends Pick<
  SpanManipInputs,
  'spanIndex' | 'referenceSupport' | 'distanceToRefSupport' | 'longitudinalDistance' | 'lateralDistance' | 'altitude'
> {
  longitudinalDistance: number;
}

/**
 * Output of the calculateSpanManipDistance task.
 *
 * @category Worker Types
 */
export interface SpanManipDistanceOutput {
  /** 3D euclidean distance between the manipulated cable point and the fixed point (m). */
  distance: number;
}

export interface ObstacleOutput {
  // Rendered 3D coordinates for each registered obstacle
  obstacles: {
    uuid: string;
    points: [number, number, number][];
  }[];
}

export interface DistancePoint {
  pointIndex: number;
  linePoint: [number, number, number];
  virtualPointHorizontal: [number, number, number];
  virtualPointVertical: [number, number, number];
  distanceDiagonal: number;
  distanceHorizontal: number;
  // Non-negative, as obstacles have always exposed it.
  distanceVertical: number;
  // Same distance, signed: negative when the cable passes below the point. Read by floors only.
  signedDistanceVertical: number;
}

export interface Distance {
  obstacleUuid?: string;
  points: DistancePoint[];
}

export interface Localization {
  latitude: number[];
  longitude: number[];
  lambert_x: number[];
  lambert_y: number[];
  azimuth: number[];
}

/**
 * A group of 2 or 3 points used for distance/angle measurement, expressed relative to a support.
 *
 * @remarks
 * The Python side (`get_points_from_context`) expects a `points` array containing exactly
 * one `MeasurePointGroup`, whose `positions` holds the 2 or 3 measured points themselves.
 *
 * @category Worker Types
 */
export interface MeasurePointGroup {
  uuid: string;
  supportUuid: string;
  supportIndex: number;
  name: string;
  type: 'distance_measurement_points';
  altitudeType: 'absolute' | 'relative' | 'relative_cable';
  lateralDistanceType: 'SPAN_AXIS' | 'LINE_AXIS';
  referenceSupport: 'LEFT' | 'RIGHT';
  positions: { x: number; y: number; z: number }[];
}

/**
 * Result of a distance/angle measurement between 2 or 3 points.
 *
 * @category Worker Types
 */
export interface MeasureDistanceAngleResult {
  distance_1_2: number;
  distance_2_3: number | null;
  angle_1_2_3: number | null;
}

export interface ConformityPointInput {
  temperature: number | null;
  // Numeric pressure (Pa), or 'WindZoneInput' to use `ConformityFormInput.windPressure`.
  pressure: number | 'WindZoneInput';
  // Catalog flag, required by the engine but not used in its computation: the red zone acts through
  // `ConformityFormInput.windPressure`, which the application resolves before calling the engine.
  red_zone: boolean;
}

export interface ConformityRuleClimaticConditionInput {
  ruleType: string;
  ruleName: string;
  lateralPoint: ConformityPointInput;
  overhangPoint: ConformityPointInput;
}

export interface ConformityRuleDistanceInput {
  ruleType: string;
  lateral: Record<string, number> | null;
  overhang: Record<string, number> | null;
}

export interface ConformityFormInput {
  windZone: string | null;
  // Pressure (Pa) of the wind zone, already resolved by the application: the red zone value when
  // `redZonePresence` is on, the normal value otherwise. The engine rejects a null value.
  windPressure: number | null;
  windMinus: boolean;
  // Validated by the engine, but only informative: the red zone is already applied in `windPressure`.
  redZonePresence: boolean;
  repartitionTemperature: number | null;
  lateralDistanceTemperature: number | null;
  selectedConformityRules: string[];
  conformity: string[] | null;
  conformityPlot: 'vegetation' | 'cable_track' | 'overhang' | 'forest_trenches';
  intermediatePoints: number[];
  // Width (m) of the overhang conformity zone (2 times the arm length); the engine default applies when omitted.
  zoneWidth?: number;
}

export interface ConformityTaskInput {
  obstacle: Obstacle;
  // 0-based index of the obstacle point the conformity is computed for.
  pointIndex: number;
  electricTension: string;
  form: ConformityFormInput;
  rulesClimaticConditions: ConformityRuleClimaticConditionInput[];
  rulesDistances: ConformityRuleDistanceInput[];
}

export interface SliceGroundInput {
  spanIndex: number;
  nPoints: number;
  referenceSupport: 'LEFT' | 'RIGHT';
  floorPoints: ({
    distance: number | null;
    altitude: number | null;
  } | null)[];
}

export interface SliceGroundOutput {
  distances: number[];
  altitudes: number[];
  length: number;
}

export interface ForestTrenchesSpanInput {
  spanIndex: number;
  distances: number[];
  altitudes: number[];
}

export interface ForestTrenchesTaskInput {
  electricTension: string;
  form: ConformityFormInput;
  rulesClimaticConditions: ConformityRuleClimaticConditionInput[];
  rulesDistances: ConformityRuleDistanceInput[];
  overhangRules: string[];
  lateralRules: string[];
  spans: ForestTrenchesSpanInput[];
}

/** Terrain roughness category (0, II, IIIa, IIIb, IV) of the wind conversion. */
export type WindTerrainRoughness = '0' | 'II' | 'IIIa' | 'IIIb' | 'IV';

/** Construction voltage class (kV) of the wind conversion. */
export type WindConstructionVoltage = '225-400' | '63-90';

/** Force coefficient of the wind conversion: storm winds (`strong`) or working-conditions winds (`weak`). */
export type WindForceCoefficient = 'strong' | 'weak';

export interface ConvertWindSpeedToPressureInput {
  /** "Météo France" gust measured in open country (km/h). */
  gustSpeed: number;
  /** Wind incidence on the cable (°, 90 = perpendicular). */
  windIncidence: number;
  terrainRoughness: WindTerrainRoughness;
  /** Total height of the highest support of the studied area (m). */
  supportHeight: number;
  constructionVoltage: WindConstructionVoltage;
  forceCoefficient: WindForceCoefficient;
}

/** Raw values: rounding is left to the display. */
export interface ConvertWindSpeedToPressureOutput {
  /** "Engineering" wind speed averaged over 10 minutes in open country (m/s). */
  engineeringSpeed: number;
  /** Wind pressure on the cables (Pa). */
  cablePressure: number;
}

/**
 * Inputs of the calculateReducedIst task (flat contract of the Python function): the conditions observed during the
 * visit, then the outdoor temperature and the solar irradiance of each season. A single wind speed applies to the
 * three seasons.
 */
export interface CalculateReducedIstInput {
  cable: CatalogCable;
  /** Intensity (current) during the visit, in a single cable (A). */
  measuredIntensity: number;
  /** Measured temperature difference (°C). */
  measuredTemperatureDifference: number;
  /** Maximum conductor temperature, i.e. thermal limit of the equipment (°C). */
  maxConductorTemperature: number;
  /** Wind speed perpendicular to the cable (m/s), common to the three seasons. */
  windSpeed: number;
  /** Outdoor temperature per season (°C). */
  ambientTemperatureWinter: number;
  ambientTemperatureIntermediate: number;
  ambientTemperatureSummer: number;
  /** Solar irradiance per season (W/m²). */
  solarIrradianceWinter: number;
  solarIrradianceIntermediate: number;
  solarIrradianceSummer: number;
}

/** Raw reduced IST per season (A), as returned by the Python function: rounding is left to the display. */
export interface CalculateReducedIstOutput {
  istReductionWinter: number;
  istReductionIntermediate: number;
  istReductionSummer: number;
}

// A point in the 2D conformity cross-section: x = lateral distance (m), y = altitude (m).
export interface ConformityPointOutput {
  x: number;
  y: number;
}

export interface ForestTrenchesPointOutput {
  distanceToLeftSupport: number;
  groundElevation: number;
  lateral: Record<
    string,
    {
      axisDistance: number;
      elevation: number;
      limitAxisDistance: number;
    }
  >;
  lateralInverse: Record<
    string,
    {
      axisDistance: number;
      elevation: number;
      limitAxisDistance: number;
    }
  >;
  overhang: Record<
    string,
    {
      elevation: number;
      heightAboveGround: number;
      complianceLimitHeightAboveGround: number;
    }
  >;
}

export interface ForestTrenchesPlotOutput {
  lateral: Record<
    string,
    {
      cable: ConformityPointOutput[];
      limit: ConformityPointOutput[];
    }
  >;
  lateralInverse: Record<
    string,
    {
      cable: ConformityPointOutput[];
      limit: ConformityPointOutput[];
    }
  >;
  overhang: Record<string, { cable: ConformityPointOutput[] }>;
}

export interface ForestTrenchesSpanOutput {
  spanIndex: number;
  length: number;
  // Sag at the overhang scenario state; null without any overhang rule selected.
  medianF1: number | null;
  axis: ConformityPointOutput[];
  plot: ForestTrenchesPlotOutput;
  points: ForestTrenchesPointOutput[];
}

export interface ForestTrenchesTaskOutput {
  spans: ForestTrenchesSpanOutput[];
}

// A cable candidate point, carrying the disk radius (m) used by `cable_track`.
export interface ConformityCablePointOutput extends ConformityPointOutput {
  radius: number;
}

// Name of a zone corner.
export type ConformityCornerName = 'UpperLeft' | 'UpperRight' | 'LowerRight' | 'LowerLeft';

// One zone corner, delivered as a single-key object e.g. `{ LowerLeft: { x, y } }`.
export type ConformityZoneCorner = Partial<Record<ConformityCornerName, ConformityPointOutput>>;

// Geometry of a rule's conformity zone.
export interface ConformityZonePlot {
  // Ordered polygon corners (fill outline).
  zonePoints: ConformityZoneCorner[];
  // Bright-border polyline, already trimmed by the task to the edges to highlight.
  zoneBorder: ConformityPointOutput[];
}

// One conformity rule: its zone geometry and candidate cable points.
export interface ConformityRulePlot {
  zonePlot: ConformityZonePlot;
  points: ConformityCablePointOutput[];
}

// The obstacle and its own point(s), always drawn regardless of conformity type.
export interface ConformityObstacleOutput {
  name: string;
  points: ConformityPointOutput[];
}

// Detailed numerical results for a single conformity rule (overhang and lateral sides).
export interface ConformityRuleResult {
  overhangCableAltitude: number;
  lateralCableAltitude: number;
  overhangCableLineAxisDistance: number;
  lateralCableLineAxisDistance: number;
  overhangDistanceToComply: number;
  lateralDistanceToComply: number;
  overhangComplianceAltitude: number;
  lateralComplianceLineAxisDistance: number;
  conformityCompliance: boolean;
  overhangTemperature?: number;
  lateralTemperature?: number;
  overhangWindPressure?: number;
  lateralWindPressure?: number;
  overhangMinimalDistance?: number;
  lateralMinimalDistance?: number;
}

// Full response the conformity calculation returns for the graph.
export interface ConformityTaskOutput {
  obstacle: ConformityObstacleOutput;
  // Rules keyed by `rule_type` (e.g. `'AT'`, `'CCG-LA'`). Key order is the stacking priority.
  conformity: Record<string, ConformityRulePlot>;
  // Detailed numerical results per rule, keyed by `rule_type`.
  results: Record<string, ConformityRuleResult>;
}

/**
 * Output type mapping for each task.
 *
 * @remarks
 * Defines the expected output structure for each calculation task.
 *
 * @category Worker Types
 */
export interface TaskOutputs {
  // Output from initLit task: initialization acknowledgement
  [Task.initLit]: { success: boolean };
  // Output from changeState task: acknowledgement that state was changed in the engine
  [Task.changeState]: { success: boolean };
  // Output from refreshProjection task: reprojected geometry with optional base state
  [Task.refreshProjection]: {
    sectionOutput: GetSectionWithBaseOutput;
    obstacles: ObstacleOutput['obstacles'];
    distances: Distance[];
    // Registered distance/angle measurement point groups, rendered like obstacles.
    distanceMeasuringPoints: ObstacleOutput['obstacles'];
  };

  // Output from getSupportCoordinates task: 2D display coordinates for supports
  [Task.getSupportCoordinates]: {
    shape_points: number[][];
    text_display_points: number[][];
    text_to_display: number[];
  };
  // Output from calculatePapoto task
  [Task.calculatePapoto]: PapotoResult;
  // Output from calculateTangentAiming task (`tangentAngle` only in `tangente` calculation type)
  [Task.calculateTangentAiming]: TangentAimingSupportResult;
  // Output from calculatePep task
  [Task.calculatePep]: PepResult;
  // Output from calculateGuying task
  [Task.calculateGuying]: {
    tensionInGuy: number;
    guyAngle: number;
    chargeVUnderConsole: number;
    chargeHUnderConsole: number;
    chargeLIfPulley: number;
  };
  // Output from calculateCableAdjustment task
  [Task.calculateCableAdjustment]: CableAdjustmentResult;
  // Output from setLogLevel task
  [Task.setLogLevel]: { success: boolean };
  // Output from temperatureCalculation task
  [Task.temperatureCalculation]: {
    cableSolarFlux: number;
    cableTemperature: number;
    cableTemperatureUncertainty: number;
  };
  [Task.diffuseAndBeamRadiationsCalculation]: {
    diffuseRadiation: number;
    beamRadiation: number;
    diffusePlusBeamRadiation: number;
  };
  [Task.estimateSkyCover]: {
    skyCover: SkyCover;
  };
  // Output from calculateParameter15CWithoutWind task
  [Task.calculateParameter15CWithoutWind]: {
    parameter15CMinusUncertainty: number;
    parameter15C: number;
    parameter15CPlusUncertainty: number;
  };
  // Output from setResolution task
  [Task.setResolution]: {
    success: boolean;
    resolution: number;
  };
  // Output from getConfig task
  [Task.getConfig]: {
    resolution: number;
  };
  // Output from getEngineConfig task: live value of every overloadable option
  [Task.getEngineConfig]: Record<string, unknown>;
  // Output from setEngineConfig task: the validated options that were overloaded
  [Task.setEngineConfig]: Record<string, unknown>;
  // Output from addBulkObstacles task: registration acknowledgement
  [Task.addBulkObstacles]: { success: boolean };
  // Output from addSingleObstacle task: registration acknowledgement
  [Task.addSingleObstacle]: { success: boolean };
  // Output from deleteObstacle task: registration acknowledgement
  [Task.deleteObstacle]: { success: boolean };
  // Output from clearObstacles task: registration acknowledgement
  [Task.clearObstacles]: { success: boolean };
  [Task.applyManipulations]: { success: boolean };
  [Task.getAspectRatio]: {
    x: number;
    y: number;
    z: number;
  };
  [Task.getWindIncidence]: {
    windIncidence: number;
  };
  [Task.computeLocalization]: Localization;
  [Task.convertCoordinates]: { x: number[]; y: number[] };
  [Task.importLambert]: Localization;
  [Task.importLambertAndValidate]: {
    localization: Localization;
    /** Azimuth (deg) before the deflection at the first support: `azimuth[0] - spanAngle[0]`. */
    startAzimuth: number;
    /** Per-support distance (m) between the imported position and the rebuilt one; `NaN` when a span length is missing. */
    positionErrorMeter: number[];
  };
  [Task.validateGpsPositions]: {
    /** Grid azimuth (deg) of each span, size N-1. */
    azimuth: number[];
    startAzimuth: number | null;
    /** Per-support distance (m) between the GPS position and the rebuilt one, size N. */
    positionErrorMeter: number[];
  };
  [Task.computeStartFromNextSupport]: {
    latitude: number;
    longitude: number;
    startAzimuth: number;
  };
  [Task.getEquivalentSpan]: { equivalentSpan: number };
  [Task.getPoseTable]: PoseResults;
  // Output from deleteAllLoads task
  [Task.deleteAllLoads]: { success: boolean };
  // Output from deleteLoad task
  [Task.deleteLoad]: { success: boolean };
  // Output from setLoads task
  [Task.setLoads]: { success: boolean };
  // Output from measureDistance task
  [Task.measureDistance]: MeasureDistanceAngleResult;
  // Output from addMeasureDistanceAnglePoints task
  [Task.addMeasureDistanceAnglePoints]: { success: boolean };
  // Output from clearMeasureDistanceAnglePoints task
  [Task.clearMeasureDistanceAnglePoints]: { success: boolean };
  // Output from getConformity task
  [Task.getConformity]: ConformityTaskOutput;
  // Output from sliceGround task
  [Task.sliceGround]: SliceGroundOutput;
  // Output from getForestTrenches task
  [Task.getForestTrenches]: ForestTrenchesTaskOutput;
  // Output from convertWindSpeedToPressure task
  [Task.convertWindSpeedToPressure]: ConvertWindSpeedToPressureOutput;
  // Output from setCutStrands task
  [Task.setCutStrands]: { success: boolean };
  // Output from getCutStrands task
  [Task.getCutStrands]: { cutStrands: number[] };
  // Output from getRrts task: residual rated tensile strength (daN)
  [Task.getRrts]: { rrts: number };
  // Output from getUtilizationRate task: rate per support (%), NaN for the last one which starts no span
  [Task.getUtilizationRate]: { utilizationRate: number[] };
  // Output from setHighSafety task
  [Task.setHighSafety]: { success: boolean };
  // Output from estimateRope task: rope length in m
  [Task.estimateRope]: EstimationResult;
  // Output from estimateTemperature task: cable temperature in °C
  [Task.estimateTemperature]: EstimationResult;
  // Output from estimateLoad task: load mass in kg
  [Task.estimateLoad]: EstimationResult;
  // Output from estimateLoadRelative task: load mass in kg and daN, `extra.x_shift` is the cable abscissa shift in m
  [Task.estimateLoadRelative]: LoadRelativeEstimationResult;
  // Output from estimateWind task: wind pressure in Pa
  [Task.estimateWind]: EstimationResult;
  // Output from estimateMinimumDistanceWind task: wind pressure in Pa with the minimum distance in m
  [Task.estimateMinimumDistanceWind]: MinimumDistanceWindEstimationResult;
  // Output from calculateSpanManipDistance task: 3D distance in m
  [Task.calculateSpanManipDistance]: SpanManipDistanceOutput;
  // Output from calculateReducedIst task: reduced IST per season in A
  [Task.calculateReducedIst]: CalculateReducedIstOutput;
}
