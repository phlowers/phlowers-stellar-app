import { Section, Support } from '@shared/domain';
import { FootLocalization } from '@shared/domain/helpers/geopositioning.interfaces';
import { normalizeAzimuth } from '@shared/domain/helpers/geopositioning.helpers';
import { FieldMeasure, FieldMeasureOutputs, TangentAimingSupportResult } from '../domain/types';
import { v4 as uuidv4 } from 'uuid';
import { findMiddleSpan } from '@shared/helpers/findMiddleSpan';
import { formatGenerationDate } from '@shared/helpers/filename.helpers';
import { formatSupportNumber } from '@shared/helpers/formatSupportNumber';
import { TranslocoService } from '@jsverse/transloco';
import { isNumber } from 'lodash';
import { Task, TaskInputs } from '@services/worker_python/tasks/types';
import { isDaylightSavingTime } from '@shared/domain/helpers/field-measure.helpers';
import {
  SelectOption,
  TranslatableSelectOption,
  WIND_DIRECTION_OPTION_KEYS,
  TIME_MODE_OPTION_KEYS,
  SKY_COVER_OPTION_SOURCES,
  LEFT_SUPPORT_OPTION_KEYS,
  MEASURED_SOLAR_FLUX_BOUNDS,
  TRANSIT_BOUNDS
} from './constants';
import { TANGENT_AIMING_CALCULATION_TYPE } from './components/calculus-setting/tangent-aiming-common/tangent-aiming-common.constantes';

/**
 * Builds select options from translatable option keys, resolving each label through Transloco.
 * @param options - The translatable option keys to build from
 * @param translocoService - Service used to resolve the translated labels
 * @returns `SelectOption[]` with translated labels
 */
export const buildTranslatableSelectOptions = (
  options: TranslatableSelectOption[],
  translocoService: TranslocoService
): SelectOption[] =>
  options.map((option) => ({
    value: option.value,
    label: translocoService.translate(option.labelKey)
  }));

/**
 * Builds the wind direction select options with labels translated through Transloco.
 * @param translocoService - Service used to resolve the translated labels
 * @returns Wind direction `SelectOption[]` with translated labels
 */
export const buildWindDirectionOptions = (translocoService: TranslocoService): SelectOption[] =>
  buildTranslatableSelectOptions(WIND_DIRECTION_OPTION_KEYS, translocoService);

/**
 * Builds the time mode (summer / winter) select options with labels translated through Transloco.
 * @param translocoService - Service used to resolve the translated labels
 * @returns Time mode `SelectOption[]` with translated labels
 */
export const buildTimeModeOptions = (translocoService: TranslocoService): SelectOption[] =>
  buildTranslatableSelectOptions(TIME_MODE_OPTION_KEYS, translocoService);

/**
 * Builds the sky cover select options, translating only the entries that carry a translation key.
 * @param translocoService - Service used to resolve the translated labels
 * @returns Sky cover `SelectOption[]` with translated labels
 */
export const buildSkyCoverOptions = (translocoService: TranslocoService): SelectOption[] =>
  SKY_COVER_OPTION_SOURCES.map((option) =>
    'labelKey' in option
      ? { value: option.value, label: translocoService.translate(option.labelKey) }
      : { value: option.value, label: option.label }
  );

/**
 * Builds the left support select options with labels translated through Transloco.
 * @param translocoService - Service used to resolve the translated labels
 * @returns Left support `SelectOption[]` with translated labels
 */
export const buildLeftSupportOptions = (translocoService: TranslocoService): SelectOption[] =>
  buildTranslatableSelectOptions(LEFT_SUPPORT_OPTION_KEYS, translocoService);

/**
 * Formats the display label of a support — its formatted `number`, or its 1-based index when it has none.
 * @param supports - The section supports
 * @param index - The support index
 * @returns The support label
 */
export const formatSupportLabel = (supports: Support[], index: number): string => {
  const supportNumber = supports[index]?.number;
  return supportNumber ? formatSupportNumber(supportNumber) : String(index + 1);
};

/**
 * Formats the display label for a span, given its support indices — e.g. "12 - 13".
 * Falls back to a 1-based index when a support has no `number` (mirrors the header's span dropdown).
 * @param section - The current section, used to resolve support numbers
 * @param span - The `[leftIndex, rightIndex]` support indices of the span (or `null`)
 * @returns The formatted span label, or an empty string when `span` is not a valid pair
 */
export const formatSpanLabel = (section: Section | null, span: number[] | null): string => {
  if (span?.length !== 2) {
    return '';
  }
  const supports = section?.supports ?? [];
  const [leftIndex, rightIndex] = span;
  return `${formatSupportLabel(supports, leftIndex)} - ${formatSupportLabel(supports, rightIndex)}`;
};

/** Reads a numeric field of the measure by key. */
export const readNumber = (measureData: FieldMeasure, key: keyof FieldMeasure): number | null =>
  measureData[key] as number | null;

