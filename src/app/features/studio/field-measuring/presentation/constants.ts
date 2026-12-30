import { FieldMeasure } from '../domain/types';

/** Option entry for select dropdowns with a string label and value. */
export interface SelectOption<T extends string = string> {
  /** Display label for the option. */
  label: string;
  /** Underlying value. */
  value: T;
}

/** Option entry whose label must be resolved through Transloco before display. */
export interface TranslatableSelectOption {
  /** Transloco translation key for the display label. */
  labelKey: string;
  /** Underlying value. */
  value: string;
}

/** Sky cover option source: either a plain (non-translatable) label or a translation key. */
export type SkyCoverOptionSource = SelectOption | TranslatableSelectOption;

/** Predefined span options for field measuring. */
export const SPAN_OPTIONS: SelectOption[] = [
  { label: '12-13', value: '12-13' },
  { label: '13-14', value: '13-14' },
  { label: '14-15', value: '14-15' }
];

/** Available wind direction option keys for field measuring. */
export const WIND_DIRECTION_OPTION_KEYS: TranslatableSelectOption[] = [
  { labelKey: 'field-measuring.shared.wind-direction.north', value: 'North' },
  { labelKey: 'field-measuring.shared.wind-direction.north-north-east', value: 'North-North-East' },
  { labelKey: 'field-measuring.shared.wind-direction.north-east', value: 'North-East' },
  { labelKey: 'field-measuring.shared.wind-direction.east-north-east', value: 'East-North-East' },
  { labelKey: 'field-measuring.shared.wind-direction.east', value: 'East' },
  { labelKey: 'field-measuring.shared.wind-direction.east-south-east', value: 'East-South-East' },
  { labelKey: 'field-measuring.shared.wind-direction.south-east', value: 'South-East' },
  { labelKey: 'field-measuring.shared.wind-direction.south-south-east', value: 'South-South-East' },
  { labelKey: 'field-measuring.shared.wind-direction.south', value: 'South' },
  { labelKey: 'field-measuring.shared.wind-direction.south-south-west', value: 'South-South-West' },
  { labelKey: 'field-measuring.shared.wind-direction.south-west', value: 'South-West' },
  { labelKey: 'field-measuring.shared.wind-direction.west-south-west', value: 'West-South-West' },
  { labelKey: 'field-measuring.shared.wind-direction.west', value: 'West' },
  { labelKey: 'field-measuring.shared.wind-direction.west-north-west', value: 'West-North-West' },
  { labelKey: 'field-measuring.shared.wind-direction.north-west', value: 'North-West' },
  { labelKey: 'field-measuring.shared.wind-direction.north-north-west', value: 'North-North-West' }
];

/** Time mode option keys (summer / winter). */
export const TIME_MODE_OPTION_KEYS: TranslatableSelectOption[] = [
  { labelKey: 'field-measuring.shared.time-mode.summer', value: 'summer' },
  { labelKey: 'field-measuring.shared.time-mode.winter', value: 'winter' }
];

/** Available wind speed unit options (km/h or m/s). */
export const WIND_SPEED_UNIT_OPTIONS: SelectOption[] = [
  { label: 'km/h', value: 'kmh' },
  { label: 'm/s', value: 'ms' }
];

/** Available sky cover option sources for field measuring (N0–N8 nebulosity scale). */
export const SKY_COVER_OPTION_SOURCES: SkyCoverOptionSource[] = [
  { label: 'N0', value: 'N0' },
  { labelKey: 'field-measuring.shared.sky-cover.n1', value: 'N1' },
  { labelKey: 'field-measuring.shared.sky-cover.n2', value: 'N2' },
  { label: 'N3', value: 'N3' },
  { label: 'N4', value: 'N4' },
  { labelKey: 'field-measuring.shared.sky-cover.n5', value: 'N5' },
  { labelKey: 'field-measuring.shared.sky-cover.n6', value: 'N6' },
  { label: 'N7', value: 'N7' },
  { labelKey: 'field-measuring.shared.sky-cover.n8', value: 'N8' }
];

/** Min/max bounds for the transit input (in Amperes). */
export const TRANSIT_BOUNDS = { min: 0, max: 4000 };

