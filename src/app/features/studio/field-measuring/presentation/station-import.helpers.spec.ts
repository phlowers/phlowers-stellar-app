import { parseStationFile } from './station-import.helpers';
import { StationImportPayload, StationParseResult } from './station-import.interfaces';

/** Fully synthetic station file: every mapped field, plus n/a fields that must be ignored. */
const buildCompleteFile = (): Record<string, unknown> => ({
  site_and_orientation: { latitude_deg: 45.5, longitude_deg: 2.25, azimuth_deg: 190 },
  climate_data: {
    measurement_date: '2026-03-04T10:15:00+01:00[Europe/Paris]',
    ambient_temperature_degC: 12.5,
    wind_speed_m_per_s: 3.2,
    wind_angle_deg: 270,
    mean_solar_flux_W_per_m2: 640,
    min_solar_flux_W_per_m2: 1,
    max_solar_flux_W_per_m2: 2
  },
  calibration: {
    reference_side: 'Gauche',
    span_between_attachment_points_m: 350.5,
    elevation_difference_between_attachment_points_m: -4.2,
    other_calibration_value: 99
  },
  papoto: {
    horizontal_angle_left_deg: 1,
    vertical_angle_left_deg: 2,
    horizontal_angle_right_deg: 3,
    vertical_angle_right_deg: 4,
    horizontal_angle_point1_deg: 5,
    vertical_angle_point1_deg: 6,
    horizontal_angle_point2_deg: 7,
    vertical_angle_point2_deg: 8,
    horizontal_angle_point3_deg: 9,
    vertical_angle_point3_deg: 10,
    horizontal_length_left_to_right_m: 123
  },
  pep: {
    horizontal_length_left_to_right_m: 300,
    measured_height_difference_m: 5,
    sight_1_x_m: 11,
    sight_1_y_m: 12,
    sight_2_x_m: 21,
    sight_2_y_m: 22,
    sight_3_x_m: 31,
    sight_3_y_m: 32,
    results_attachment_points_x_m: 7
  },
  equipment: { serial: 'FAKE-0' },
  verifications: { ok: true }
});

const parse = (content: unknown): StationParseResult =>
  parseStationFile(typeof content === 'string' ? content : JSON.stringify(content));

const expectPayload = (result: StationParseResult): StationImportPayload => {
  if (!result.ok) throw new Error(`Expected an ok result, got ${result.reason} (${result.detail})`);
  return result.payload;
};

