/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { describe, expect, it } from 'vitest';
import { AspectRatio } from '@shared/types/plot.types';
import { normalizeAspectRatio } from './plot-options.utils';

/** Synthetic extents (2600 × 60 × 100) normalised like the engine does: longest side = 1. */
const ENGINE_BASE: AspectRatio = { x: 1, y: 60 / 2600, z: 100 / 2600 };
const UNIT = { x: 1, y: 1, z: 1 };

const engineRatio = (scale: { x: number; y: number; z: number }): AspectRatio => ({
  x: ENGINE_BASE.x * scale.x,
  y: ENGINE_BASE.y * scale.y,
  z: ENGINE_BASE.z * scale.z
});
const volume = ({ x, y, z }: AspectRatio): number => x * y * z;

describe('normalizeAspectRatio', () => {
  it('gives the "Auto" box (data proportions at unit volume) for the uniform scale', () => {
    const result = normalizeAspectRatio(engineRatio(UNIT), UNIT);

    expect(volume(result)).toBeCloseTo(1, 10);
    // Same proportions as the engine ratio, which are those of the data
    expect(result.y / result.x).toBeCloseTo(ENGINE_BASE.y / ENGINE_BASE.x, 10);
    expect(result.z / result.x).toBeCloseTo(ENGINE_BASE.z / ENGINE_BASE.x, 10);
    // Reference values measured on Plotly's `aspectmode: 'data'` for the same extents
    expect(result.x).toBeCloseTo(10.4056, 3);
    expect(result.y).toBeCloseTo(0.2401, 3);
    expect(result.z).toBeCloseTo(0.4002, 3);
  });

  it.each([
    ['reduced in x', { x: 0.2, y: 1, z: 1 }],
    ['reduced in z', { x: 1, y: 1, z: 0.5 }]
  ])('equals the "Auto" box times the scaling factors when %s', (_label, scale) => {
    const auto = normalizeAspectRatio(engineRatio(UNIT), UNIT);

    const result = normalizeAspectRatio(engineRatio(scale), scale);

    expect(result.x).toBeCloseTo(auto.x * scale.x, 10);
    expect(result.y).toBeCloseTo(auto.y * scale.y, 10);
    expect(result.z).toBeCloseTo(auto.z * scale.z, 10);
  });

  it('keeps the ratio between axes given by the scaling factors', () => {
    const scale = { x: 1, y: 2, z: 4 };
    const engine = engineRatio(scale);

    const result = normalizeAspectRatio(engine, scale);

    expect(result.y / result.x).toBeCloseTo(engine.y / engine.x, 10);
    expect(result.z / result.x).toBeCloseTo(engine.z / engine.x, 10);
  });

  it.each([
    ['a null ratio component', { x: 1, y: 0, z: 0.5 }, UNIT],
    ['a non finite ratio component', { x: Number.NaN, y: 1, z: 0.5 }, UNIT],
    ['a negative ratio component', { x: 1, y: -1, z: 0.5 }, UNIT],
    ['a null scaling factor', { x: 1, y: 1, z: 0.5 }, { x: 1, y: 0, z: 1 }],
    ['a non finite scaling factor', { x: 1, y: 1, z: 0.5 }, { x: Number.POSITIVE_INFINITY, y: 1, z: 1 }]
  ])('returns the ratio unchanged with %s', (_label, ratio, scale) => {
    expect(normalizeAspectRatio(ratio, scale)).toBe(ratio);
  });
});
