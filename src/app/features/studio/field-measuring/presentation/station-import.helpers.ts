import { isPlainObject, round } from 'lodash';
import { Support } from '@shared/domain';
import { degreesToGradians } from '@shared/domain/helpers/geopositioning.helpers';
import { parseRfc9557 } from '@shared/helpers/date-time.helpers';
import { FieldMeasure } from '../domain/types';
import { WIND_DIRECTION_OPTION_KEYS } from './constants';
import { clearAutoParameter15C, formatSupportLabel } from './helpers';
import {
  STATION_COPIED_FIELDS,
  STATION_FIELD_SPECS,
  STATION_KNOWN_SECTIONS,
  STATION_PAPOTO_ANGLE_FIELDS,
  STATION_REFERENCE_SIDES,
  WIND_SECTOR_WIDTH_DEG
} from './station-import.constantes';
import {
  StationFieldKind,
  StationFieldSpec,
  StationImportPayload,
  StationParseResult,
  StationReferenceSide
} from './station-import.interfaces';

/** Whether a number lies within the optional `min` / `max` bounds of its kind. */
const isWithinBounds = (value: number, { min, max }: { min?: number; max?: number }): boolean =>
  (min === undefined || value >= min) && (max === undefined || value <= max);

/**
 * Reads a number field: finite and within the bounds of its form field. The bounds are checked on the file value,
 * which is then rounded to the decimals of the form field, if any, and normalized.
 */
const readNumberField = (kind: Extract<StationFieldKind, { type: 'number' }>, value: unknown): number | undefined => {
  if (typeof value !== 'number' || !Number.isFinite(value) || !isWithinBounds(value, kind)) return undefined;
  const rounded = kind.decimals === undefined ? value : round(value, kind.decimals);
  return kind.normalize ? kind.normalize(rounded) : rounded;
};

/** Reads `calibration.reference_side`, case-insensitively. */
const readReferenceSide = (value: unknown): StationReferenceSide | undefined => {
  const side = typeof value === 'string' ? value.trim().toLowerCase() : undefined;
  return side !== undefined && Object.hasOwn(STATION_REFERENCE_SIDES, side) ? STATION_REFERENCE_SIDES[side] : undefined;
};

/** Result of reading one field: the converted value, or `undefined` when the value is invalid. */
const readFieldValue = ({ kind }: StationFieldSpec, value: unknown): unknown => {
  switch (kind.type) {
    case 'number':
      return readNumberField(kind, value);
    case 'date':
      return typeof value === 'string' ? (parseRfc9557(value) ?? undefined) : undefined;
    case 'reference-side':
      return readReferenceSide(value);
  }
};

/**
 * Parses and validates the content of a station file. Pure: nothing is applied to a measure.
 *
 * The file must follow the structure of the interface contract: every section of `STATION_KNOWN_SECTIONS` is an
 * object holding every mapped key of `STATION_FIELD_SPECS`. Only these fields are read; every other field is n/a and
 * ignored. A mapped field `null` is left out of the payload (the form keeps its value), whereas a missing section or
 * key, or a field with a wrong type or out of the range of its form field, rejects the whole file, so that an import
 * is atomic.
 * @param text - Raw content of the file
 * @returns The normalized payload, or the reason of the rejection
 */
export const parseStationFile = (text: string): StationParseResult => {
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch (error) {
    return { ok: false, reason: 'invalid-json', detail: error instanceof Error ? error.message : String(error) };
  }
  if (!isPlainObject(root)) return { ok: false, reason: 'invalid-root' };

  const sections = root as Record<string, unknown>;
  const malformedSection = STATION_KNOWN_SECTIONS.find((name) => !isPlainObject(sections[name]));
  if (malformedSection) return { ok: false, reason: 'invalid-structure', detail: malformedSection };

  const payload: Record<string, unknown> = {};
  for (const spec of STATION_FIELD_SPECS) {
    const section = sections[spec.section] as Record<string, unknown>;
    if (!Object.hasOwn(section, spec.key)) {
      return { ok: false, reason: 'invalid-structure', detail: `${spec.section}.${spec.key}` };
    }
    const raw = section[spec.key];
    if (raw === null) continue;
    const value = readFieldValue(spec, raw);
    if (value === undefined) return { ok: false, reason: 'invalid-value', detail: `${spec.section}.${spec.key}` };
    payload[spec.target] = value;
  }
  return { ok: true, payload: payload as StationImportPayload };
};

