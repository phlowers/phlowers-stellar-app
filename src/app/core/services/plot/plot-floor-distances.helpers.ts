import { Section } from '@shared/domain';
import { Distance, GetSectionOutput, ObstacleOutput } from '@services/worker_python/tasks/types';
import { computeMissingFloorDistances } from '@shared/domain/floor/floor-form.helpers';

/**
 * Completes the engine's distances with the floor points it skipped — always a floor's first and
 * last points, which sit on the supports — so selecting them still shows a vertical distance.
 * Shared by the studio plot (`PlotService`) and the studio snapshots (`StudioSnapshotService`).
 * See `computeMissingFloorDistances`.
 */
export const withFloorFallbackDistances = (
  distances: Distance[],
  obstacles: ObstacleOutput['obstacles'],
  litData: GetSectionOutput | null,
  section: Section | null | undefined
): Distance[] => {
  const floors = section?.floors ?? [];
  if (!floors.length || !litData) {
    return distances;
  }
  const completed = [...distances];
  for (const floor of floors) {
    const floorPoints = obstacles.find((obstacle) => obstacle.uuid === floor.uuid)?.points;
    const supportIndex = section?.supports?.findIndex((support) => support.uuid === floor.supportUuid) ?? -1;
    const cablePoints = litData.coords?.spans?.[supportIndex];
    if (!floorPoints || !cablePoints) {
      continue;
    }
    const index = completed.findIndex((distance) => distance.obstacleUuid === floor.uuid);
    const measuredPoints = index >= 0 ? completed[index].points : [];
    const missing = computeMissingFloorDistances(
      floorPoints,
      cablePoints,
      new Set(measuredPoints.map((point) => point.pointIndex))
    );
    if (!missing.length) {
      continue;
    }
    const points = [...measuredPoints, ...missing].sort((a, b) => a.pointIndex - b.pointIndex);
    if (index >= 0) {
      completed[index] = { ...completed[index], points };
    } else {
      completed.push({ obstacleUuid: floor.uuid, points });
    }
  }
  return completed;
};
