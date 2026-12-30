import { Support } from '@shared/domain';
import { FieldMeasure } from '../domain/types';
import { createTestMeasureData } from './helpers';
import { applyStationImport, parseStationFile, windAngleToCardinal } from './station-import.helpers';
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
    reference_side: 'Left',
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

    it('should accept the reference JSON export (reference_side "Left", null fields ignored)', () => {
      const payload = expectPayload(
        parse({
          selected_method: 'PEP',
          site_and_orientation: { latitude_deg: null },
          climate_data: { measurement_date: '2026-03-19T15:18:00+01:00', mean_solar_flux_W_per_m2: 0 },
          calibration: {
            reference_side: 'Left',
            span_between_attachment_points_m: 0,
            elevation_difference_between_attachment_points_m: 0
          },
          pep: { sight_1_x_m: null },
          papoto: { horizontal_angle_left_deg: null }
        })
      );

      expect(payload.referenceSide).toBe('left');
      expect(payload.date?.getTime()).toBe(Date.parse('2026-03-19T15:18:00+01:00'));
      expect(payload.latitude).toBeUndefined();
      expect(payload.xSight1).toBeUndefined();
    });

    it('should map "Right" to the right support', () => {
      const payload = expectPayload(parse({ calibration: { reference_side: 'Right' } }));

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
      ['calibration', 'reference_side', 'left'],
      ['calibration', 'reference_side', 'Gauche'],
      ['calibration', 'reference_side', 'Droite'],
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

describe('windAngleToCardinal', () => {
  it.each([
    [0, 'North'],
    [11, 'North'],
    [12, 'North-North-East'],
    [22.5, 'North-North-East'],
    [90, 'East'],
    [180, 'South'],
    [270, 'West'],
    [348.7, 'North-North-West'],
    [348.75, 'North'],
    [359, 'North'],
    [360, 'North']
  ])('should give the closest compass point of %d° (%s)', (angle, expected) => {
    expect(windAngleToCardinal(angle)).toBe(expected);
  });
});

describe('applyStationImport', () => {
  const supports = [{ number: 'S11' }, { number: 'S12' }, { number: null }, { number: 'S14' }] as Support[];
  const buildMeasure = (overrides: Partial<FieldMeasure> = {}): FieldMeasure =>
    createTestMeasureData({ span: [1, 2], ...overrides });
  const completePayload = (): StationImportPayload => expectPayload(parse(buildCompleteFile()));

  it('should map every field of the contract onto the measure', () => {
    const result = applyStationImport(buildMeasure(), completePayload(), supports);

    expect(result).toMatchObject({
      latitude: 45.5,
      longitude: 2.25,
      azimuth: -170,
      ambientTemperature: 12.5,
      windSpeed: 3.2,
      windSpeedUnit: 'ms',
      windDirection: 'West',
      measuredDiffusedPlusDirectSolarFlux: 640,
      leftSupport: 'S12',
      spanLength: 350.5,
      measuredElevationDifference: -4.2,
      lengthBetweenSightGD: 300,
      elevationDifferenceBetweenSightGD: 5,
      xSight1: 11,
      ySight1: 12,
      xSight2: 21,
      ySight2: 22,
      xSight3: 31,
      ySight3: 32
    });
    expect(result.date?.getTime()).toBe(Date.UTC(2026, 2, 4, 9, 15));
    expect(result.time?.getTime()).toBe(Date.UTC(2026, 2, 4, 9, 15));
  });

  it('should convert the PAPOTO angles from degrees to gradians', () => {
    const result = applyStationImport(buildMeasure(), { HL: 9, VL: 90, H1: 0 }, supports);

    expect(result.HL).toBeCloseTo(10);
    expect(result.VL).toBeCloseTo(100);
    expect(result.H1).toBe(0);
  });

  it('should keep a field absent from the payload untouched', () => {
    const measure = buildMeasure({
      latitude: 10,
      windSpeed: 5,
      windSpeedUnit: 'kmh',
      windDirection: 'East',
      HL: 7,
      leftSupport: 'S11',
      pepLeftSupport: '1'
    });

    const result = applyStationImport(measure, { ambientTemperature: 3 }, supports);

    expect(result).toMatchObject({
      latitude: 10,
      windSpeed: 5,
      windSpeedUnit: 'kmh',
      windDirection: 'East',
      HL: 7,
      leftSupport: 'S11',
      pepLeftSupport: '1',
      ambientTemperature: 3
    });
  });

  it('should keep the time and the date when the payload has no date', () => {
    const measure = buildMeasure({ time: new Date(2026, 0, 1, 8, 30), date: new Date(2026, 0, 1, 8, 30) });

    const result = applyStationImport(measure, { ambientTemperature: 3 }, supports);

    expect(result.time).toBe(measure.time);
    expect(result.date).toBe(measure.date);
  });

  it('should not touch the calculation method', () => {
    const measure = buildMeasure({ calculationMethod: 'pep' });

    const result = applyStationImport(measure, completePayload(), supports);

    expect(result.calculationMethod).toBe('pep');
  });

  describe('reference side', () => {
    it('should select the first support of the span for "left"', () => {
      const result = applyStationImport(buildMeasure({ span: [1, 2] }), { referenceSide: 'left' }, supports);

      expect(result.leftSupport).toBe('S12');
    });

    it('should select the second support of the span for "right", labelled by its index when it has no number', () => {
      const result = applyStationImport(buildMeasure({ span: [1, 2] }), { referenceSide: 'right' }, supports);

      expect(result.leftSupport).toBe('3');
    });

    it('should never change the PEP left support, which defines the PEP span', () => {
      const measure = buildMeasure({ span: [1, 2], pepLeftSupport: '1' });

      const result = applyStationImport(measure, { referenceSide: 'right' }, supports);

      expect(result.pepLeftSupport).toBe('1');
    });

    it('should ignore the reference side without a selected span', () => {
      const measure = buildMeasure({ span: null, leftSupport: 'S11' });

      const result = applyStationImport(measure, { referenceSide: 'right' }, supports);

      expect(result.leftSupport).toBe('S11');
    });
  });

  describe('stale results', () => {
    const papoto = {
      parameter: 1,
      parameter_1_2: 1,
      parameter_2_3: 1,
      parameter_1_3: 1,
      checkValidity: true,
      uncertainty: 1
    };
    const pep = { parameter: 2, parameter_1: 2, parameter_2: 2, parameter_3: 2, checkValidity: true, uncertainty: 2 };
    const parameter15C = { parameter15CMinusUncertainty: 1, parameter15C: 2, parameter15CPlusUncertainty: 3 };

    it('should clear the PAPOTO, PEP and automatic 15°C results', () => {
      const measure = buildMeasure({
        updateMode15C: 'auto',
        outputs: { ...createTestMeasureData().outputs, papoto, pep, parameter15C }
      });

      const result = applyStationImport(measure, { ambientTemperature: 3 }, supports);

      expect(result.outputs.papoto).toBeNull();
      expect(result.outputs.pep).toBeNull();
      expect(result.outputs.parameter15C).toBeNull();
    });

    it('should keep a manual 15°C result', () => {
      const measure = buildMeasure({
        updateMode15C: 'manual',
        outputs: { ...createTestMeasureData().outputs, papoto, parameter15C }
      });

      const result = applyStationImport(measure, {}, supports);

      expect(result.outputs.papoto).toBeNull();
      expect(result.outputs.parameter15C).toEqual(parameter15C);
    });

    it('should leave the tangent aiming results untouched', () => {
      const tangent = { parameter: 3, uncertainty: 1 } as FieldMeasure['outputs']['tangentAimingSupport'];
      const measure = buildMeasure({
        outputs: { ...createTestMeasureData().outputs, tangentAimingSupport: tangent }
      });

      const result = applyStationImport(measure, {}, supports);

      expect(result.outputs.tangentAimingSupport).toBe(tangent);
    });
  });

  it('should not mutate the measure', () => {
    const measure = buildMeasure();
    const snapshot = structuredClone(measure);

    applyStationImport(measure, completePayload(), supports);

    expect(measure).toEqual(snapshot);
  });
});
