/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Section, Support } from '@shared/domain';
import { createEmptySection, createEmptySupport } from './sections.helpers';
import {
  applyFootCoordinates,
  applyLocalization,
  applySpanAzimuths,
  areCoordinatesComplete,
  buildLocalizationInputs,
  buildReprojectionAngles,
  clearDerivedLocalization,
  computeSpanAzimuthErrors,
  deriveLineAnglesFromAzimuths,
  getFootGps,
  getStartGps,
  hasCompleteFootGps,
  hasDegenerateSpans,
  hasGeometryChanged,
  isLegacyLocalizationSection,
  stripLocalization,
  toPositionErrorMeters,
  withStartGps,
  normalizeAzimuth
} from './geopositioning.helpers';

/** Builds a minimal Support for helper tests, overriding only the fields under test. */
const buildSupport = (overrides: Partial<Support> = {}): Support => ({
  ...createEmptySupport(),
  ...overrides
});

/** Section with 3 supports, GPS on the first one only. */
const buildSection = (overrides: Partial<Section> = {}): Section => ({
  ...createEmptySection(),
  start_azimuth: 90,
  supports: [
    buildSupport({ uuid: 'a', spanLength: 100, spanAngle: 5, footLatitude: 45, footLongitude: 3 }),
    buildSupport({ uuid: 'b', spanLength: 200, spanAngle: 10 }),
    buildSupport({ uuid: 'c', spanLength: null, spanAngle: 0 })
  ],
  ...overrides
});

describe('buildReprojectionAngles', () => {
  it('should return spanLength/lineAngle arrays with NaN/0 placeholders on the last support', () => {
    const supports = [
      buildSupport({ spanLength: 100, spanAngle: 5 }),
      buildSupport({ spanLength: 200, spanAngle: 10 }),
      buildSupport({ spanLength: 300, spanAngle: 15 })
    ];
    const { spanLength, lineAngle } = buildReprojectionAngles(supports);

    expect(spanLength.slice(0, 2)).toEqual([100, 200]);
    expect(Number.isNaN(spanLength[2])).toBe(true);
    expect(lineAngle).toEqual([5, 10, 0]);
  });
});

describe('applyFootCoordinates', () => {
  it('should set footLatitude/footLongitude by index', () => {
    const supports = [buildSupport(), buildSupport()];
    const result = applyFootCoordinates(supports, [45.1, 45.2], [3.1, 3.2]);

    expect(result[0].footLatitude).toBe(45.1);
    expect(result[0].footLongitude).toBe(3.1);
    expect(result[1].footLatitude).toBe(45.2);
    expect(result[1].footLongitude).toBe(3.2);
  });

  it('should default to null when the coordinate array is shorter than the supports array', () => {
    const supports = [buildSupport(), buildSupport()];
    const result = applyFootCoordinates(supports, [45.1], [3.1]);

    expect(result[1].footLatitude).toBeNull();
    expect(result[1].footLongitude).toBeNull();
  });

  it('should not mutate the original support objects', () => {
    const supports = [buildSupport()];
    const result = applyFootCoordinates(supports, [45.1], [3.1]);

    expect(supports[0].footLatitude).toBeNull();
    expect(result[0]).not.toBe(supports[0]);
  });
});

describe('areCoordinatesComplete', () => {
  it('should be true when x and y hold one number per support', () => {
    expect(areCoordinatesComplete({ crs: 'LAMBERT93', x: [1, 2], y: [3, 4] }, 2)).toBe(true);
  });

  it('should be false when an entry is null', () => {
    expect(areCoordinatesComplete({ crs: 'LAMBERT93', x: [1, null], y: [3, 4] }, 2)).toBe(false);
  });

  it('should be false when the arrays do not match the supports count', () => {
    expect(areCoordinatesComplete({ crs: 'WGS84', x: [1], y: [3] }, 2)).toBe(false);
  });
});

describe('hasDegenerateSpans', () => {
  it('should be true when two consecutive points are identical', () => {
    expect(hasDegenerateSpans({ crs: 'LAMBERT93', x: [1, 2, 2], y: [3, 4, 4] })).toBe(true);
  });

  it('should be false when consecutive points differ on one axis', () => {
    expect(hasDegenerateSpans({ crs: 'LAMBERT93', x: [1, 1, 2], y: [3, 4, 4] })).toBe(false);
  });
});

