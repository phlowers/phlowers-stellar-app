import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentRef } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import { TemperatureCalculationComponent } from './temperature-calculation.component';
import { createTestMeasureData } from '@features/studio/field-measuring/presentation/helpers';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { NotificationService } from '@services/notification/notification.service';
import { PythonErrorCode, Task, TaskError, TaskOutputs } from '@services/worker_python/tasks/types';
import { PythonDiagnostic } from '@services/worker_python/tasks/python-diagnostic.interfaces';
import { SkyCover } from '@shared/domain';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { TRANSIT_BOUNDS } from '@features/studio/field-measuring/presentation/constants';
import { MEASURED_SOLAR_FLUX_BOUNDS } from '@shared/domain/helpers/field-measure.constantes';

const WIND_DIRECTION_OPTIONS = [
  { label: 'North', value: 'North' },
  { label: 'North-North-East', value: 'North-North-East' },
  { label: 'North-East', value: 'North-East' },
  { label: 'East-North-East', value: 'East-North-East' },
  { label: 'East', value: 'East' },
  { label: 'East-South-East', value: 'East-South-East' },
  { label: 'South-East', value: 'South-East' },
  { label: 'South-South-East', value: 'South-South-East' },
  { label: 'South', value: 'South' },
  { label: 'South-South-West', value: 'South-South-West' },
  { label: 'South-West', value: 'South-West' },
  { label: 'West-South-West', value: 'West-South-West' },
  { label: 'West', value: 'West' },
  { label: 'West-North-West', value: 'West-North-West' },
  { label: 'North-West', value: 'North-West' },
  { label: 'North-North-West', value: 'North-North-West' }
];

const SKY_COVER_OPTIONS = [
  { label: 'N0', value: 'N0' },
  { label: 'N1', value: 'N1' },
  { label: 'N2', value: 'N2' },
  { label: 'N3', value: 'N3' },
  { label: 'N4', value: 'N4' },
  { label: 'N5', value: 'N5' },
  { label: 'N6', value: 'N6' },
  { label: 'N7', value: 'N7' },
  { label: 'N8', value: 'N8' }
];

