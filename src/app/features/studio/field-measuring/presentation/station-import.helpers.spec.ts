import { Support } from '@shared/domain';
import { FieldMeasure } from '../domain/types';
import { createTestMeasureData } from './helpers';
import { buildStationFileMock } from './mock-data';
import {
  applyStationImport,
  hasStationCoordinates,
  parseStationFile,
  windAngleToCardinal
} from './station-import.helpers';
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

/** Same shape as the example export of the US: most measures `null`, a few zeros. */
const buildUsExampleFile = (): Record<string, unknown> =>
  buildStationFileMock({
    export_header: 'CTO Assistant Export',
    selected_method: 'PEP',
    climate_data: {
      min_solar_flux_W_per_m2: null,
      max_solar_flux_W_per_m2: null,
      measurement_date: '2026-03-19T15:18:00+01:00',
      mean_solar_flux_W_per_m2: 0
    },
    calibration: {
      target_height_m: null,
      reference_side: 'Left',
      span_between_attachment_points_m: 0,
      elevation_difference_between_attachment_points_m: 0,
      target_parameter_between_attachment_points_m: 0
    },
    pep: { results_attachment_points_p1_m: 0, results_attachment_points_status: null },
    papoto: { horizontal_length_left_to_right_m: null },
    pep_results: { p1_m: 0, status: null },
    papoto_results: { p1_m: 0, status: null },
    equipment: { controller_id: null },
    verifications: { measured_ground_clearance_m: 0 }
  });

const parse = (content: unknown): StationParseResult =>
  parseStationFile(typeof content === 'string' ? content : JSON.stringify(content));

