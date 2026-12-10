import { TranslocoService } from '@jsverse/transloco';
import { ConformityRuleResult, ResultRow } from './conformity.model';

// A cable track solves one climate state per scenario (about 40 for the default rules), well past the 30 s worker default.
export const CONFORMITY_TASK_TIMEOUT_MS = 90_000;

/** Diagram explaining the conformity distances, French texts. */
export const CONFORMITY_HELP_IMAGE_FR = 'img/conformity-distances-help-fr.svg';

/** Diagram explaining the conformity distances, English texts (also the fallback for any other language). */
export const CONFORMITY_HELP_IMAGE_EN = 'img/conformity-distances-help-en.svg';

/** Conformity types whose results frame offers the help diagram (one diagram shared by both types). */
export const CONFORMITY_HELP_TYPES: readonly string[] = ['vegetation', 'cable_track'];

export const CABLE_TRACK_HIDDEN_RESULT_KEYS: readonly (keyof ConformityRuleResult)[] = [
  'overhangComplianceAltitude',
  'lateralComplianceLineAxisDistance'
];

/** The overhang border is a horizontal line: only its altitude is relevant, not a line axis distance. */
export const OVERHANG_HIDDEN_RESULT_KEYS: readonly (keyof ConformityRuleResult)[] = [
  'lateralComplianceLineAxisDistance'
];

/** Result keys whose rows are masked, per conformity chart type. */
export const HIDDEN_RESULT_KEYS_BY_CONFORMITY_TYPE: Readonly<Record<string, readonly (keyof ConformityRuleResult)[]>> =
  {
    cable_track: CABLE_TRACK_HIDDEN_RESULT_KEYS,
    overhang: OVERHANG_HIDDEN_RESULT_KEYS
  };

export const CONFORMITY_BOUNDS = {
  repartitionTemperature: { step: 0.01, min: 0, max: 250 },
  lateralDistanceTemperature: { step: 0.01, min: 0, max: 250 }
} as const;

/**
 * Built as a function (rather than a module-level constant) because the labels depend on
 * `TranslocoService`, which requires an Angular injection context and cannot be used at module
 * scope.
 */
export function getAltitudeTypeLabels(transloco: TranslocoService): Record<string, string> {
  return {
    absolute: transloco.translate('studio.shared.altitude-type-absolute'),
    relative: transloco.translate('studio.shared.altitude-type-relative'),
    relative_cable: transloco.translate('studio.shared.altitude-type-relative-cable')
  };
}

/**
 * Built as a function (rather than a module-level constant) because the labels depend on
 * `TranslocoService`, which requires an Angular injection context and cannot be used at module
 * scope.
 */
export function getLateralDistanceTypeLabels(transloco: TranslocoService): Record<string, string> {
  return {
    SPAN_AXIS: transloco.translate('studio.shared.span-axis-option')
  };
}

/**
 * Built as a function (rather than a module-level constant) because the labels depend on
 * `TranslocoService`, which requires an Angular injection context and cannot be used at module
 * scope.
 */
export function getConformityCommonRows(transloco: TranslocoService): ResultRow[] {
  return [
    {
      label: transloco.translate('studio.conformity.cable-altitude-label'),
      overhangKey: 'overhangCableAltitude',
      lateralKey: 'lateralCableAltitude',
      unit: 'm'
    },
    {
      label: transloco.translate('studio.conformity.cable-line-axis-distance-label'),
      overhangKey: 'overhangCableLineAxisDistance',
      lateralKey: 'lateralCableLineAxisDistance',
      unit: 'm'
    },
    {
      label: transloco.translate('studio.conformity.distance-to-comply-label'),
      overhangKey: 'overhangDistanceToComply',
      lateralKey: 'lateralDistanceToComply',
      unit: 'm'
    },
    {
      label: transloco.translate('studio.conformity.compliance-altitude-label'),
      overhangKey: 'overhangComplianceAltitude',
      lateralKey: null,
      unit: 'm'
    },
    {
      label: transloco.translate('studio.conformity.compliance-line-axis-distance-label'),
      overhangKey: null,
      lateralKey: 'lateralComplianceLineAxisDistance',
      unit: 'm'
    }
  ];
}

/**
 * Built as a function (rather than a module-level constant) because the labels depend on
 * `TranslocoService`, which requires an Angular injection context and cannot be used at module
 * scope.
 */
export function getConformityCableTrackRows(transloco: TranslocoService): ResultRow[] {
  return [
    {
      label: transloco.translate('common.temperature-label'),
      overhangKey: 'overhangTemperature',
      lateralKey: 'lateralTemperature',
      unit: '°C'
    },
    {
      label: transloco.translate('studio.conformity.wind-pressure-label'),
      overhangKey: 'overhangWindPressure',
      lateralKey: 'lateralWindPressure',
      unit: 'Pa'
    },
    {
      label: transloco.translate('studio.conformity.minimal-distance-label'),
      overhangKey: 'overhangMinimalDistance',
      lateralKey: 'lateralMinimalDistance',
      unit: 'm'
    }
  ];
}