/**
 * Whether a payload supplies the localization (longitude, latitude or azimuth) of the measure.
 * @param payload - The validated payload (see `parseStationFile`)
 * @returns `true` when at least one of the three coordinates is present
 */
export const hasStationCoordinates = (payload: StationImportPayload): boolean =>
  payload.longitude !== undefined || payload.latitude !== undefined || payload.azimuth !== undefined;

/**
 * Compass point of the wind direction select closest to a wind angle (16 sectors of 22.5°, `North` at 0°).
 * Same order as `DIRECTION_MAP` of the engine temperature tools.
 * @param angleDeg - The wind angle in degrees, `0` being north
 * @returns The `value` of the matching `WIND_DIRECTION_OPTION_KEYS` option
 */
export const windAngleToCardinal = (angleDeg: number): string => {
  const sectorCount = WIND_DIRECTION_OPTION_KEYS.length;
  const sector = Math.round(angleDeg / WIND_SECTOR_WIDTH_DEG) % sectorCount;
  return WIND_DIRECTION_OPTION_KEYS[(sector + sectorCount) % sectorCount].value;
};

/**
 * Applies the payload of a station file onto a field measure. Pure: returns a new measure.
 *
 * A field absent from the payload keeps its current value. `measurement_date` (RFC 9557 date-time) feeds both the
 * date and the time of the measure. The wind speed is stored in m/s (the unit of the file),
 * PAPOTO angles are converted from degrees to gradians, and `reference_side` selects the PAPOTO left support among
 * the two supports of the measure span. It also sets the PEP left support to the first support of the measure span,
 * whatever the side: the PEP left support defines the PEP span, which must stay the measured one. Both are ignored
 * when no span is selected. When something is injected, the PAPOTO and PEP results, now stale, are cleared, as well
 * as the cable temperature result and the automatic 15°C result derived from them; otherwise the measure is returned
 * as is.
 * @param measure - The current field measure
 * @param payload - The validated payload (see `parseStationFile`)
 * @param supports - The supports of the section, used to label the PAPOTO left support
 * @returns The updated field measure
 */
export const applyStationImport = (
  measure: FieldMeasure,
  payload: StationImportPayload,
  supports: Support[]
): FieldMeasure => {
  const updates: Partial<FieldMeasure> = {};
  for (const field of STATION_COPIED_FIELDS) {
    if (payload[field] !== undefined) updates[field] = payload[field];
  }
  for (const field of STATION_PAPOTO_ANGLE_FIELDS) {
    const angle = payload[field];
    if (angle !== undefined) updates[field] = degreesToGradians(angle);
  }
  // `date` and `time` hold the same instant, as when a measure is created
  if (payload.date !== undefined) {
    updates.date = payload.date;
    updates.time = payload.date;
  }
  if (payload.windSpeed !== undefined) {
    updates.windSpeed = payload.windSpeed;
    updates.windSpeedUnit = 'ms';
  }
  if (payload.windAngle !== undefined) updates.windDirection = windAngleToCardinal(payload.windAngle);
  if (payload.referenceSide !== undefined && measure.span?.length === 2) {
    const [left, right] = measure.span;
    updates.leftSupport = formatSupportLabel(supports, payload.referenceSide === 'left' ? left : right);
    updates.pepLeftSupport = left.toString();
  }
  if (Object.keys(updates).length === 0) return measure;
  return clearAutoParameter15C({
    ...measure,
    ...updates,
    outputs: { ...measure.outputs, papoto: null, pep: null, cableTemperature: null }
  });
};
