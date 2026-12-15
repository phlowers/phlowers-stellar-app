import { FormControl, Validators } from '@angular/forms';
import { buildCableSpanManipDistanceInputs, CableSpanManipDistanceControls } from './cable-span-manip.helpers';

function createControls(overrides: Partial<Record<keyof CableSpanManipDistanceControls, unknown>> = {}) {
  const values = {
    referenceSupport: 'LEFT',
    distanceToRefSupport: 10,
    longitudinalDistance: 20,
    lateralDistance: 3,
    altitude: 4,
    ...overrides
  };
  return {
    referenceSupport: new FormControl(values.referenceSupport, Validators.required),
    distanceToRefSupport: new FormControl(values.distanceToRefSupport, Validators.required),
    longitudinalDistance: new FormControl(values.longitudinalDistance),
    lateralDistance: new FormControl(values.lateralDistance, Validators.required),
    altitude: new FormControl(values.altitude, Validators.required)
  } as unknown as CableSpanManipDistanceControls;
}

describe('buildCableSpanManipDistanceInputs', () => {
  it('should build the inputs from the span index and the control values', () => {
    expect(buildCableSpanManipDistanceInputs(2, createControls())).toEqual({
      spanIndex: 2,
      referenceSupport: 'LEFT',
      distanceToRefSupport: 10,
      longitudinalDistance: 20,
      lateralDistance: 3,
      altitude: 4
    });
  });

  it('should accept zero values', () => {
    const inputs = buildCableSpanManipDistanceInputs(
      0,
      createControls({ distanceToRefSupport: 0, longitudinalDistance: 0, lateralDistance: 0, altitude: 0 })
    );

    expect(inputs).toMatchObject({ distanceToRefSupport: 0, longitudinalDistance: 0, lateralDistance: 0, altitude: 0 });
  });

  it('should return null when the span is unknown', () => {
    expect(buildCableSpanManipDistanceInputs(-1, createControls())).toBeNull();
  });

  it.each(['referenceSupport', 'distanceToRefSupport', 'longitudinalDistance', 'lateralDistance', 'altitude'] as const)(
    'should return null when %s is empty',
    (name) => {
      expect(buildCableSpanManipDistanceInputs(0, createControls({ [name]: null }))).toBeNull();
    }
  );

  it('should return null when a control is invalid', () => {
    const controls = createControls();
    controls.altitude.setValidators(Validators.max(1));
    controls.altitude.updateValueAndValidity();

    expect(buildCableSpanManipDistanceInputs(0, controls)).toBeNull();
  });
});
