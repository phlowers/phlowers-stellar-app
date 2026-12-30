/** Support designated by `calibration.reference_side` in the station file. */
export type StationReferenceSide = 'left' | 'right';

/**
 * Measurement values read from a station file. Only the mapped fields exist (n/a fields are never read) and each
 * one is optional: a field `null` in the file stays `undefined`, meaning "leave the form unchanged".
 * Names follow the field measure they feed; angles of the `papoto` block are in degrees, as in the file.
 */
export interface StationImportPayload {
  // Header
  latitude?: number;
  longitude?: number;
  /** Azimuth (degrees), normalized into `]-180, 180]`. */
  azimuth?: number;
  // Terrain tab
  date?: Date;
  ambientTemperature?: number;
  /** Wind speed in m/s. */
  windSpeed?: number;
  /** Wind direction in degrees, within `[0, 360]`. */
  windAngle?: number;
  // Temperature tab
  measuredDiffusedPlusDirectSolarFlux?: number;
  // Parameter tab
  referenceSide?: StationReferenceSide;
  spanLength?: number;
  measuredElevationDifference?: number;
  // PAPOTO angles (degrees)
  HL?: number;
  VL?: number;
  HR?: number;
  VR?: number;
  H1?: number;
  V1?: number;
  H2?: number;
  V2?: number;
  H3?: number;
  V3?: number;
  // PEP
  lengthBetweenSightGD?: number;
  elevationDifferenceBetweenSightGD?: number;
  xSight1?: number;
  ySight1?: number;
  xSight2?: number;
  ySight2?: number;
  xSight3?: number;
  ySight3?: number;
}

/**
 * Why a station file was rejected: `invalid-structure` when a section or a mapped key of the interface contract is
 * missing, or when a section is not an object.
 */
export type StationImportErrorReason = 'invalid-json' | 'invalid-root' | 'invalid-structure' | 'invalid-value';

/** Outcome of `parseStationFile`: the normalized payload, or the reason of the rejection. */
export type StationParseResult =
  { ok: true; payload: StationImportPayload } | { ok: false; reason: StationImportErrorReason; detail?: string };

/**
 * How the value of a station file field is validated and converted. A number is checked against `min` / `max` on the
 * file value, then rounded to `decimals` (when set) and `normalize`d.
 */
export type StationFieldKind =
  | { type: 'number'; min?: number; max?: number; decimals?: number; normalize?: (value: number) => number }
  | { type: 'date' }
  | { type: 'reference-side' };

/** Mapping of one station file field (`section.key`) onto a payload field. */
export interface StationFieldSpec {
  section: string;
  key: string;
  target: keyof StationImportPayload;
  kind: StationFieldKind;
}