/** Parses a contract-compliant file where only the given values are set. */
const parseWith = (overrides: Record<string, unknown>): StationParseResult => parse(buildStationFileMock(overrides));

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

    it('should only return the non-null fields', () => {
      const payload = expectPayload(parseWith({ climate_data: { ambient_temperature_degC: -3 } }));

      expect(payload).toEqual({ ambientTemperature: -3 });
    });

    it('should treat a null field as unchanged and keep a zero', () => {
      const payload = expectPayload(
        parseWith({ climate_data: { ambient_temperature_degC: null, wind_speed_m_per_s: 0 } })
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

    it('should accept the example export of the US', () => {
      const payload = expectPayload(parse(buildUsExampleFile()));

      expect(payload).toEqual({
        date: new Date('2026-03-19T15:18:00+01:00'),
        measuredDiffusedPlusDirectSolarFlux: 0,
        referenceSide: 'left',
        spanLength: 0,
        measuredElevationDifference: 0
      });
    });

    it.each([
      ['Left', 'left'],
      ['Right', 'right'],
      ['Gauche', 'left'],
      ['Droite', 'right'],
      [' gauche ', 'left'],
      ['DROITE', 'right']
    ])('should read the reference side %j as %s', (value, expected) => {
      const payload = expectPayload(parseWith({ calibration: { reference_side: value } }));

      expect(payload.referenceSide).toBe(expected);
    });

    it.each([
      [180, 180],
      [-180, 180],
      [360, 0],
      [-190, 170]
    ])('should normalize the azimuth %d into ]-180, 180] (%d)', (azimuth, expected) => {
      const payload = expectPayload(parseWith({ site_and_orientation: { azimuth_deg: azimuth } }));

      expect(payload.azimuth).toBe(expected);
    });

    it.each([
      ['site_and_orientation', 'latitude_deg', -90],
      ['site_and_orientation', 'longitude_deg', 180],
      ['climate_data', 'ambient_temperature_degC', -50],
      ['climate_data', 'ambient_temperature_degC', 99],
      ['climate_data', 'wind_speed_m_per_s', 0],
      ['climate_data', 'wind_speed_m_per_s', 50],
      ['climate_data', 'wind_angle_deg', 360],
      ['climate_data', 'mean_solar_flux_W_per_m2', 2000],
      ['calibration', 'span_between_attachment_points_m', 0],
      ['pep', 'horizontal_length_left_to_right_m', 5000],
      ['pep', 'measured_height_difference_m', -1000],
      ['pep', 'sight_1_y_m', 1000]
    ])('should accept the bound %s.%s = %d of the form field', (section, key, value) => {
      expect(parseWith({ [section]: { [key]: value } }).ok).toBe(true);
    });

    it('should round a PEP value to the two decimals of its form field', () => {
      const payload = expectPayload(parseWith({ pep: { sight_1_x_m: 12.34567, sight_1_y_m: -3.456 } }));

      expect(payload.xSight1).toBe(12.35);
      expect(payload.ySight1).toBe(-3.46);
    });

    it('should check the PEP bounds on the file value, before rounding', () => {
      expect(parseWith({ pep: { sight_1_x_m: 5000.004 } }).ok).toBe(false);
    });

    it('should keep every decimal of a value of another field', () => {
      const payload = expectPayload(parseWith({ calibration: { span_between_attachment_points_m: 12.34567 } }));

      expect(payload.spanLength).toBe(12.34567);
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
      const payload = expectPayload(parseWith({ climate_data: { measurement_date: value } }));

      expect(payload.date?.getTime()).toBe(expected);
    });

    it.each(['not a date', '', 20260304, true])('should reject the unreadable date %j', (value) => {
      const result = parseWith({ climate_data: { measurement_date: value } });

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

    it.each([
      ['an empty object', {}, 'site_and_orientation'],
      ['a file with a single empty section', { pep: {} }, 'site_and_orientation'],
      ['a file without any contract section', { equipment: { serial: 'FAKE-0' } }, 'site_and_orientation']
    ])('should reject %s as not following the contract', (_label, content, detail) => {
      expect(parse(content)).toEqual({ ok: false, reason: 'invalid-structure', detail });
    });

    it.each(['site_and_orientation', 'climate_data', 'calibration', 'pep', 'papoto'])(
      'should reject a file without the %s section',
      (section) => {
        const file = buildStationFileMock();
        delete file[section];

        expect(parse(file)).toEqual({ ok: false, reason: 'invalid-structure', detail: section });
      }
    );

    it.each([null, [1, 2], 'text'])('should reject a contract section that is %j', (value) => {
      expect(parseWith({ climate_data: value })).toEqual({
        ok: false,
        reason: 'invalid-structure',
        detail: 'climate_data'
      });
    });

    it('should reject a section missing a mapped key', () => {
      const file = buildStationFileMock();
      delete (file['pep'] as Record<string, unknown>)['sight_2_y_m'];

      expect(parse(file)).toEqual({ ok: false, reason: 'invalid-structure', detail: 'pep.sight_2_y_m' });
    });

    it.each([
      ['site_and_orientation', 'latitude_deg', 90.1],
      ['site_and_orientation', 'latitude_deg', -91],
      ['site_and_orientation', 'longitude_deg', 181],
      ['climate_data', 'ambient_temperature_degC', -50.1],
      ['climate_data', 'ambient_temperature_degC', 99.1],
      ['climate_data', 'ambient_temperature_degC', '12'],
      ['climate_data', 'wind_speed_m_per_s', -0.1],
      ['climate_data', 'wind_speed_m_per_s', 50.1],
      ['climate_data', 'wind_angle_deg', 360.5],
      ['climate_data', 'wind_angle_deg', -1],
      ['climate_data', 'mean_solar_flux_W_per_m2', -1],
      ['climate_data', 'mean_solar_flux_W_per_m2', 2000.5],
      ['calibration', 'span_between_attachment_points_m', -0.01],
      ['papoto', 'horizontal_angle_left_deg', 'a'],
      ['pep', 'horizontal_length_left_to_right_m', -1],
      ['pep', 'horizontal_length_left_to_right_m', 5000.01],
      ['pep', 'measured_height_difference_m', 1000.01],
      ['pep', 'sight_1_x_m', -0.5],
      ['pep', 'sight_2_y_m', -1000.5],
      ['pep', 'sight_2_y_m', true],
      ['calibration', 'reference_side', 'Centre'],
      ['calibration', 'reference_side', ''],
      ['calibration', 'reference_side', 'constructor'],
      ['calibration', 'reference_side', 1]
    ])('should reject %s.%s = %j', (section, key, value) => {
      const result = parseWith({ [section]: { [key]: value } });

      expect(result).toEqual({ ok: false, reason: 'invalid-value', detail: `${section}.${key}` });
    });

    it('should reject a number that overflows to Infinity', () => {
      const content = JSON.stringify(buildStationFileMock()).replace(
        '"ambient_temperature_degC":null',
        '"ambient_temperature_degC":1e999'
      );

      expect(parse(content)).toMatchObject({ ok: false, reason: 'invalid-value' });
    });

    it('should reject the whole file when a single field is invalid', () => {
      const file = buildCompleteFile();
      (file['pep'] as Record<string, unknown>)['sight_3_x_m'] = 'oops';

      expect(parse(file)).toMatchObject({ ok: false, reason: 'invalid-value', detail: 'pep.sight_3_x_m' });
    });
  });
});

describe('hasStationCoordinates', () => {
  it.each(['longitude', 'latitude', 'azimuth'] as const)('should detect a payload supplying the %s', (field) => {
    expect(hasStationCoordinates({ [field]: 0 })).toBe(true);
  });

  it('should be false for a payload without coordinates', () => {
    expect(hasStationCoordinates({ ambientTemperature: 3, spanLength: 10 })).toBe(false);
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
    it('should select the first support of the span for "left", for PAPOTO and PEP', () => {
      const result = applyStationImport(buildMeasure({ span: [1, 2] }), { referenceSide: 'left' }, supports);

      expect(result.leftSupport).toBe('S12');
      expect(result.pepLeftSupport).toBe('1');
    });

    it('should select the second support of the span for "right", labelled by its index when it has no number', () => {
      const result = applyStationImport(buildMeasure({ span: [1, 2] }), { referenceSide: 'right' }, supports);

      expect(result.leftSupport).toBe('3');
    });

    it('should keep the PEP span on the measured span for "right"', () => {
      const measure = buildMeasure({ span: [1, 2], pepLeftSupport: '0' });

      const result = applyStationImport(measure, { referenceSide: 'right' }, supports);

      expect(result.pepLeftSupport).toBe('1');
    });

    it('should ignore the reference side without a selected span', () => {
      const measure = buildMeasure({ span: null, leftSupport: 'S11', pepLeftSupport: '0' });

      const result = applyStationImport(measure, { referenceSide: 'right' }, supports);

      expect(result).toBe(measure);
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
    const cableTemperature = {
      cableTemperature: 20,
      cableTemperatureUncertainty: 1
    } as FieldMeasure['outputs']['cableTemperature'];

    it('should clear the PAPOTO, PEP, cable temperature and automatic 15°C results', () => {
      const measure = buildMeasure({
        updateMode15C: 'auto',
        outputs: { ...createTestMeasureData().outputs, papoto, pep, cableTemperature, parameter15C }
      });

      const result = applyStationImport(measure, { ambientTemperature: 3 }, supports);

      expect(result.outputs.papoto).toBeNull();
      expect(result.outputs.pep).toBeNull();
      expect(result.outputs.cableTemperature).toBeNull();
      expect(result.outputs.parameter15C).toBeNull();
    });

    it('should keep a manual 15°C result', () => {
      const measure = buildMeasure({
        updateMode15C: 'manual',
        outputs: { ...createTestMeasureData().outputs, papoto, parameter15C }
      });

      const result = applyStationImport(measure, { ambientTemperature: 3 }, supports);

      expect(result.outputs.papoto).toBeNull();
      expect(result.outputs.parameter15C).toEqual(parameter15C);
    });

    it('should return the measure as is, results included, when nothing is injected', () => {
      const measure = buildMeasure({
        outputs: { ...createTestMeasureData().outputs, papoto, pep, cableTemperature, parameter15C }
      });

      const result = applyStationImport(measure, {}, supports);

      expect(result).toBe(measure);
    });

    it('should leave the tangent aiming results untouched', () => {
      const tangent = { parameter: 3, uncertainty: 1 } as FieldMeasure['outputs']['tangentAimingSupport'];
      const measure = buildMeasure({
        outputs: { ...createTestMeasureData().outputs, tangentAimingSupport: tangent }
      });

      const result = applyStationImport(measure, { ambientTemperature: 3 }, supports);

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