describe('deriveLineAnglesFromAzimuths', () => {
  const angles = (supports: Support[]) => supports.map((support) => support.spanAngle);
  const fourSupports = (spanAngle: number | null = null) => [1, 2, 3, 4].map(() => buildSupport({ spanAngle }));

  it('should give no deflection on a straight line', () => {
    expect(angles(deriveLineAnglesFromAzimuths(fourSupports(), [30, 30, 30]))).toEqual([0, 0, 0, 0]);
  });

  it('should give a positive deflection when the line turns clockwise and a negative one otherwise', () => {
    const derived = angles(deriveLineAnglesFromAzimuths(fourSupports(), [0, 90, 45]));
    expect(derived[1]).toBeCloseTo(100);
    expect(derived[2]).toBeCloseTo(-50);
  });

  it('should take the shortest deflection across the ±180° azimuth boundary', () => {
    const derived = angles(deriveLineAnglesFromAzimuths(fourSupports(), [170, -170, -170]));
    expect(derived[1]).toBeCloseTo(22.22, 2);
  });

  it('should overwrite internal angles and keep the supplied endpoint angles', () => {
    expect(angles(deriveLineAnglesFromAzimuths(fourSupports(7), [0, 0, 0]))).toEqual([7, 0, 0, 7]);
  });

  it('should default missing endpoint angles to 0 and leave an underivable internal angle null', () => {
    expect(angles(deriveLineAnglesFromAzimuths(fourSupports(), [0, Number.NaN, 0]))).toEqual([0, null, null, 0]);
  });
});

describe('getFootGps / getStartGps', () => {
  it('should return null entries for supports without GPS', () => {
    expect(getFootGps(buildSection())).toEqual([{ latitude: 45, longitude: 3 }, null, null]);
  });

  it('should read the start GPS from the first support', () => {
    expect(getStartGps(buildSection())).toEqual({ latitude: 45, longitude: 3 });
  });

  it('should return null / empty without supports or GPS', () => {
    const empty = buildSection({ supports: [] });
    expect(getStartGps(empty)).toBeNull();
    expect(getFootGps(empty)).toEqual([]);
    expect(getStartGps(buildSection({ supports: [buildSupport()] }))).toBeNull();
  });
});

describe('withStartGps', () => {
  it('should set the first support foot GPS on a copy', () => {
    const section = buildSection();
    const result = withStartGps(section, { latitude: 10, longitude: 20 });

    expect(getStartGps(result)).toEqual({ latitude: 10, longitude: 20 });
    expect(getStartGps(section)).toEqual({ latitude: 45, longitude: 3 });
    expect(result.supports[1]).toBe(section.supports[1]);
  });

  it('should return the section unchanged when it has no support', () => {
    const section = buildSection({ supports: [] });
    expect(withStartGps(section, { latitude: 1, longitude: 2 })).toBe(section);
  });
});

describe('isLegacyLocalizationSection', () => {
  it('should be true when the legacy start latitude or longitude key exists, even when null', () => {
    expect(isLegacyLocalizationSection({ start_azimuth: 90, start_latitude: null })).toBe(true);
    expect(isLegacyLocalizationSection({ start_azimuth: 90, start_longitude: 3 })).toBe(true);
  });

  it('should be true when the start_azimuth key is missing (even older data)', () => {
    expect(isLegacyLocalizationSection({ name: 'section' })).toBe(true);
  });

  it('should be false for a current section carrying start_azimuth and no legacy key', () => {
    expect(isLegacyLocalizationSection({ start_azimuth: 90, mean_reprojection_diff_meters: 0.2 })).toBe(false);
    expect(isLegacyLocalizationSection({ start_azimuth: null })).toBe(false);
  });
});