/**
 * Picks the localization of the reference support of a span from the computed section localization.
 * `referenceSupport` is the support label stored by the PAPOTO selector (and by a station import), tried first
 * because a label such as `'1'` must not be read as the index of the other support of the span; a stored support
 * index is the fallback. Uses the span's left support when no support of the span matches.
 * @param localization - The resolved section localization (one entry per support)
 * @param section - The current section, used to resolve support labels
 * @param span - The `[leftIndex, rightIndex]` support indices of the span (or `null`)
 * @param referenceSupport - The stored support label, or a support index (or `null`)
 * @returns The support localization, or `null` when it is not available
 */
export const getSpanLocalization = (
  localization: FootLocalization,
  section: Section | null,
  span: number[] | null,
  referenceSupport: string | null
): { longitude: number; latitude: number; azimuth: number } | null => {
  if (span?.length !== 2) {
    return null;
  }
  const supports = section?.supports ?? [];
  const referenceIndex =
    span.find((index) => formatSupportLabel(supports, index) === referenceSupport) ??
    span.find((index) => String(index) === referenceSupport) ??
    span[0];
  const longitude = localization.longitude[referenceIndex];
  const latitude = localization.latitude[referenceIndex];
  const azimuth = localization.azimuth[referenceIndex];
  if (![longitude, latitude, azimuth].every(Number.isFinite)) {
    return null;
  }
  return { longitude, latitude, azimuth: normalizeAzimuth(azimuth) };
};

/**
 * Sanitizes a field measure name for use as a downloaded file name, stripping characters unsafe for file systems.
 * @param name - The raw measure name
 * @returns A sanitized, filename-safe string (falls back to `field-measure` when empty after sanitizing)
 */
export const sanitizeFilename = (name: string): string =>
  name
    .trim()
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '') || 'field-measure';

/**
 * Builds the download filename (without extension) for a field measure JSON export.
 * Format: "Export Mesure de terrain_<measure name>_<section name>_<generation date>".
 * @param measureData - The field measure to export
 * @param sectionName - The name of the section the measure belongs to (or `null`)
 * @param generationDate - The date the export is generated (defaults to now)
 * @returns A sanitized filename
 */
export const buildFieldMeasureExportFilename = (
  measureData: FieldMeasure,
  sectionName: string | null,
  generationDate: Date = new Date()
): string =>
  [
    'Export Mesure de terrain',
    sanitizeFilename(measureData.name),
    sanitizeFilename(sectionName || ''),
    formatGenerationDate(generationDate)
  ].join('_');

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

/**
 * Creates the initial field measure data for a new measurement session.
 * @param section - The current section, used to pre-populate cable/link metadata.
 * @param name - Name of the new measure
 * @param startSupport - Start support index for span detection
 * @param endSupport - End support index for span detection
 * @returns A new `FieldMeasure` with generated UUID and defaults
 */
export const createInitialMeasureData = (
  section: Section | null,
  name: string,
  startSupport: number | null,
  endSupport: number | null
): FieldMeasure => {
  let span: number[] | null = null;
  if (startSupport !== null && endSupport !== null) {
    span = findMiddleSpan(startSupport, endSupport);
  }
  const now = new Date();

  return {
    uuid: uuidv4(),
    name: name || '',
    span,
    longitude: null,
    latitude: null,
    altitude: null,
    azimuth: null,
    date: now,
    time: now,
    season: isDaylightSavingTime(now) ? 'summer' : 'winter',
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
    manualParameterCalculation15CWithoutWind: null,
    link: section?.link_adr || null,
    voltage: section?.voltage_idr || null,
    spanType: section?.type || null,
    phaseNumber: section?.electric_phase_number || null,
    numberOfConductors: section?.cables_amount || null,
    cableName: section?.cable_name || null,
    outputs: initialFieldMeasureOutputs
  };
};

/**
 * Creates a test `FieldMeasure` with predefined mock section data.
 * @param overrides - Optional partial overrides to apply
 * @returns A `FieldMeasure` suitable for testing
 */
export const createTestMeasureData = (overrides?: Partial<FieldMeasure>): FieldMeasure => {
  const mockSection: Partial<Section> = {
    link_adr: 'Line 225kV Rougemontier - Tourbe #1',
    voltage_idr: '123 kV',
    type: 'phase',
    electric_phase_number: 3,
    cables_amount: 3,
    cable_name: 'ASTER600'
  };

  return {
    ...createInitialMeasureData(mockSection as Section, '', 11, 12),
    ...overrides
  };
};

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
 * Returns the parameter and uncertainty produced by the calculation method currently selected for the field measure:
 * the tangent aiming (support or exterior) result for the tangent aiming methods, the PAPOTO result otherwise.
 * @param measureData - The field measure, providing the calculation method and its outputs
 * @returns The active `parameter` and `uncertainty`, or `null` when the selected method has no result yet
 */
