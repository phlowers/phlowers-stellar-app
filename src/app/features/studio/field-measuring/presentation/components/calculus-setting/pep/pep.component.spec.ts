import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentRef, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { By } from '@angular/platform-browser';
import { Dialog } from 'primeng/dialog';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { PepComponent } from './pep.component';
import { createTestMeasureData } from '@features/studio/field-measuring/presentation/helpers';
import { buildStationFileMock } from '@features/studio/field-measuring/presentation/mock-data';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { FieldMeasure, PepResult } from '@features/studio/field-measuring/domain/types';

import { TranslocoTestingModule } from '@jsverse/transloco';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { PythonErrorCode, Task } from '@services/worker_python/tasks/types';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';

const PEP_RESULT: PepResult = {
  parameter: 2000,
  uncertainty: 5,
  parameter_1: 1990,
  parameter_2: 2010,
  parameter_3: 2000,
  checkValidity: true
};

describe('Pep component', () => {
  let fixture: ComponentFixture<PepComponent>;
  let componentRef: ComponentRef<PepComponent>;
  let component: PepComponent;
  let workerPythonServiceMock: vi.Mocked<WorkerPythonService>;
  const logger = { error: vi.fn() };
  const notification = { error: vi.fn() };

  const getByTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  const setMeasure = (overrides: Partial<FieldMeasure> = {}) => {
    componentRef.setInput(
      'measureData',
      createTestMeasureData({ calculationMethod: 'pep', pepLeftSupport: '1', ...overrides })
    );
    fixture.detectChanges();
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    workerPythonServiceMock = {
      runTask: vi.fn().mockResolvedValue({ result: PEP_RESULT, error: null, diagnostics: [] })
    } as unknown as vi.Mocked<WorkerPythonService>;

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: { 'field-measuring.parameter-help.titles.pep': 'PEP diagram title' } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        PepComponent
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: PlotSpanService,
          useValue: {
            section: signal({
              supports: [{ number: 'S1' }, { number: 'SUPPORT-LONG-NUMBER' }, { number: 'S3' }]
            })
          }
        },
        {
          provide: PlotService,
          useValue: {
            litData: signal({ output_parameters: { span_length: [100, 150, 200], elevation: [5.5, 10.75, -3.25] } })
          }
        },
        { provide: WorkerPythonService, useValue: workerPythonServiceMock },
        { provide: LoggerService, useValue: logger },
        { provide: NotificationService, useValue: notification }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PepComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    setMeasure();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should enable both the help button and the station import button', () => {
    expect((getByTestId('pep-help-btn') as HTMLButtonElement).disabled).toBe(false);
    expect((getByTestId('station-import-btn') as HTMLButtonElement).disabled).toBe(false);
  });

  it('should import a station file into the PEP measure data', async () => {
    const input = getByTestId('station-import-input') as HTMLInputElement;
    const content = JSON.stringify(
      buildStationFileMock({ pep: { horizontal_length_left_to_right_m: 321, sight_1_x_m: 1.5 } })
    );
    Object.defineProperty(input, 'files', { value: [{ text: () => Promise.resolve(content) }], configurable: true });

    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(component.measureData().lengthBetweenSightGD).toBe(321);
    expect(component.measureData().xSight1).toBe(1.5);
    expect(notification.error).not.toHaveBeenCalled();
  });

  it('should show the PEP diagram in a non draggable dialog when the help button is clicked', async () => {
    (getByTestId('pep-help-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.isHelpOpen()).toBe(true);
    expect(document.body.querySelector('[data-testid="parameter-help-image"]')?.getAttribute('src')).toBe(
      'img/parameter-help-pep-en.svg'
    );
    expect((fixture.debugElement.query(By.directive(Dialog)).componentInstance as Dialog).draggable).toBe(false);
  });

  it('should show the PEP diagram title in a tooltip when hovering the help button', () => {
    getByTestId('pep-help-btn')?.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect(document.body.querySelector('.p-tooltip')?.textContent).toContain('PEP diagram title');
  });

  it('should render one x and one y input per sight', () => {
    for (const index of [1, 2, 3]) {
      expect(getByTestId(`pep-x-sight-${index}-input`)).toBeTruthy();
      expect(getByTestId(`pep-y-sight-${index}-input`)).toBeTruthy();
    }
  });

  it('should show the usage and mandatory messages', () => {
    expect(getByTestId('pep-usage-msg')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#mandatory-pep')).toBeTruthy();
  });

  it('should list every support of the section with a number truncated to 5 characters (RG.PEP.SUP.1)', () => {
    expect(component.leftSupportOptions()).toEqual([
      { label: 'S1', value: '0' },
      { label: 'SUPPO', value: '1' },
      { label: 'S3', value: '2' }
    ]);
  });

  it('should show the span length and elevation difference of the span starting at the left support (RG.PEP.LON-CAL.1, RG.PEP.DEN-CAL.1)', () => {
    expect(component.calculatedSpanLength()).toBe(150);
    expect(component.calculatedElevation()).toBe(10.75);
    expect(getByTestId('pep-length-input')?.closest('.pep__form')?.textContent).toContain('150');
  });

  it('should follow the left support and invalidate the previous result when it changes (RG.PEP.SUP.1)', async () => {
    await component.calculate();
    expect(component.measureData().outputs.pep).toEqual(PEP_RESULT);

    component.updateField('pepLeftSupport', '0');
    fixture.detectChanges();
    expect(component.measureData().pepLeftSupport).toBe('0');
    expect(component.measureData().outputs.pep).toBeNull();
    expect(component.calculatedSpanLength()).toBe(100);
    expect(component.calculatedElevation()).toBe(5.5);
  });

  it('should have no span for the last support of the section', () => {
    setMeasure({ pepLeftSupport: '2' });
    expect(component.calculatedSpanLength()).toBeNull();
    expect(component.calculatedElevation()).toBeNull();
  });

  it('should clear the automatic 15°C result on an input edit, but keep a manual one', () => {
    const parameter15C = { parameter: 1 } as never;
    const outputs = { ...createTestMeasureData().outputs, parameter15C };
    setMeasure({ updateMode15C: 'auto', outputs });
    component.updateField('xSight1', 5);
    expect(component.measureData().outputs.parameter15C).toBeNull();

    setMeasure({ updateMode15C: 'manual', outputs });
    component.updateField('xSight1', 5);
    expect(component.measureData().outputs.parameter15C).toBe(parameter15C);
  });

  it('should explain an invalid input and associate the message with it', () => {
    expect(getByTestId('pep-x-sight-1-input')?.getAttribute('aria-invalid')).toBeNull();

    component.updateField('xSight1', 5001);
    fixture.detectChanges();
    const input = getByTestId('pep-x-sight-1-input') as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-errormessage')).toBe('xSight1-error');
    expect(fixture.nativeElement.querySelector('#xSight1-error')?.textContent).toContain('common.max-value-error');

    component.updateField('lengthBetweenSightGD', null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#lengthBetweenSightGD-error')?.textContent).toContain(
      'common.required'
    );
  });

  it('should disable the calculate button without left support (RG.PEP.CAL-BNT.1)', async () => {
    setMeasure({ pepLeftSupport: null });
    expect((getByTestId('pep-calculate-btn') as HTMLButtonElement).disabled).toBe(true);
    await component.calculate();
    expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
    expect(component.measureData().outputs.pep).toBeNull();
  });

  it('should hide the results of a stored result when the form is invalid', () => {
    setMeasure({ xSight2: -1, outputs: { ...createTestMeasureData().outputs, pep: PEP_RESULT } });
    expect(getByTestId('pep-parameter')).toBeNull();
  });

  it('should offer a filterable left support list (RG.PEP.SUP.2)', () => {
    const select = fixture.debugElement.query(By.css('[data-testid="pep-left-support-select"]'));
    expect(select.componentInstance.filter).toBe(true);
  });

  it('should show the calculated elevation, or a dash without left support, as read-only text (RG.PEP.DEN-CAL.2, LON-CAL.2)', () => {
    const calculated = (id: string) => fixture.nativeElement.querySelector(`#${id}`) as HTMLElement;
    expect(calculated('elevationDifferenceBetweenSightGD-calculated').textContent).toContain('10.75');
    expect(calculated('lengthBetweenSightGD-calculated').querySelector('input')).toBeNull();

    setMeasure({ pepLeftSupport: null });
    expect(calculated('elevationDifferenceBetweenSightGD-calculated').textContent).toContain('-');
    expect(calculated('lengthBetweenSightGD-calculated').textContent).toContain('-');
  });

  it('should render the results as read-only text with no input (RG.PEP.PAR-RES.2)', async () => {
    await component.calculate();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.pep__results')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.pep__results input')).toBeNull();
  });

  it('should have no calculated value without left support', () => {
    setMeasure({ pepLeftSupport: null });
    expect(component.calculatedSpanLength()).toBeNull();
    expect(component.calculatedElevation()).toBeNull();
  });

  it('should disable the calculate button while the form is invalid (RG.PEP.CAL-BNT.1)', () => {
    expect((getByTestId('pep-calculate-btn') as HTMLButtonElement).disabled).toBe(false);
    component.updateField('xSight1', 5001);
    fixture.detectChanges();
    expect((getByTestId('pep-calculate-btn') as HTMLButtonElement).disabled).toBe(true);
  });

  it('should hide the results until the calculation is requested (RG.PEP.RES-CAD.1)', () => {
    expect(getByTestId('pep-parameter')).toBeNull();
  });

  it('should show the results on calculate, keeping the inputs editable (RG.PEP.CAL-BNT.2, PAR/INC/P*-RES.1)', async () => {
    (getByTestId('pep-calculate-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.measureData().outputs.pep).toEqual(PEP_RESULT);
    expect(getByTestId('pep-parameter')?.textContent?.trim()).toContain('2,000');
    expect(getByTestId('pep-uncertainty')?.textContent?.trim()).toContain('5');
    expect(getByTestId('pep-parameter-1')?.textContent?.trim()).toContain('1,990');
    expect(getByTestId('pep-parameter-2')?.textContent?.trim()).toContain('2,010');
    expect(getByTestId('pep-parameter-3')?.textContent?.trim()).toContain('2,000');
    expect((getByTestId('pep-x-sight-1-input') as HTMLInputElement).disabled).toBe(false);
  });

  it('should show the criterion as met or not met with its icon (RG.PEP.CRI-RES.1/3)', () => {
    setMeasure({ outputs: { ...createTestMeasureData().outputs, pep: { ...PEP_RESULT, checkValidity: true } } });
    expect(getByTestId('pep-criterion')?.textContent).toContain('common.yes');
    expect(getByTestId('pep-criterion')?.querySelector('.criterion-ok')).toBeTruthy();

    setMeasure({ outputs: { ...createTestMeasureData().outputs, pep: { ...PEP_RESULT, checkValidity: false } } });
    expect(getByTestId('pep-criterion')?.textContent).toContain('common.no');
    expect(getByTestId('pep-criterion')?.querySelector('.criterion-ko')).toBeTruthy();
  });

  it('should hide the results when an input is modified or invalid', async () => {
    await component.calculate();
    fixture.detectChanges();
    fixture.detectChanges();
    expect(getByTestId('pep-parameter')).toBeTruthy();

    component.updateField('ySight3', 12.5);
    fixture.detectChanges();
    expect(component.measureData().ySight3).toBe(12.5);
    expect(component.measureData().calculationMethod).toBe('pep');
    expect(component.measureData().outputs.pep).toBeNull();
    expect(getByTestId('pep-parameter')).toBeNull();
  });

  it('should not calculate an invalid form', async () => {
    component.updateField('ySight3', 1000.01);
    await component.calculate();
    expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
    expect(component.measureData().outputs.pep).toBeNull();
  });

  describe('calculation', () => {
    const failWith = (code: PythonErrorCode | null) =>
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: null,
        error: 'CALCULATION_ERROR',
        diagnostics: code ? [{ code, severity: 'error', origin: 'exception', rawText: 'raw' }] : []
      } as never);

    it('should run Task.calculatePep with the span and the three sights', async () => {
      setMeasure({
        lengthBetweenSightGD: 466.07,
        elevationDifferenceBetweenSightGD: -1.56,
        xSight1: 198.33,
        ySight1: -13.29,
        xSight2: 205.04,
        ySight2: -13.44,
        xSight3: 298.82,
        ySight3: -12.88
      });
      await component.calculate();

      expect(workerPythonServiceMock.runTask).toHaveBeenCalledWith(Task.calculatePep, {
        spanLength: 466.07,
        elevationDifference: -1.56,
        x1: 198.33,
        z1: -13.29,
        x2: 205.04,
        z2: -13.44,
        x3: 298.82,
        z3: -12.88
      });
    });

    it.each([
      [PythonErrorCode.PepPointOutOfSpanError, 'shared.python-errors.pep-point-out-of-span-error'],
      [PythonErrorCode.PepPointNearSupportError, 'shared.python-errors.pep-point-near-support-error'],
      [PythonErrorCode.PepParameterOutOfRangeError, 'shared.python-errors.pep-parameter-out-of-range-error']
    ])('should toast the localized message of %s and show no result', async (code, key) => {
      failWith(code);
      await component.calculate();
      fixture.detectChanges();

      expect(notification.error).toHaveBeenCalledWith(key);
      expect(logger.error).toHaveBeenCalled();
      expect(component.measureData().outputs.pep).toBeNull();
      expect(getByTestId('pep-parameter')).toBeNull();
      expect(component.isCalculating()).toBe(false);
    });

    it('should toast the generic message when the error has no known code', async () => {
      failWith(null);
      await component.calculate();

      expect(notification.error).toHaveBeenCalledWith('common.error-occurred-label');
      expect(component.measureData().outputs.pep).toBeNull();
    });

    it('should toast the generic message and stop loading when the task is rejected', async () => {
      workerPythonServiceMock.runTask.mockRejectedValue(new Error('worker not ready'));
      await component.calculate();

      expect(notification.error).toHaveBeenCalledWith('common.error-occurred-label');
      expect(logger.error).toHaveBeenCalled();
      expect(component.isCalculating()).toBe(false);
    });

    it('should ignore a result computed for inputs edited during the calculation', async () => {
      let resolveTask!: (value: unknown) => void;
      workerPythonServiceMock.runTask.mockReturnValue(new Promise((resolve) => (resolveTask = resolve)) as never);

      const calculation = component.calculate();
      component.updateField('xSight1', 12);
      resolveTask({ result: PEP_RESULT, error: null, diagnostics: [] });
      await calculation;

      expect(component.measureData().outputs.pep).toBeNull();
      expect(component.isCalculating()).toBe(false);
    });

    it('should disable the button and flag the results as busy while calculating', async () => {
      let resolveTask!: (value: unknown) => void;
      workerPythonServiceMock.runTask.mockReturnValue(new Promise((resolve) => (resolveTask = resolve)) as never);

      const calculation = component.calculate();
      fixture.detectChanges();
      expect((getByTestId('pep-calculate-btn') as HTMLButtonElement).disabled).toBe(true);
      expect(fixture.nativeElement.querySelector('output').getAttribute('aria-busy')).toBe('true');

      resolveTask({ result: PEP_RESULT, error: null, diagnostics: [] });
      await calculation;
      fixture.detectChanges();
      expect((getByTestId('pep-calculate-btn') as HTMLButtonElement).disabled).toBe(false);
      expect(fixture.nativeElement.querySelector('output').getAttribute('aria-busy')).toBe('false');
    });
  });
});