describe('stripLocalization', () => {
  const buildLegacySection = (): Section & Record<string, unknown> => ({
    ...buildSection(),
    start_latitude: 45,
    start_longitude: 3,
    mean_reprojection_diff_meters: 0.4,
    position_error_meters: [0, 0.2, 0.3]
  });

  it('should return a copy without legacy keys, with start azimuth, position error and support geolocation cleared', () => {
    const legacy = buildLegacySection();
    legacy.supports = legacy.supports.map((support) => ({ ...support, spanAzimut: 12 }));

    const result = stripLocalization(legacy);

    expect(result).not.toBe(legacy);
    expect(result).not.toHaveProperty('start_latitude');
    expect(result).not.toHaveProperty('start_longitude');
    expect(result).not.toHaveProperty('mean_reprojection_diff_meters');
    expect(result.start_azimuth).toBeNull();
    expect(result.position_error_meters).toBeNull();
    expect(result.supports.map((s) => [s.footLatitude, s.footLongitude, s.spanAzimut])).toEqual([
      [null, null, null],
      [null, null, null],
      [null, null, null]
    ]);
    expect(result.supports.map((s) => [s.uuid, s.spanLength, s.spanAngle])).toEqual([
      ['a', 100, 5],
      ['b', 200, 10],
      ['c', null, 0]
    ]);
    expect(result.name).toBe(legacy.name);
  });

  it('should not mutate the input section nor its supports', () => {
    const legacy = buildLegacySection();
    const supportsBefore = legacy.supports;
    const firstSupportBefore = { ...legacy.supports[0] };

    stripLocalization(legacy);

    expect(legacy.start_latitude).toBe(45);
    expect(legacy.start_longitude).toBe(3);
    expect(legacy.mean_reprojection_diff_meters).toBe(0.4);
    expect(legacy.position_error_meters).toEqual([0, 0.2, 0.3]);
    expect(legacy.start_azimuth).toBe(90);
    expect(legacy.supports).toBe(supportsBefore);
    expect(legacy.supports[0]).toEqual(firstSupportBefore);
  });

  it('should leave a missing supports array untouched', () => {
    const section = { ...createEmptySection(), start_latitude: 1, supports: undefined } as unknown as Section;

    const result = stripLocalization(section);

    expect(result.supports).toBeUndefined();
    expect(result.start_azimuth).toBeNull();
    expect(result).not.toHaveProperty('start_latitude');
  });
});

describe('hasCompleteFootGps', () => {
  it('should be false when a support has no GPS', () => {
    expect(hasCompleteFootGps(buildSection())).toBe(false);
  });

  it('should be false without supports', () => {
    expect(hasCompleteFootGps(buildSection({ supports: [] }))).toBe(false);
  });

  it('should be true when every support has GPS', () => {
    const supports = [1, 2].map((n) => buildSupport({ footLatitude: n, footLongitude: n }));
    expect(hasCompleteFootGps(buildSection({ supports }))).toBe(true);
  });
});

describe('buildLocalizationInputs', () => {
  it('should build the task inputs with NaN/0 placeholders on the last support', () => {
    const inputs = buildLocalizationInputs(buildSection());

    expect(inputs?.startLatitude).toBe(45);
    expect(inputs?.startLongitude).toBe(3);
    expect(inputs?.startAzimuth).toBe(90);
    expect(inputs?.spanLength.slice(0, 2)).toEqual([100, 200]);
    expect(Number.isNaN(inputs?.spanLength[2])).toBe(true);
    expect(inputs?.lineAngle).toEqual([5, 10, 0]);
  });

  it('should return null when the start GPS is missing', () => {
    const section = buildSection();
    section.supports[0] = { ...section.supports[0], footLatitude: null };
    expect(buildLocalizationInputs(section)).toBeNull();
  });

  it('should return null when the start azimuth is missing', () => {
    expect(buildLocalizationInputs(buildSection({ start_azimuth: null }))).toBeNull();
  });

  it('should return null when a span geometry is incomplete', () => {
    const section = buildSection();
    section.supports[1] = { ...section.supports[1], spanLength: null };
    expect(buildLocalizationInputs(section)).toBeNull();
  });

  it('should return null without supports', () => {
    expect(buildLocalizationInputs(buildSection({ supports: [] }))).toBeNull();
  });
});

describe('applyLocalization', () => {
  it('should set foot GPS and spanAzimut, null for the last support', () => {
    const result = applyLocalization([buildSupport(), buildSupport()], {
      latitude: [1, 2],
      longitude: [3, 4],
      azimuth: [90]
    });

    expect(result.map((s) => [s.footLatitude, s.footLongitude, s.spanAzimut])).toEqual([
      [1, 3, 90],
      [2, 4, null]
    ]);
  });
});

describe('clearDerivedLocalization', () => {
  it('should clear every derived foot GPS and spanAzimut but keep the start GPS', () => {
    const supports = [1, 2, 3].map((n) => buildSupport({ footLatitude: n, footLongitude: n, spanAzimut: n }));
    const result = clearDerivedLocalization(buildSection({ supports }));

    expect(result.supports.map((s) => [s.footLatitude, s.footLongitude, s.spanAzimut])).toEqual([
      [1, 1, null],
      [null, null, null],
      [null, null, null]
    ]);
    expect(supports[1].footLatitude).toBe(2);
  });
});

