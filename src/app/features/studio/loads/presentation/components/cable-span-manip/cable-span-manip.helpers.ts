import { SpanManipDistanceInputs } from '@services/worker_python/tasks/types';
import { CableSpanManipFormControls } from './cable-span-manip.interfaces';

/** Form controls read by the "distance between points" calculation. */
export type CableSpanManipDistanceControls = Pick<
  CableSpanManipFormControls,
  'referenceSupport' | 'distanceToRefSupport' | 'longitudinalDistance' | 'lateralDistance' | 'altitude'
>;

/**
 * Builds the inputs of the "distance between points" calculation.
 * @param spanIndex Index of the manipulated span (negative when no span is selected).
 * @param controls Form controls holding the fixed point and the manipulated point position.
 * @returns The inputs, or `null` when the span is unknown or a required control is empty or invalid.
 */
export function buildCableSpanManipDistanceInputs(
  spanIndex: number,
  controls: CableSpanManipDistanceControls
): SpanManipDistanceInputs | null {
  const { referenceSupport, distanceToRefSupport, longitudinalDistance, lateralDistance, altitude } = controls;
  if (spanIndex < 0) return null;
  if (
    [referenceSupport, distanceToRefSupport, longitudinalDistance, lateralDistance, altitude].some((c) => c.invalid)
  ) {
    return null;
  }
  if (
    referenceSupport.value === null ||
    distanceToRefSupport.value === null ||
    longitudinalDistance.value === null ||
    lateralDistance.value === null ||
    altitude.value === null
  ) {
    return null;
  }
  return {
    spanIndex,
    referenceSupport: referenceSupport.value,
    distanceToRefSupport: distanceToRefSupport.value,
    longitudinalDistance: longitudinalDistance.value,
    lateralDistance: lateralDistance.value,
    altitude: altitude.value
  };
}
