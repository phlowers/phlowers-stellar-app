import { isPlainObject } from 'lodash';
import { STATION_FIELD_SPECS } from '@features/studio/field-measuring/presentation/station-import.constantes';

/** Mock left support options for testing. */
export const LEFT_SUPPORT_OPTIONS_MOCK = [
  { label: '12', value: '12' },
  { label: '13', value: '13' },
  { label: '14', value: '14' },
  { label: '15', value: '15' }
];

/**
 * Synthetic station file following the interface contract: every mapped key of every section, `null` unless
 * overridden. Overrides are merged per section; a section overridden with a non-object replaces it.
 * @param overrides - Values to set, by section then key
 * @returns The station file content, as an object
 */
export const buildStationFileMock = (overrides: Record<string, unknown> = {}): Record<string, unknown> => {
  const file: Record<string, unknown> = {};
  for (const { section, key } of STATION_FIELD_SPECS) {
    file[section] = { ...(file[section] as Record<string, unknown>), [key]: null };
  }
  for (const [section, value] of Object.entries(overrides)) {
    const current = file[section];
    file[section] =
      isPlainObject(current) && isPlainObject(value) ? { ...(current as object), ...(value as object) } : value;
  }
  return file;
};
