import { normalizeAzimuth } from '@shared/domain/helpers/geopositioning.helpers';
import { FieldMeasure } from '../domain/types';
import { PEP_FIELD_RULES } from '@features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.constantes';
import { PepNumericField } from '@features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.interfaces';
import {
  AMBIENT_TEMPERATURE_BOUNDS,
  MEASURED_SOLAR_FLUX_BOUNDS,
  WIND_SPEED_BOUNDS
} from '@features/studio/field-measuring/presentation/constants';
import {
  StationFieldKind,
  StationFieldSpec,
  StationImportPayload,
  StationReferenceSide
} from './station-import.interfaces';

/**
 * `calibration.reference_side` values (lowercased, read case-insensitively) and the support they designate: the US
 * names them "Gauche" / "Droite", the station export writes "Left" / "Right".
 */
export const STATION_REFERENCE_SIDES: Readonly<Record<string, StationReferenceSide>> = {
  left: 'left',
  gauche: 'left',
  right: 'right',
  droite: 'right'
};

const NUMBER: StationFieldKind = { type: 'number' };

/**
 * Bounds accepted in a station file: the same ranges as the form fields they feed, so that an imported value is
 * never out of range in the form. Decimals are not limited, except for the PEP inputs, which are rounded to the
 * decimals of their form field (see `pepNumber`).
 */
export const STATION_FIELD_BOUNDS = {
  latitude: { min: -90, max: 90 },
  longitude: { min: -180, max: 180 },
  ambientTemperature: AMBIENT_TEMPERATURE_BOUNDS,
  windSpeed: WIND_SPEED_BOUNDS,
  windAngle: { min: 0, max: 360 },
  solarFlux: { min: MEASURED_SOLAR_FLUX_BOUNDS.min, max: MEASURED_SOLAR_FLUX_BOUNDS.max },
  spanLength: { min: 0 }
} as const;

/** Number kind bounded and rounded like the PEP form input it feeds, so that an imported value is always valid there. */
const pepNumber = (field: PepNumericField): StationFieldKind => ({
  type: 'number',
  min: PEP_FIELD_RULES[field].min,
  max: PEP_FIELD_RULES[field].max,
  decimals: PEP_FIELD_RULES[field].decimals
});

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
  {
    section: CLIMATE,
    key: 'ambient_temperature_degC',
    target: 'ambientTemperature',
    kind: { type: 'number', ...STATION_FIELD_BOUNDS.ambientTemperature }
  },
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
  {
    section: CLIMATE,
    key: 'mean_solar_flux_W_per_m2',
    target: 'measuredDiffusedPlusDirectSolarFlux',
    kind: { type: 'number', ...STATION_FIELD_BOUNDS.solarFlux }
  },
  { section: CALIBRATION, key: 'reference_side', target: 'referenceSide', kind: { type: 'reference-side' } },
  {
    section: CALIBRATION,
    key: 'span_between_attachment_points_m',
    target: 'spanLength',
    kind: { type: 'number', ...STATION_FIELD_BOUNDS.spanLength }
  },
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
  {
    section: PEP,
    key: 'horizontal_length_left_to_right_m',
    target: 'lengthBetweenSightGD',
    kind: pepNumber('lengthBetweenSightGD')
  },
  {
    section: PEP,
    key: 'measured_height_difference_m',
    target: 'elevationDifferenceBetweenSightGD',
    kind: pepNumber('elevationDifferenceBetweenSightGD')
  },
  { section: PEP, key: 'sight_1_x_m', target: 'xSight1', kind: pepNumber('xSight1') },
  { section: PEP, key: 'sight_1_y_m', target: 'ySight1', kind: pepNumber('ySight1') },
  { section: PEP, key: 'sight_2_x_m', target: 'xSight2', kind: pepNumber('xSight2') },
  { section: PEP, key: 'sight_2_y_m', target: 'ySight2', kind: pepNumber('ySight2') },
  { section: PEP, key: 'sight_3_x_m', target: 'xSight3', kind: pepNumber('xSight3') },
  { section: PEP, key: 'sight_3_y_m', target: 'ySight3', kind: pepNumber('ySight3') }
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

/**
 * Sections of the station file read by the import. The interface contract requires each of them, as an object
 * holding every mapped key (a `null` value is allowed).
 */
export const STATION_KNOWN_SECTIONS: readonly string[] = [...new Set(STATION_FIELD_SPECS.map((spec) => spec.section))];