describe('hasGeometryChanged', () => {
  it('should be true without previous version', () => {
    expect(hasGeometryChanged(undefined, buildSection())).toBe(true);
  });

  it('should be false for an identical geometry', () => {
    expect(hasGeometryChanged(buildSection(), buildSection())).toBe(false);
  });

  it('should ignore unrelated changes', () => {
    const previous = buildSection();
    expect(hasGeometryChanged(previous, { ...previous, name: 'renamed' })).toBe(false);
  });

  it('should detect a span length change', () => {
    const next = buildSection();
    next.supports[0] = { ...next.supports[0], spanLength: 101 };
    expect(hasGeometryChanged(buildSection(), next)).toBe(true);
  });

  it('should detect a span angle change', () => {
    const next = buildSection();
    next.supports[1] = { ...next.supports[1], spanAngle: 11 };
    expect(hasGeometryChanged(buildSection(), next)).toBe(true);
  });

  it('should detect support order / uuid changes', () => {
    const previous = buildSection();
    const next = { ...previous, supports: [...previous.supports].reverse() };
    expect(hasGeometryChanged(previous, next)).toBe(true);
    expect(hasGeometryChanged(previous, { ...previous, supports: previous.supports.slice(0, 2) })).toBe(true);
  });

  it('should detect start GPS and start azimuth changes', () => {
    const previous = buildSection();
    expect(hasGeometryChanged(previous, withStartGps(previous, { latitude: 46, longitude: 3 }))).toBe(true);
    expect(hasGeometryChanged(previous, { ...previous, start_azimuth: 91 })).toBe(true);
  });
});

describe('applySpanAzimuths', () => {
  it('should set spanAzimut from the computed azimuths and leave the last support untouched', () => {
    const supports = [
      buildSupport({ spanAzimut: 10 }),
      buildSupport({ spanAzimut: 20 }),
      buildSupport({ spanAzimut: 30 })
    ];

    const result = applySpanAzimuths(supports, [90, 180]);

    expect(result.map((s) => s.spanAzimut)).toEqual([90, 180, 30]);
    expect(supports[0].spanAzimut).toBe(10);
  });
});

describe('toPositionErrorMeters', () => {
  it('should keep finite values and map NaN and Infinity to null', () => {
    expect(toPositionErrorMeters([0, 0.5, NaN, Infinity, -Infinity])).toEqual([0, 0.5, null, null, null]);
  });
});

describe('computeSpanAzimuthErrors', () => {
  it('should return the absolute gap per support, null when a value is missing', () => {
    const before = [10, 20, null].map((spanAzimut) => buildSupport({ spanAzimut }));
    const after = [10.5, null, 5].map((spanAzimut) => buildSupport({ spanAzimut }));

    expect(computeSpanAzimuthErrors(before, after)).toEqual([0.5, null, null]);
  });

  it('should wrap the gap around north', () => {
    const errors = computeSpanAzimuthErrors([buildSupport({ spanAzimut: 359 })], [buildSupport({ spanAzimut: 1 })]);
    expect(errors[0]).toBeCloseTo(2);
  });

  it('should return null when the other list is shorter', () => {
    expect(computeSpanAzimuthErrors([buildSupport({ spanAzimut: 1 })], [])).toEqual([null]);
  });
});

describe('normalizeAzimuth', () => {
  it('should keep azimuths already in ]-180, 180]', () => {
    expect(normalizeAzimuth(0)).toBe(0);
    expect(normalizeAzimuth(90)).toBe(90);
    expect(normalizeAzimuth(-90)).toBe(-90);
    expect(normalizeAzimuth(180)).toBe(180);
  });

  it('should wrap azimuths above 180 into the negative range', () => {
    expect(normalizeAzimuth(190)).toBeCloseTo(-170, 10);
    expect(normalizeAzimuth(360)).toBe(0);
    expect(normalizeAzimuth(725)).toBeCloseTo(5, 10);
  });

  it('should wrap azimuths below -180 into the positive range', () => {
    expect(normalizeAzimuth(-190)).toBeCloseTo(170, 10);
    expect(normalizeAzimuth(-180)).toBe(180);
    expect(normalizeAzimuth(-360)).toBe(0);
  });
});
