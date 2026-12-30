import { normalizeAzimuth } from '@shared/domain/helpers/geopositioning.helpers';
import { FieldMeasure } from '../domain/types';
import {
  StationFieldKind,
  StationFieldSpec,
  StationImportPayload,
  StationReferenceSide
} from './station-import.interfaces';

/** `calibration.reference_side` values (English only, as in the station file) and the support they designate. */
export const STATION_REFERENCE_SIDES: Readonly<Record<string, StationReferenceSide>> = {
  Left: 'left',
  Right: 'right'
};

const NUMBER: StationFieldKind = { type: 'number' };

/** Latitude, longitude and wind bounds accepted in a station file (same ranges as the header form). */
export const STATION_FIELD_BOUNDS = {
  latitude: { min: -90, max: 90 },
  longitude: { min: -180, max: 180 },
  windSpeed: { min: 0 },
  windAngle: { min: 0, max: 360 }
} as const;

const SITE = 'site_and_orientation';
const CLIMATE = 'climate_data';
const CALIBRATION = 'calibration';
const PAPOTO = 'papoto';
const PEP = 'pep';

/**
 * Station file fields that feed the field measure. Any other field of the file is n/a and is ignored, which is
 * the reason the import is driven by this whitelist.
 */
export const STATION_FIELD_SPECS: readonly StationFieldSpec[] = [
  {
    section: SITE,
    key: 'latitude_deg',
    target: 'latitude',
    kind: { type: 'number', ...STATION_FIELD_BOUNDS.latitude }
  },
  {
    section: SITE,
    key: 'longitude_deg',
    target: 'longitude',
    kind: { type: 'number', ...STATION_FIELD_BOUNDS.longitude }
  },
  { section: SITE, key: 'azimuth_deg', target: 'azimuth', kind: { type: 'number', normalize: normalizeAzimuth } },
  { section: CLIMATE, key: 'measurement_date', target: 'date', kind: { type: 'date' } },
  { section: CLIMATE, key: 'ambient_temperature_degC', target: 'ambientTemperature', kind: NUMBER },
  {
    section: CLIMATE,
    key: 'wind_speed_m_per_s',
    target: 'windSpeed',
    kind: { type: 'number', ...STATION_FIELD_BOUNDS.windSpeed }
  },
  {
    section: CLIMATE,
    key: 'wind_angle_deg',
    target: 'windAngle',
    kind: { type: 'number', ...STATION_FIELD_BOUNDS.windAngle }
  },
  { section: CLIMATE, key: 'mean_solar_flux_W_per_m2', target: 'measuredDiffusedPlusDirectSolarFlux', kind: NUMBER },
  { section: CALIBRATION, key: 'reference_side', target: 'referenceSide', kind: { type: 'reference-side' } },
  { section: CALIBRATION, key: 'span_between_attachment_points_m', target: 'spanLength', kind: NUMBER },
  {
    section: CALIBRATION,
    key: 'elevation_difference_between_attachment_points_m',
    target: 'measuredElevationDifference',
    kind: NUMBER
  },
  { section: PAPOTO, key: 'horizontal_angle_left_deg', target: 'HL', kind: NUMBER },
  { section: PAPOTO, key: 'vertical_angle_left_deg', target: 'VL', kind: NUMBER },
  { section: PAPOTO, key: 'horizontal_angle_right_deg', target: 'HR', kind: NUMBER },
  { section: PAPOTO, key: 'vertical_angle_right_deg', target: 'VR', kind: NUMBER },
  { section: PAPOTO, key: 'horizontal_angle_point1_deg', target: 'H1', kind: NUMBER },
  { section: PAPOTO, key: 'vertical_angle_point1_deg', target: 'V1', kind: NUMBER },
  { section: PAPOTO, key: 'horizontal_angle_point2_deg', target: 'H2', kind: NUMBER },
  { section: PAPOTO, key: 'vertical_angle_point2_deg', target: 'V2', kind: NUMBER },
  { section: PAPOTO, key: 'horizontal_angle_point3_deg', target: 'H3', kind: NUMBER },
  { section: PAPOTO, key: 'vertical_angle_point3_deg', target: 'V3', kind: NUMBER },
  { section: PEP, key: 'horizontal_length_left_to_right_m', target: 'lengthBetweenSightGD', kind: NUMBER },
  { section: PEP, key: 'measured_height_difference_m', target: 'elevationDifferenceBetweenSightGD', kind: NUMBER },
  { section: PEP, key: 'sight_1_x_m', target: 'xSight1', kind: NUMBER },
  { section: PEP, key: 'sight_1_y_m', target: 'ySight1', kind: NUMBER },
  { section: PEP, key: 'sight_2_x_m', target: 'xSight2', kind: NUMBER },
  { section: PEP, key: 'sight_2_y_m', target: 'ySight2', kind: NUMBER },
  { section: PEP, key: 'sight_3_x_m', target: 'xSight3', kind: NUMBER },
  { section: PEP, key: 'sight_3_y_m', target: 'ySight3', kind: NUMBER }
];

/** Payload fields copied as is onto the field measure (no unit change, no conversion). */
export const STATION_COPIED_FIELDS = [
  'latitude',
  'longitude',
  'azimuth',
  'ambientTemperature',
  'measuredDiffusedPlusDirectSolarFlux',
  'spanLength',
  'measuredElevationDifference',
  'lengthBetweenSightGD',
  'elevationDifferenceBetweenSightGD',
  'xSight1',
  'ySight1',
  'xSight2',
  'ySight2',
  'xSight3',
  'ySight3'
] as const satisfies readonly (keyof StationImportPayload & keyof FieldMeasure)[];

/** PAPOTO angle fields: degrees in the station file, gradians in the field measure. */
export const STATION_PAPOTO_ANGLE_FIELDS = [
  'HL',
  'VL',
  'HR',
  'VR',
  'H1',
  'V1',
  'H2',
  'V2',
  'H3',
  'V3'
] as const satisfies readonly (keyof StationImportPayload & keyof FieldMeasure)[];

/** Angular width (degrees) of one of the 16 compass sectors of the wind direction select. */
export const WIND_SECTOR_WIDTH_DEG = 22.5;

/** Sections of the station file read by the import; a file with none of them is not a station file. */
export const STATION_KNOWN_SECTIONS: readonly string[] = [...new Set(STATION_FIELD_SPECS.map((spec) => spec.section))];