/** Min/max bounds for the ambient temperature input (in °C). */
export const AMBIENT_TEMPERATURE_BOUNDS = { min: -50, max: 99 };

/** Min/max bounds for the wind speed input (in the selected unit). */
export const WIND_SPEED_BOUNDS = { min: 0, max: 50 };

/** Min/max bounds and default for the measured solar beam input (in W/m²). Decimals are not allowed. */
export const MEASURED_SOLAR_FLUX_BOUNDS = { min: 0, max: 2000, default: 0 };

/** Default left support option keys for field measuring. */
export const LEFT_SUPPORT_OPTION_KEYS: TranslatableSelectOption[] = [
  { labelKey: 'field-measuring.shared.left-support.support-1', value: 'support1' },
  { labelKey: 'field-measuring.shared.left-support.support-2', value: 'support2' },
  { labelKey: 'field-measuring.shared.left-support.support-3', value: 'support3' }
];

/** PAPOTO validity criterion threshold (0.5%), not exposed by `PapotoResult` — used for the JSON export. */
export const PAPOTO_VALIDITY_CRITERION_PERCENT = 0.5;

/** Tangential sights validity criterion threshold (1%), not exposed by the tangent aiming result — used for the JSON export. */
export const TANGENT_AIMING_VALIDITY_CRITERION_PERCENT = 1;

/** PEP validity criterion threshold (0.5%), not exposed by `PepResult` — used for the JSON export. */
export const PEP_VALIDITY_CRITERION_PERCENT = 0.5;

/** Maps the internal `season` value to a Transloco key for JSON export label. */
export const SEASON_EXPORT_KEYS: Record<FieldMeasure['season'], string> = {
  summer: 'field-measuring.export-labels.season.summer',
  winter: 'field-measuring.export-labels.season.winter'
};

/** Maps the internal `windSpeedUnit` value to a Transloco key for JSON export label. */
export const WIND_SPEED_UNIT_EXPORT_KEYS: Record<FieldMeasure['windSpeedUnit'], string> = {
  kmh: 'field-measuring.export-labels.wind-speed-unit.kmh',
  ms: 'field-measuring.export-labels.wind-speed-unit.ms'
};

/** Maps the translatable `calculationMethod` values (papoto/pep) to a Transloco key for JSON export label. */
export const PARAMETER_CALCULATION_METHOD_TRANSLATION_KEYS: Record<
  Exclude<
    FieldMeasure['calculationMethod'],
    'tangente-aiming' | 'tangente-aiming-exterior' | 'tangente-aiming-interior'
  >,
  string
> = {
  papoto: 'common.papoto-label',
  pep: 'common.pep-label'
};

/**
 * Fixed (non-translatable) `methodName` export value for the tangential sights method — a technical
 * export contract code, identical across locales, not a user-facing label.
 */
export const TANGENTIAL_SIGHTS_METHOD_NAME_EXPORT_VALUE = 'VISEES_TANGENTES' as const;

/** Fixed (non-translatable) `subMethodName` export value of each tangential sights calculation method. */
export const TANGENTIAL_SIGHTS_SUB_METHOD_NAME_EXPORT_VALUES = {
  'tangente-aiming': 'SUPPORT',
  'tangente-aiming-exterior': 'EXTERIEUR',
  'tangente-aiming-interior': 'INTERIEUR'
} as const;

/** Maps the internal `updateMode15C` value to a Transloco key for JSON export label. */
export const UPDATE_MODE_15C_EXPORT_KEYS: Record<FieldMeasure['updateMode15C'], string> = {
  auto: 'field-measuring.export-labels.update-mode-15c.auto',
  manual: 'field-measuring.export-labels.update-mode-15c.manual'
};

/** Stable English code exported for each tangent aiming calculation type, named after its result (persisted values stay `parametre` / `tangente`). */
export const TANGENT_AIMING_CALCULATION_TYPE_EXPORT_CODES = {
  parametre: 'parameterResult',
  tangente: 'tangentResult'
} as const;

/** Unit of the angles exported from the PAPOTO and tangent aiming forms, which are entered in grades. */
export const GRADE_EXPORT_UNIT = 'gr';
