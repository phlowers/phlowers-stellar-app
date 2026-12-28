import { describe, expect, it } from 'vitest';
import { Section } from '@shared/domain';
import { Distance, GetSectionOutput } from '@services/worker_python/tasks/types';
import { withFloorFallbackDistances } from './plot-floor-distances.helpers';

const section = {
  supports: [{ uuid: 'sup-1' }, { uuid: 'sup-2' }],
  floors: [{ uuid: 'floor-1', supportUuid: 'sup-1' }]
} as unknown as Section;

const litData = {
  coords: {
    spans: [
      [
        [0, 0, 10],
        [50, 0, 8],
        [100, 0, 10]
      ]
    ]
  }
} as unknown as GetSectionOutput;

const obstacles = [
  {
    uuid: 'floor-1',
    points: [
      [0, 0, 0],
      [50, 0, 0],
      [100, 0, 0]
    ]
  }
] as never;

describe('withFloorFallbackDistances', () => {
  it('should return the distances untouched without floors or output', () => {
    const distances: Distance[] = [];
    expect(withFloorFallbackDistances(distances, obstacles, litData, { supports: [], floors: [] } as never)).toBe(
      distances
    );
    expect(withFloorFallbackDistances(distances, obstacles, null, section)).toBe(distances);
    expect(withFloorFallbackDistances(distances, obstacles, litData, null)).toBe(distances);
  });

  it('should add the floor points the engine skipped, keeping the measured ones, sorted by index', () => {
    const measured: Distance = {
      obstacleUuid: 'floor-1',
      points: [{ pointIndex: 1 }]
    } as unknown as Distance;
    const [result] = withFloorFallbackDistances([measured], obstacles, litData, section);
    expect(result.obstacleUuid).toBe('floor-1');
    expect(result.points.map((point) => point.pointIndex)).toEqual([0, 1, 2]);
    expect(result.points[1]).toBe(measured.points[0]);
  });

  it('should create the floor entry when the engine returned none', () => {
    const result = withFloorFallbackDistances([], obstacles, litData, section);
    expect(result).toHaveLength(1);
    expect(result[0].points.map((point) => point.pointIndex)).toEqual([0, 1, 2]);
  });
});