describe('parseStationFile', () => {
  describe('valid files', () => {
    it('should accept a complete file and map every field of the contract', () => {
      const payload = expectPayload(parse(buildCompleteFile()));

      expect(payload).toEqual({
        latitude: 45.5,
        longitude: 2.25,
        azimuth: -170,
        date: new Date('2026-03-04T10:15:00+01:00'),
        ambientTemperature: 12.5,
        windSpeed: 3.2,
        windAngle: 270,
        measuredDiffusedPlusDirectSolarFlux: 640,
        referenceSide: 'left',
        spanLength: 350.5,
        measuredElevationDifference: -4.2,
        HL: 1,
        VL: 2,
        HR: 3,
        VR: 4,
        H1: 5,
        V1: 6,
        H2: 7,
        V2: 8,
        H3: 9,
        V3: 10,
        lengthBetweenSightGD: 300,
        elevationDifferenceBetweenSightGD: 5,
        xSight1: 11,
        ySight1: 12,
        xSight2: 21,
        ySight2: 22,
        xSight3: 31,
        ySight3: 32
      });
    });

    it('should accept a partial file and only return the present fields', () => {
      const payload = expectPayload(parse({ climate_data: { ambient_temperature_degC: -3 } }));

      expect(payload).toEqual({ ambientTemperature: -3 });
    });

    it('should treat a null field as absent', () => {
      const payload = expectPayload(
        parse({ climate_data: { ambient_temperature_degC: null, wind_speed_m_per_s: 0 }, pep: null })
      );

      expect(payload).toEqual({ windSpeed: 0 });
    });

    it('should ignore the n/a fields (AC11)', () => {
      const payload = expectPayload(parse(buildCompleteFile()));
      const keys = Object.keys(payload);

      // `papoto.horizontal_length_left_to_right_m` (123) and the equipment/verification blocks feed nothing
      expect(payload.spanLength).toBe(350.5);
      expect(payload.lengthBetweenSightGD).toBe(300);
      expect(keys).toHaveLength(29);
    });

    it('should map "Droite" to the right support', () => {
      const payload = expectPayload(parse({ calibration: { reference_side: 'Droite' } }));

      expect(payload.referenceSide).toBe('right');
    });

    it.each([
      [180, 180],
      [-180, 180],
      [360, 0],
      [-190, 170]
    ])('should normalize the azimuth %d into ]-180, 180] (%d)', (azimuth, expected) => {
      const payload = expectPayload(parse({ site_and_orientation: { azimuth_deg: azimuth } }));

      expect(payload.azimuth).toBe(expected);
    });

    it('should accept the bounds of the validated ranges', () => {
      const payload = expectPayload(
        parse({
          site_and_orientation: { latitude_deg: -90, longitude_deg: 180 },
          climate_data: { wind_speed_m_per_s: 0, wind_angle_deg: 360 }
        })
      );

      expect(payload).toEqual({ latitude: -90, longitude: 180, windSpeed: 0, windAngle: 360 });
    });
  });

  describe('measurement date', () => {
    // The instant is compared, never a formatted string, so that the result does not depend on the TZ of the run
    it.each([
      ['2026-03-04T10:15:00+01:00[Europe/Paris]', Date.UTC(2026, 2, 4, 9, 15)],
      ['2026-07-04T10:15:00.250+02:00[Europe/Paris]', Date.UTC(2026, 6, 4, 8, 15, 0, 250)],
      ['2026-03-04T10:15:00-05:00[America/New_York]', Date.UTC(2026, 2, 4, 15, 15)],
      ['2026-03-04T10:15:00+00:00', Date.UTC(2026, 2, 4, 10, 15)]
    ])('should read %s as the matching instant', (value, expected) => {
      const payload = expectPayload(parse({ climate_data: { measurement_date: value } }));

      expect(payload.date?.getTime()).toBe(expected);
    });

    it.each(['not a date', '', 20260304, true])('should reject the unreadable date %j', (value) => {
      const result = parse({ climate_data: { measurement_date: value } });

      expect(result).toMatchObject({ ok: false, reason: 'invalid-value' });
    });
  });

  describe('rejected files', () => {
    it('should reject an invalid JSON', () => {
      expect(parse('{ not json')).toMatchObject({ ok: false, reason: 'invalid-json' });
    });

    it('should reject an empty content', () => {
      expect(parse('')).toMatchObject({ ok: false, reason: 'invalid-json' });
    });

    it.each(['[]', '42', '"text"', 'null'])('should reject the non-object root %s', (content) => {
      expect(parse(content)).toEqual({ ok: false, reason: 'invalid-root' });
    });

    it('should reject a file without any known section', () => {
      expect(parse({ equipment: { serial: 'FAKE-0' } })).toEqual({ ok: false, reason: 'no-known-section' });
      expect(parse({})).toEqual({ ok: false, reason: 'no-known-section' });
    });

    it('should reject a known section that is not an object', () => {
      expect(parse({ climate_data: [1, 2] })).toEqual({ ok: false, reason: 'invalid-value', detail: 'climate_data' });
    });

    it.each([
      ['site_and_orientation', 'latitude_deg', 90.1],
      ['site_and_orientation', 'latitude_deg', -91],
      ['site_and_orientation', 'longitude_deg', 181],
      ['climate_data', 'wind_speed_m_per_s', -0.1],
      ['climate_data', 'wind_angle_deg', 360.5],
      ['climate_data', 'wind_angle_deg', -1],
      ['climate_data', 'ambient_temperature_degC', '12'],
      ['papoto', 'horizontal_angle_left_deg', 'a'],
      ['pep', 'sight_2_y_m', true],
      ['calibration', 'reference_side', 'Centre'],
      ['calibration', 'reference_side', 'gauche'],
      ['calibration', 'reference_side', 1]
    ])('should reject %s.%s = %j', (section, key, value) => {
      const result = parse({ [section]: { [key]: value } });

      expect(result).toEqual({ ok: false, reason: 'invalid-value', detail: `${section}.${key}` });
    });

    it('should reject a number that overflows to Infinity', () => {
      const result = parse('{"climate_data":{"ambient_temperature_degC":1e999}}');

      expect(result).toMatchObject({ ok: false, reason: 'invalid-value' });
    });

    it('should reject the whole file when a single field is invalid', () => {
      const file = buildCompleteFile();
      (file['pep'] as Record<string, unknown>)['sight_3_x_m'] = 'oops';

      expect(parse(file)).toMatchObject({ ok: false, reason: 'invalid-value', detail: 'pep.sight_3_x_m' });
    });
  });
});