export const getActiveParameterOutput = (
  measureData: Pick<FieldMeasure, 'calculationMethod' | 'outputs'>
): Pick<TangentAimingSupportResult, 'parameter' | 'uncertainty'> | null => {
  const { calculationMethod, outputs } = measureData;
  const sourceByMethod: Partial<
    Record<typeof calculationMethod, Pick<TangentAimingSupportResult, 'parameter' | 'uncertainty'> | null>
  > = {
    'tangente-aiming': outputs.tangentAimingSupport,
    'tangente-aiming-exterior': outputs.tangentAimingExterior,
    'tangente-aiming-interior': outputs.tangentAimingInterior,
    pep: outputs.pep ?? null
  };
  // A tangent aiming method without result yields null: it must not fall back to the PAPOTO result.
  const source = calculationMethod in sourceByMethod ? sourceByMethod[calculationMethod] : outputs.papoto;
  return source ? { parameter: source.parameter, uncertainty: source.uncertainty } : null;
};

/**
 * Clears the 15°C result when it is derived from the active parameter output (auto mode); a manual result
 * is built from user-entered values and stays valid.
 * @param data - The field measure
 * @returns The measure without a stale automatic 15°C result
 */
export const clearAutoParameter15C = (data: FieldMeasure): FieldMeasure =>
  data.updateMode15C === 'manual' ? data : { ...data, outputs: { ...data.outputs, parameter15C: null } };

/**
 * Drops the manual 15°C inputs when the update mode is automatic: only the data of the retained mode are saved.
 * @param data - The field measure
 * @returns The measure without manual 15°C inputs unless the mode is manual
 */
export const resetInactive15CMode = (data: FieldMeasure): FieldMeasure =>
  data.updateMode15C === 'manual' ? data : { ...data, manualParameterCalculation15CWithoutWind: null };

/**
 * Whether every PAPOTO input is filled.
 * @param data - The field measure
 * @returns `true` when the PAPOTO form can be calculated
 */
export const isPapotoDataValid = (data: FieldMeasure): boolean =>
  !!(
    data.leftSupport &&
    data.spanLength != null &&
    data.measuredElevationDifference != null &&
    data.HL != null &&
    data.H1 != null &&
    data.H2 != null &&
    data.H3 != null &&
    data.HR != null &&
    data.VL != null &&
    data.V1 != null &&
    data.V2 != null &&
    data.V3 != null &&
    data.VR != null
  );

/**
 * Inputs sent to the engine to calculate PAPOTO: the measured span and the angles, an empty input counting as 0.
 * @param data - The field measure
 * @returns The inputs of the `calculatePapoto` task
 */
export const buildPapotoTaskInputs = (data: FieldMeasure): TaskInputs[Task.calculatePapoto] => ({
  spanLength: data.spanLength || 0,
  measuredElevationDifference: data.measuredElevationDifference || 0,
  HL: data.HL || 0,
  H1: data.H1 || 0,
  H2: data.H2 || 0,
  H3: data.H3 || 0,
  HR: data.HR || 0,
  VL: data.VL || 0,
  V1: data.V1 || 0,
  V2: data.V2 || 0,
  V3: data.V3 || 0,
  VR: data.VR || 0
});

/**
 * Whether the "Temperature calculation" inputs are filled and within their bounds.
 * @param data - The field measure
 * @returns `true` when the temperature calculation form is valid
 */
export const isTemperatureDataValid = (data: FieldMeasure): boolean => {
  const { transit, measuredDiffusedPlusDirectSolarFlux: solarFlux } = data;
  const isTransitOutOfBounds = isNumber(transit) && (transit < TRANSIT_BOUNDS.min || transit > TRANSIT_BOUNDS.max);
  const isSolarFluxOutOfBounds =
    isNumber(solarFlux) && (solarFlux < MEASURED_SOLAR_FLUX_BOUNDS.min || solarFlux > MEASURED_SOLAR_FLUX_BOUNDS.max);
  return (
    data.cableName !== null &&
    transit !== null &&
    data.skyCover !== null &&
    !isTransitOutOfBounds &&
    !isSolarFluxOutOfBounds
  );
};

/**
 * Whether the manual "Parameter at 15°C without wind" inputs are filled, uncertainties being positive.
 * @param data - The field measure
 * @returns `true` when the manual inputs are valid
 */
export const isManual15CDataValid = (data: FieldMeasure): boolean => {
  const manualData = data.manualParameterCalculation15CWithoutWind;
  return (
    isNumber(manualData?.cableTemperatureCalibration) &&
    isNumber(manualData?.parameterPapoto) &&
    isNumber(manualData?.parameterUncertaintyPapoto) &&
    manualData.parameterUncertaintyPapoto >= 0 &&
    isNumber(manualData?.cableTemperatureCalibrationUncertainty) &&
    manualData.cableTemperatureCalibrationUncertainty >= 0
  );
};
