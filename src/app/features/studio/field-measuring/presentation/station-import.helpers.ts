import { isPlainObject } from 'lodash';
import { parseRfc9557 } from '@shared/helpers/date-time.helpers';
import { STATION_FIELD_SPECS, STATION_KNOWN_SECTIONS, STATION_REFERENCE_SIDES } from './station-import.constantes';
import { StationFieldSpec, StationImportPayload, StationParseResult } from './station-import.interfaces';

/** Result of reading one field: the converted value, or `undefined` when the value is invalid. */
const readFieldValue = ({ kind }: StationFieldSpec, value: unknown): unknown => {
  switch (kind.type) {
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
      if ((kind.min !== undefined && value < kind.min) || (kind.max !== undefined && value > kind.max))
        return undefined;
      return kind.normalize ? kind.normalize(value) : value;
    }
    case 'date':
      return typeof value === 'string' ? (parseRfc9557(value) ?? undefined) : undefined;
    case 'reference-side':
      return typeof value === 'string' ? STATION_REFERENCE_SIDES[value] : undefined;
  }
};

/**
 * Parses and validates the content of a station file. Pure: nothing is applied to a measure.
 *
 * Only the fields of `STATION_FIELD_SPECS` are read; every other field is n/a and ignored. A mapped field absent or
 * `null` is left out of the payload (the form keeps its value), whereas a present field with a wrong type or out of
 * range rejects the whole file, so that an import is atomic.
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
  const presentSections = STATION_KNOWN_SECTIONS.filter((name) => sections[name] != null);
  const malformedSection = presentSections.find((name) => !isPlainObject(sections[name]));
  if (malformedSection) return { ok: false, reason: 'invalid-value', detail: malformedSection };
  if (presentSections.length === 0) return { ok: false, reason: 'no-known-section' };

  const payload: Record<string, unknown> = {};
  for (const spec of STATION_FIELD_SPECS) {
    const section = sections[spec.section] as Record<string, unknown> | null | undefined;
    const raw = section?.[spec.key];
    if (raw == null) continue;
    const value = readFieldValue(spec, raw);
    if (value === undefined) return { ok: false, reason: 'invalid-value', detail: `${spec.section}.${spec.key}` };
    payload[spec.target] = value;
  }
  return { ok: true, payload: payload as StationImportPayload };
};