describe('TemperatureCalculationComponent', () => {
  let component: TemperatureCalculationComponent;
  let fixture: ComponentFixture<TemperatureCalculationComponent>;
  let componentRef: ComponentRef<TemperatureCalculationComponent>;
  let workerPythonServiceMock: vi.Mocked<WorkerPythonService>;
  let notificationServiceMock: vi.Mocked<NotificationService>;
  let workerReadySubject: BehaviorSubject<boolean>;

  beforeEach(async () => {
    workerReadySubject = new BehaviorSubject<boolean>(false);

    workerPythonServiceMock = {
      runTask: vi.fn(),
      ready$: workerReadySubject.asObservable()
    } as unknown as vi.Mocked<WorkerPythonService>;

    notificationServiceMock = {
      error: vi.fn()
    } as unknown as vi.Mocked<NotificationService>;

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'shared.python-errors.solver-error': 'A solver error occurred.',
              'shared.python-errors.suspected-chain-reversal':
                'The insulator chain is suspected to have reversed (above horizontal position).',
              'shared.python-errors.convergence-error': 'The solver failed to converge.',
              'shared.python-errors.shape-error': 'A shape mismatch was detected in arrays.',
              'shared.python-errors.data-warning': 'A data-related warning was raised.',
              'shared.python-errors.balance-engine-warning': 'A balance engine warning was raised.',
              'shared.python-errors.rts-data-not-available':
                'RTS catalog data (rts_cable, rts_layer_*) is missing or contains NaN values.',
              'shared.python-errors.no-intersection-plane-warning':
                'The object position imposes a distance plane that does not intersect the cable.',
              'shared.python-errors.no-intersection-plane-for-distance-error':
                'No intersection plane was found for the distance calculation.',
              'shared.python-errors.measurement-data-not-available': 'Measurement data is not available.',
              'shared.python-errors.uncertainty-not-available': 'Uncertainty data is not available.',
              'shared.python-errors.invalid-manipulation-index': 'The manipulation index provided is invalid.',
              'shared.python-errors.invalid-manipulation-keys': 'The manipulation keys provided are invalid.',
              'shared.python-errors.invalid-manipulation-range': 'The manipulation range provided is invalid.',
              'shared.python-errors.support-out-of-range-error': 'The support is out of the valid range.',
              'shared.python-errors.generated-points-none-error': 'No generated points were found after computation.',
              'shared.python-errors.night-time-error':
                'Sky cover cannot be estimated because the provided time is during the night.',
              'common.auto-label': 'Auto',
              'field-measuring.shared.cable-temperature-label': 'Cable temperature',
              'common.calculate': 'Calculate',
              'common.results': 'Results:',
              'field-measuring.shared.sky-cover-label': 'Sky cover',
              'common.uncertainty-cable-temperature-label': ' Uncertainty cable temperature ',
              'field-measuring.shared.wind-direction-label': 'Wind direction',
              'field-measuring.shared.wind-speed-label': 'Wind speed',
              'field-measuring.temperature-calculation.ambient-temperature-label': 'Ambient temperature (\u00b0C)',
              'field-measuring.temperature-calculation.beam-solar-radiation-label': 'Beam solar radiation',
              'common.cable-name-label': 'Cable name',
              'field-measuring.temperature-calculation.computing-wind-incidence-aria-label': 'Computing wind incidence',
              'field-measuring.temperature-calculation.diffuse-plus-beam-label': 'Diffuse + beam solar radiation',
              'field-measuring.temperature-calculation.diffuse-solar-radiation-label': 'Diffuse solar radiation',
              'field-measuring.temperature-calculation.error-message':
                'An error occurred while calculating the temperature',
              'field-measuring.temperature-calculation.mandatory-msg':
                'All fields are mandatory for temperature calculation.',
              'field-measuring.temperature-calculation.max-transit-value': 'Maximum transit value:',
              'field-measuring.temperature-calculation.measured-solar-flux-label':
                ' Measured diffuse + beam solar radiation (not required) ',
              'field-measuring.temperature-calculation.min-transit-value': 'Minimum transit value:',
              'field-measuring.temperature-calculation.missing-inputs-warning':
                ' Wind direction and azimuth are required. ',
              'field-measuring.temperature-calculation.perpendicular-option': 'Perpendicular',
              'field-measuring.temperature-calculation.sky-cover-estimation-error':
                'Sky cover could not be estimated from the provided inputs. Please check the values and try again.',
              'field-measuring.temperature-calculation.solar-flux-on-cable-label': 'Solar flux on the cable',
              'field-measuring.temperature-calculation.solar-flux-title': 'Solar flux :',
              'field-measuring.temperature-calculation.transit-label': 'Transit',
              'field-measuring.temperature-calculation.wind-incidence-label': 'Wind incidence (degrees)',
              'field-measuring.temperature-calculation.wont-be-used-note': "It won't be used in the calculation."
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        TemperatureCalculationComponent
      ],
      providers: [
        { provide: WorkerPythonService, useValue: workerPythonServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TemperatureCalculationComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    componentRef.setInput('windDirectionOptions', WIND_DIRECTION_OPTIONS);
    componentRef.setInput('skyCoverOptions', SKY_COVER_OPTIONS);
    componentRef.setInput('measureData', createTestMeasureData());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form fields from measureData', () => {
    const data = component.measureData();
    expect(data.cableName).toBe('ASTER600');
    expect(data.transit).toBeNull();
    expect(data.windIncidenceMode).toBe('auto');
  });

  it('should update measureData when form values change', () => {
    component.updateField('ambientTemperature', 25);
    component.updateField('windSpeed', 10);
    component.updateField('longitude', 2.3522);

    const data = component.measureData();
    expect(data.ambientTemperature).toBe(25);
    expect(data.windSpeed).toBe(10);
    expect(data.longitude).toBe(2.3522);
  });

  describe('isTransitOutOfBounds', () => {
    it('should return false when transit is null', () => {
      component.updateField('transit', null);
      expect(component.isTransitOutOfBounds()).toBe(false);
    });

    it('should return false when transit is at minimum boundary', () => {
      component.updateField('transit', TRANSIT_BOUNDS.min);
      expect(component.isTransitOutOfBounds()).toBe(false);
    });

    it('should return false when transit is at maximum boundary', () => {
      component.updateField('transit', TRANSIT_BOUNDS.max);
      expect(component.isTransitOutOfBounds()).toBe(false);
    });

    it('should return false when transit is within range', () => {
      component.updateField('transit', 2000);
      expect(component.isTransitOutOfBounds()).toBe(false);
    });

    it('should return true when transit is below minimum', () => {
      component.updateField('transit', TRANSIT_BOUNDS.min - 1);
      expect(component.isTransitOutOfBounds()).toBe(true);
    });

    it('should return true when transit is above maximum', () => {
      component.updateField('transit', TRANSIT_BOUNDS.max + 1);
      expect(component.isTransitOutOfBounds()).toBe(true);
    });
  });

  describe('isMeasuredSolarFluxOutOfBounds', () => {
    it('should return false when measured solar flux is null', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', null);
      expect(component.isMeasuredSolarFluxOutOfBounds()).toBe(false);
    });

    it('should return false when measured solar flux is at minimum boundary', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', MEASURED_SOLAR_FLUX_BOUNDS.min);
      expect(component.isMeasuredSolarFluxOutOfBounds()).toBe(false);
    });

    it('should return false when measured solar flux is at maximum boundary', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', MEASURED_SOLAR_FLUX_BOUNDS.max);
      expect(component.isMeasuredSolarFluxOutOfBounds()).toBe(false);
    });

    it('should return true when measured solar flux is below minimum', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', MEASURED_SOLAR_FLUX_BOUNDS.min - 1);
      expect(component.isMeasuredSolarFluxOutOfBounds()).toBe(true);
    });

    it('should return true when measured solar flux is above maximum', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', MEASURED_SOLAR_FLUX_BOUNDS.max + 1);
      expect(component.isMeasuredSolarFluxOutOfBounds()).toBe(true);
    });
  });

  describe('isFormValid', () => {
    beforeEach(() => {
      component.updateField('cableName', 'ASTER600');
      component.updateField('skyCover', SkyCover.N5);
      component.updateField('transit', 1000);
    });

    it('should return true when all required fields are set and transit is in range', () => {
      expect(component.isFormValid()).toBe(true);
    });

    it('should return false when measured solar flux is out of bounds', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', MEASURED_SOLAR_FLUX_BOUNDS.max + 1);
      expect(component.isFormValid()).toBe(false);
    });

    it('should return false when transit is null', () => {
      component.updateField('transit', null);
      expect(component.isFormValid()).toBe(false);
    });

    it('should return false when transit is below minimum', () => {
      component.updateField('transit', TRANSIT_BOUNDS.min - 1);
      expect(component.isFormValid()).toBe(false);
    });

    it('should return false when transit is above maximum', () => {
      component.updateField('transit', TRANSIT_BOUNDS.max + 1);
      expect(component.isFormValid()).toBe(false);
    });

    it('should return false when cableName is null', () => {
      component.updateField('cableName', null);
      expect(component.isFormValid()).toBe(false);
    });

    it('should return false when skyCover is null', () => {
      component.updateField('skyCover', null);
      expect(component.isFormValid()).toBe(false);
    });
  });

  describe('canEstimateSkyCover', () => {
    beforeEach(() => {
      component.updateField('longitude', 2.3522);
      component.updateField('latitude', 48.8566);
      component.updateField('date', new Date('2026-07-23'));
      component.updateField('time', new Date('2026-07-23T12:00:00'));
      component.updateField('measuredDiffusedPlusDirectSolarFlux', 800);
      workerReadySubject.next(true);
    });

    it('should return true when the worker is ready and all required fields are set', () => {
      expect(component.canEstimateSkyCover()).toBe(true);
    });

    it('should return false when the worker is not ready', () => {
      workerReadySubject.next(false);
      expect(component.canEstimateSkyCover()).toBe(false);
    });

    it('should return false when longitude is null', () => {
      component.updateField('longitude', null);
      expect(component.canEstimateSkyCover()).toBe(false);
    });

    it('should return false when latitude is null', () => {
      component.updateField('latitude', null);
      expect(component.canEstimateSkyCover()).toBe(false);
    });

    it('should return false when date is null', () => {
      component.updateField('date', null);
      expect(component.canEstimateSkyCover()).toBe(false);
    });

    it('should return false when time is null', () => {
      component.updateField('time', null);
      expect(component.canEstimateSkyCover()).toBe(false);
    });

    it('should return false when measuredDiffusedPlusDirectSolarFlux is null', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', null);
      expect(component.canEstimateSkyCover()).toBe(false);
    });

    it('should return false when measuredDiffusedPlusDirectSolarFlux is out of bounds', () => {
      component.updateField('measuredDiffusedPlusDirectSolarFlux', MEASURED_SOLAR_FLUX_BOUNDS.max + 1);
      expect(component.canEstimateSkyCover()).toBe(false);
    });
  });

  describe('isCalculating signal', () => {
    it('should start as false', () => {
      expect(component.isCalculating()).toBe(false);
    });

    it('should be true during calculation and false after', async () => {
      let resolveTask!: (value: {
        result: TaskOutputs[Task.temperatureCalculation];
        error: TaskError | null;
        diagnostics: PythonDiagnostic[];
      }) => void;
      workerPythonServiceMock.runTask.mockReturnValueOnce(
        new Promise((res) => {
          resolveTask = res;
        })
      );

      component.updateField('cableName', 'ASTER600');
      component.updateField('transit', 1000);
      component.updateField('skyCover', SkyCover.N5);

      const calcPromise = component.calculateTemperature();
      expect(component.isCalculating()).toBe(true);

      resolveTask({
        result: { cableSolarFlux: 0, cableTemperature: 0, cableTemperatureUncertainty: 0 },
        error: null,
        diagnostics: []
      });
      await calcPromise;

      expect(component.isCalculating()).toBe(false);
    });

    it('should reset to false even when calculation throws', async () => {
      workerPythonServiceMock.runTask.mockRejectedValue(new Error('unexpected'));

      component.updateField('cableName', 'ASTER600');
      component.updateField('transit', 1000);
      component.updateField('skyCover', SkyCover.N5);

      await expect(component.calculateTemperature()).rejects.toThrow('unexpected');
      expect(component.isCalculating()).toBe(false);
    });
  });

  describe('isEstimatingSkyCover signal', () => {
    beforeEach(() => {
      component.updateField('longitude', 2.3522);
      component.updateField('latitude', 48.8566);
      component.updateField('date', new Date('2026-07-23'));
      component.updateField('time', new Date('2026-07-23T12:00:00'));
      component.updateField('measuredDiffusedPlusDirectSolarFlux', 800);
    });

    it('should start as false', () => {
      expect(component.isEstimatingSkyCover()).toBe(false);
    });

    it('should be true during estimation and false after', async () => {
      let resolveTask!: (value: {
        result: TaskOutputs[Task.estimateSkyCover];
        error: TaskError | null;
        diagnostics: PythonDiagnostic[];
      }) => void;
      workerPythonServiceMock.runTask.mockReturnValueOnce(
        new Promise((res) => {
          resolveTask = res;
        })
      );

      const estimatePromise = component.estimateSkyCover();
      expect(component.isEstimatingSkyCover()).toBe(true);

      resolveTask({ result: { skyCover: SkyCover.N3 }, error: null, diagnostics: [] });
      await estimatePromise;

      expect(component.isEstimatingSkyCover()).toBe(false);
    });

    it('should reset to false even when the task returns an error', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: undefined as unknown as TaskOutputs[Task.estimateSkyCover],
        error: TaskError.CALCULATION_ERROR,
        diagnostics: []
      });

      await component.estimateSkyCover();

      expect(component.isEstimatingSkyCover()).toBe(false);
    });

    it('should reset to false even when estimation throws', async () => {
      workerPythonServiceMock.runTask.mockRejectedValue(new Error('unexpected'));

      await expect(component.estimateSkyCover()).rejects.toThrow('unexpected');
      expect(component.isEstimatingSkyCover()).toBe(false);
    });
  });

  it('should calculate temperature and show results rounded to 1 decimal', async () => {
    const mockResult = {
      cableSolarFlux: 123,
      cableTemperature: 123.59,
      cableTemperatureUncertainty: 5.59
    };

    workerPythonServiceMock.runTask.mockResolvedValue({
      result: mockResult,
      error: null,
      diagnostics: []
    });

    // Set all required fields
    component.updateField('cableName', 'ASTER600');
    component.updateField('ambientTemperature', 20);
    component.updateField('longitude', 2.3522);
    component.updateField('latitude', 48.8566);
    component.updateField('transit', 1);
    component.updateField('azimuth', 90);
    component.updateField('windSpeed', 5);
    component.updateField('windDirection', 'North');
    component.updateField('skyCover', SkyCover.N5);

    expect(component.measureData().outputs.cableTemperature).toBe(null);
    expect(component.temperatureCalculationError()).toBe(false);

    await component.calculateTemperature();
    fixture.detectChanges();

    expect(component.temperatureCalculationError()).toBe(false);
    const temperatureText = fixture.nativeElement.querySelector(
      '[data-testid="cable-temperature-result"]'
    )?.textContent;
    const uncertaintyText = fixture.nativeElement.querySelector(
      '[data-testid="cable-temperature-uncertainty-result"]'
    )?.textContent;
    expect(temperatureText).toContain('123.6');
    expect(temperatureText).not.toContain('123.5');
    expect(uncertaintyText).toContain('5.6');
    expect(uncertaintyText).not.toContain('5.5');
  });

  describe('estimateSkyCover', () => {
    beforeEach(() => {
      component.updateField('longitude', 2.3522);
      component.updateField('latitude', 48.8566);
      component.updateField('date', new Date('2026-07-23'));
      component.updateField('time', new Date('2026-07-23T12:00:00'));
      component.updateField('measuredDiffusedPlusDirectSolarFlux', 800);
      component.updateField('skyCover', null);
    });

    it('should update skyCover from the task result on success', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: { skyCover: SkyCover.N3 },
        error: null,
        diagnostics: []
      });

      await component.estimateSkyCover();

      expect(component.measureData().skyCover).toBe(SkyCover.N3);
      expect(notificationServiceMock.error).not.toHaveBeenCalled();
    });

    it('should show an error notification and not update skyCover when the task returns an error', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: undefined as unknown as TaskOutputs[Task.estimateSkyCover],
        error: TaskError.CALCULATION_ERROR,
        diagnostics: []
      });

      await component.estimateSkyCover();

      expect(notificationServiceMock.error).toHaveBeenCalledTimes(1);
      expect(component.measureData().skyCover).toBeNull();
    });

    it('should show the specific message when the task reports a NightTimeError diagnostic', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: undefined as unknown as TaskOutputs[Task.estimateSkyCover],
        error: TaskError.CALCULATION_ERROR,
        diagnostics: [
          {
            code: PythonErrorCode.NightTimeError,
            severity: 'error',
            origin: 'exception',
            rawText: 'NightTimeError: Cannot compute sky cover if input time is during the night'
          }
        ]
      });

      await component.estimateSkyCover();

      expect(notificationServiceMock.error).toHaveBeenCalledWith(
        'Sky cover cannot be estimated because the provided time is during the night.'
      );
      expect(component.measureData().skyCover).toBeNull();
    });

    it('should show an error notification when the task returns no result', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: undefined as unknown as TaskOutputs[Task.estimateSkyCover],
        error: null,
        diagnostics: []
      });

      await component.estimateSkyCover();

      expect(notificationServiceMock.error).toHaveBeenCalledTimes(1);
      expect(component.measureData().skyCover).toBeNull();
    });
  });

  describe('HTML rendering', () => {
    const getByTestId = (testId: string): HTMLElement | null =>
      fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

    it('should render transit-input', () => {
      const el = getByTestId('transit-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render wind-incidence-mode-selector', () => {
      expect(getByTestId('wind-incidence-mode-selector')).toBeTruthy();
    });

    it('should render sky-cover-select', () => {
      expect(getByTestId('sky-cover-select')).toBeTruthy();
    });

    it('should render measured-solar-flux-input', () => {
      const el = getByTestId('measured-solar-flux-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render calculate-temperature-btn', () => {
      const el = getByTestId('calculate-temperature-btn');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('BUTTON');
    });

    it('should render estimate-sky-cover-btn', () => {
      const el = getByTestId('estimate-sky-cover-btn');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('BUTTON');
    });

    describe('estimate sky cover button', () => {
      const makeEstimable = () => {
        componentRef.setInput(
          'measureData',
          createTestMeasureData({
            longitude: 2.3522,
            latitude: 48.8566,
            date: new Date('2026-07-23'),
            time: new Date('2026-07-23T12:00:00'),
            measuredDiffusedPlusDirectSolarFlux: 800
          })
        );
        workerReadySubject.next(true);
        fixture.detectChanges();
      };

      it('should be disabled when canEstimateSkyCover is false', () => {
        const btn = getByTestId('estimate-sky-cover-btn') as HTMLButtonElement;
        expect(component.canEstimateSkyCover()).toBe(false);
        expect(btn.disabled).toBe(true);
      });

      it('should be enabled when canEstimateSkyCover is true', () => {
        makeEstimable();
        const btn = getByTestId('estimate-sky-cover-btn') as HTMLButtonElement;
        expect(component.canEstimateSkyCover()).toBe(true);
        expect(btn.disabled).toBe(false);
      });

      it('should call estimateSkyCover when clicked', () => {
        makeEstimable();
        const spy = vi.spyOn(component, 'estimateSkyCover').mockResolvedValue();
        const btn = getByTestId('estimate-sky-cover-btn') as HTMLButtonElement;

        btn.click();

        expect(spy).toHaveBeenCalledTimes(1);
      });

      it('should not call estimateSkyCover when clicked while disabled', () => {
        const spy = vi.spyOn(component, 'estimateSkyCover').mockResolvedValue();
        const btn = getByTestId('estimate-sky-cover-btn') as HTMLButtonElement;

        btn.click();

        expect(spy).not.toHaveBeenCalled();
      });

      it('should show the loading state while isEstimatingSkyCover is true', async () => {
        makeEstimable();
        let resolveTask!: (value: {
          result: TaskOutputs[Task.estimateSkyCover];
          error: TaskError | null;
          diagnostics: PythonDiagnostic[];
        }) => void;
        // Setting skyCover below also satisfies diffuseAndBeamRadiationEffect's inputs, which fires a
        // second runTask call; give it a resolved default so it doesn't hit the unmocked vi.fn().
        workerPythonServiceMock.runTask.mockResolvedValue({
          result: { diffuseRadiation: 0, beamRadiation: 0, diffusePlusBeamRadiation: 0 },
          error: null,
          diagnostics: []
        });
        workerPythonServiceMock.runTask.mockReturnValueOnce(
          new Promise((res) => {
            resolveTask = res;
          })
        );

        const estimatePromise = component.estimateSkyCover();
        fixture.detectChanges();

        const btn = getByTestId('estimate-sky-cover-btn') as HTMLButtonElement;
        expect(btn.classList.contains('app-btn-loading')).toBe(true);

        resolveTask({ result: { skyCover: SkyCover.N3 }, error: null, diagnostics: [] });
        await estimatePromise;
        await fixture.whenStable();
        fixture.detectChanges();

        expect(btn.classList.contains('app-btn-loading')).toBe(false);
      });
    });

    describe('wind incidence area', () => {
      beforeEach(() => {
        componentRef.setInput(
          'measureData',
          createTestMeasureData({ azimuth: 45, windDirection: 'North', windIncidenceMode: 'auto' })
        );
        fixture.detectChanges();
      });

      it('should show spinner when worker is not ready', () => {
        expect(getByTestId('wind-incidence-spinner')).toBeTruthy();
        expect(getByTestId('wind-incidence-value')).toBeNull();
      });

      it('should still show spinner when worker is ready but windIncidence is still null', async () => {
        let resolveTask!: (value: {
          result: { windIncidence: number };
          error: null;
          diagnostics: PythonDiagnostic[];
        }) => void;
        workerPythonServiceMock.runTask.mockReturnValueOnce(
          new Promise((res) => {
            resolveTask = res;
          })
        );

        workerReadySubject.next(true);
        fixture.detectChanges();

        // task not yet resolved — windIncidence still null
        expect(getByTestId('wind-incidence-spinner')).toBeTruthy();
        expect(getByTestId('wind-incidence-value')).toBeNull();

        resolveTask({ result: { windIncidence: 58 }, error: null, diagnostics: [] });
        await fixture.whenStable();
        fixture.detectChanges();

        expect(getByTestId('wind-incidence-spinner')).toBeNull();
        expect(getByTestId('wind-incidence-value')).toBeTruthy();
      });

      it('should show value and hide spinner when worker is ready and value is returned', async () => {
        workerPythonServiceMock.runTask.mockResolvedValue({
          result: { windIncidence: 58.00000000000001 },
          error: null,
          diagnostics: []
        });
        workerReadySubject.next(true);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(getByTestId('wind-incidence-spinner')).toBeNull();
        const valueEl = getByTestId('wind-incidence-value');
        expect(valueEl).toBeTruthy();
        expect(valueEl?.textContent).toContain('58°');
      });

      describe('missing inputs warning', () => {
        it('should show warning when windDirection is null and hide spinner and value', () => {
          componentRef.setInput(
            'measureData',
            createTestMeasureData({ azimuth: 45, windDirection: null, windIncidenceMode: 'auto' })
          );
          fixture.detectChanges();

          expect(getByTestId('wind-incidence-missing-inputs-warning')).toBeTruthy();
          expect(getByTestId('wind-incidence-spinner')).toBeNull();
          expect(getByTestId('wind-incidence-value')).toBeNull();
        });

        it('should show warning when azimuth is null and hide spinner and value', () => {
          componentRef.setInput(
            'measureData',
            createTestMeasureData({ azimuth: null, windDirection: 'North', windIncidenceMode: 'auto' })
          );
          fixture.detectChanges();

          expect(getByTestId('wind-incidence-missing-inputs-warning')).toBeTruthy();
          expect(getByTestId('wind-incidence-spinner')).toBeNull();
          expect(getByTestId('wind-incidence-value')).toBeNull();
        });

        it('should not show warning when mode is perpendicular', () => {
          componentRef.setInput(
            'measureData',
            createTestMeasureData({ azimuth: null, windDirection: null, windIncidenceMode: 'perpendicular' })
          );
          fixture.detectChanges();

          expect(getByTestId('wind-incidence-missing-inputs-warning')).toBeNull();
          expect(getByTestId('wind-incidence-perpendicular')).toBeTruthy();
          expect(getByTestId('wind-incidence-perpendicular')?.textContent).toContain('90°');
        });
      });
    });
  });

  describe('isWindIncidenceLoading', () => {
    it('should be true when worker is not ready', () => {
      expect(component.isWindIncidenceLoading()).toBe(true);
    });

    it('should be false when worker becomes ready', () => {
      workerReadySubject.next(true);
      expect(component.isWindIncidenceLoading()).toBe(false);
    });
  });

  describe('windIncidenceDisplayState', () => {
    it('should return perpendicular when mode is perpendicular', () => {
      componentRef.setInput('measureData', createTestMeasureData({ windIncidenceMode: 'perpendicular' }));
      expect(component.windIncidenceDisplayState()).toBe('perpendicular');
    });

    it('should return missing-inputs when mode is auto and windDirection is null', () => {
      componentRef.setInput(
        'measureData',
        createTestMeasureData({ windIncidenceMode: 'auto', azimuth: 45, windDirection: null })
      );
      expect(component.windIncidenceDisplayState()).toBe('missing-inputs');
    });

    it('should return missing-inputs when mode is auto and azimuth is null', () => {
      componentRef.setInput(
        'measureData',
        createTestMeasureData({ windIncidenceMode: 'auto', azimuth: null, windDirection: 'North' })
      );
      expect(component.windIncidenceDisplayState()).toBe('missing-inputs');
    });

    it('should return missing-inputs when mode is auto and azimuth is undefined', () => {
      const data = createTestMeasureData({ windIncidenceMode: 'auto', windDirection: 'North' });
      // Simulate stored measure where azimuth field is absent (undefined)
      const { azimuth: _removed, ...dataWithoutAzimuth } = data as typeof data & { azimuth: unknown };
      componentRef.setInput('measureData', dataWithoutAzimuth as typeof data);
      expect(component.windIncidenceDisplayState()).toBe('missing-inputs');
    });

    it('should return missing-inputs when mode is auto and windDirection is undefined', () => {
      const data = createTestMeasureData({ windIncidenceMode: 'auto', azimuth: 45 });
      const { windDirection: _removed, ...dataWithoutWind } = data as typeof data & { windDirection: unknown };
      componentRef.setInput('measureData', dataWithoutWind as typeof data);
      expect(component.windIncidenceDisplayState()).toBe('missing-inputs');
    });

    it('should return loading when worker is not ready', () => {
      componentRef.setInput(
        'measureData',
        createTestMeasureData({ windIncidenceMode: 'auto', azimuth: 45, windDirection: 'North' })
      );
      // workerReady is false by default
      expect(component.windIncidenceDisplayState()).toBe('loading');
    });

    it('should return loading when worker is ready but windIncidence is still null', () => {
      componentRef.setInput(
        'measureData',
        createTestMeasureData({ windIncidenceMode: 'auto', azimuth: 45, windDirection: 'North', windIncidence: null })
      );
      workerReadySubject.next(true);
      expect(component.windIncidenceDisplayState()).toBe('loading');
    });

    it('should return value when worker is ready and windIncidence is set', () => {
      componentRef.setInput(
        'measureData',
        createTestMeasureData({ windIncidenceMode: 'auto', azimuth: 45, windDirection: 'North', windIncidence: 58 })
      );
      workerReadySubject.next(true);
      expect(component.windIncidenceDisplayState()).toBe('value');
    });
  });

  describe('computeWindIncidence rounding', () => {
    beforeEach(() => {
      componentRef.setInput(
        'measureData',
        createTestMeasureData({ azimuth: 45, windDirection: 'North', windIncidenceMode: 'auto' })
      );
      fixture.detectChanges();
    });

    it('should round 58.00000000000001 to 58', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: { windIncidence: 58.00000000000001 },
        error: null,
        diagnostics: []
      });
      workerReadySubject.next(true);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.measureData().windIncidence).toBe(58);
    });

    it('should round 63.999999999999986 to 64', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: { windIncidence: 63.999999999999986 },
        error: null,
        diagnostics: []
      });
      workerReadySubject.next(true);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.measureData().windIncidence).toBe(64);
    });

    it('should not update windIncidence when task returns an error', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        // runTask's declared type doesn't model the error case, where result is null at runtime
        result: null as never,
        error: TaskError.CALCULATION_ERROR,
        diagnostics: []
      });
      workerReadySubject.next(true);
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.measureData().windIncidence).toBeNull();
    });
  });

  describe('wind incidence deduplication effect', () => {
    beforeEach(() => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: { windIncidence: 45 },
        error: null,
        diagnostics: []
      });
      componentRef.setInput(
        'measureData',
        createTestMeasureData({ azimuth: 45, windDirection: 'North', windIncidenceMode: 'auto' })
      );
      workerReadySubject.next(true);
      fixture.detectChanges();
    });

    it('should call runTask once for initial valid inputs', async () => {
      await fixture.whenStable();
      const windCalls = workerPythonServiceMock.runTask.mock.calls.filter(([task]) => task === Task.getWindIncidence);
      expect(windCalls.length).toBe(1);
    });

    it('should not call runTask again when same azimuth and windDirection are set', async () => {
      await fixture.whenStable();
      component.updateField('azimuth', 45);
      component.updateField('windDirection', 'North');
      fixture.detectChanges();
      await fixture.whenStable();

      const windCalls = workerPythonServiceMock.runTask.mock.calls.filter(([task]) => task === Task.getWindIncidence);
      expect(windCalls.length).toBe(1);
    });

    it('should call runTask again when azimuth changes', async () => {
      await fixture.whenStable();
      component.updateField('azimuth', 90);
      fixture.detectChanges();
      await fixture.whenStable();

      const windCalls = workerPythonServiceMock.runTask.mock.calls.filter(([task]) => task === Task.getWindIncidence);
      expect(windCalls.length).toBe(2);
    });

    it('should call runTask again when windDirection changes', async () => {
      await fixture.whenStable();
      component.updateField('windDirection', 'South');
      fixture.detectChanges();
      await fixture.whenStable();

      const windCalls = workerPythonServiceMock.runTask.mock.calls.filter(([task]) => task === Task.getWindIncidence);
      expect(windCalls.length).toBe(2);
    });
  });
});
