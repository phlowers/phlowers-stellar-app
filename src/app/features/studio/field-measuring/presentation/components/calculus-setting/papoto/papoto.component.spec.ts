import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ComponentRef, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { Dialog } from 'primeng/dialog';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { PapotoComponent } from './papoto.component';
import { createTestMeasureData } from '@features/studio/field-measuring/presentation/helpers';
import {
  buildStationFileMock,
  LEFT_SUPPORT_OPTIONS_MOCK
} from '@features/studio/field-measuring/presentation/mock-data';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task, TaskError, TaskOutputs, GetSectionOutput } from '@services/worker_python/tasks/types';
import { PythonDiagnostic } from '@services/worker_python/tasks/python-diagnostic.interfaces';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';

import { TranslocoTestingModule } from '@jsverse/transloco';
describe('Papoto component', () => {
  let component: PapotoComponent;
  let fixture: ComponentFixture<PapotoComponent>;
  let componentRef: ComponentRef<PapotoComponent>;
  let workerPythonServiceMock: vi.Mocked<WorkerPythonService>;
  let plotServiceMock: vi.Mocked<PlotService>;
  let plotSpanServiceMock: vi.Mocked<PlotSpanService>;

  beforeEach(async () => {
    workerPythonServiceMock = {
      runTask: vi.fn()
    } as unknown as vi.Mocked<WorkerPythonService>;

    plotServiceMock = {
      litData: signal({
        output_parameters: {
          span_length: [999, 999, 999],
          horizontal_distance: [100, 150, 200],
          elevation: [5.5, 10.75, -3.25]
        }
      })
    } as unknown as vi.Mocked<PlotService>;

    plotSpanServiceMock = {
      section: signal(null)
    } as unknown as vi.Mocked<PlotSpanService>;

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: { 'field-measuring.parameter-help.titles.papoto': 'PAPOTO diagram title' } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        PapotoComponent
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WorkerPythonService, useValue: workerPythonServiceMock },
        { provide: PlotService, useValue: plotServiceMock },
        { provide: PlotSpanService, useValue: plotSpanServiceMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PapotoComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    componentRef.setInput('leftSupportOption', LEFT_SUPPORT_OPTIONS_MOCK);
    componentRef.setInput('measureData', createTestMeasureData());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize all form fields from measureData', () => {
    const data = component.measureData();
    expect(data.leftSupport).toBeNull();
    expect(data.spanLength).toBeNull();
    expect(data.measuredElevationDifference).toBeNull();
    expect(data.HL).toBeNull();
    expect(data.H1).toBeNull();
    expect(data.H2).toBeNull();
    expect(data.H3).toBeNull();
    expect(data.HR).toBeNull();
    expect(data.VL).toBeNull();
    expect(data.V1).toBeNull();
    expect(data.V2).toBeNull();
    expect(data.V3).toBeNull();
    expect(data.VR).toBeNull();
  });

  it('should render left support select field', () => {
    const selectElement = fixture.debugElement.query(By.css('p-select'));
    expect(selectElement).toBeTruthy();
  });

  it('should update measureData when form values change', () => {
    component.updateField('spanLength', 100.5);
    component.updateField('HL', 50.25);
    component.updateField('VL', 30.75);

    const data = component.measureData();
    expect(data.spanLength).toBe(100.5);
    expect(data.HL).toBe(50.25);
    expect(data.VL).toBe(30.75);
  });

  it('should open help dialog when openHelp is called', () => {
    expect(component.papotoHelpDialog()).toBe(false);

    component.openHelp();

    expect(component.papotoHelpDialog()).toBe(true);
  });

  it('should show the PAPOTO diagram in a draggable dialog when the help button is clicked', async () => {
    (fixture.nativeElement.querySelector('[data-testid="help-btn"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const dialog = fixture.debugElement.query(By.directive(Dialog)).componentInstance as Dialog;
    expect(dialog.draggable).toBe(true);
    expect(document.body.querySelector('[data-testid="parameter-help-image"]')?.getAttribute('src')).toBe(
      'img/parameter-help-papoto-en.svg'
    );
  });

  it('should show the PAPOTO diagram title in a tooltip when hovering the help button', () => {
    fixture.nativeElement.querySelector('[data-testid="help-btn"]').dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect(document.body.querySelector('.p-tooltip')?.textContent).toContain('PAPOTO diagram title');
  });

  describe('isCalculating signal', () => {
    it('should start as false', () => {
      expect(component.isCalculating()).toBe(false);
    });

    it('should be true during calculation and false after', async () => {
      let resolveTask!: (value: {
        result: TaskOutputs[Task.calculatePapoto];
        error: TaskError | null;
        diagnostics: PythonDiagnostic[];
      }) => void;
      workerPythonServiceMock.runTask.mockReturnValueOnce(
        new Promise((res) => {
          resolveTask = res;
        })
      );

      component.updateField('leftSupport', '12');
      component.updateField('spanLength', 100);
      component.updateField('measuredElevationDifference', 5);
      component.updateField('HL', 10);
      component.updateField('H1', 20);
      component.updateField('H2', 30);
      component.updateField('H3', 40);
      component.updateField('HR', 50);
      component.updateField('VL', 15);
      component.updateField('V1', 25);
      component.updateField('V2', 35);
      component.updateField('V3', 45);
      component.updateField('VR', 55);

      const calcPromise = component.calculatePapoto();
      expect(component.isCalculating()).toBe(true);

      resolveTask({
        result: {
          parameter: 0,
          parameter_1_2: 0,
          parameter_2_3: 0,
          parameter_1_3: 0,
          checkValidity: true,
          uncertainty: 0
        },
        error: null,
        diagnostics: []
      });
      await calcPromise;

      expect(component.isCalculating()).toBe(false);
    });

    it('should reset to false even when calculation throws', async () => {
      workerPythonServiceMock.runTask.mockRejectedValue(new Error('unexpected'));

      component.updateField('leftSupport', '12');
      component.updateField('spanLength', 100);
      component.updateField('measuredElevationDifference', 5);
      component.updateField('HL', 10);
      component.updateField('H1', 20);
      component.updateField('H2', 30);
      component.updateField('H3', 40);
      component.updateField('HR', 50);
      component.updateField('VL', 15);
      component.updateField('V1', 25);
      component.updateField('V2', 35);
      component.updateField('V3', 45);
      component.updateField('VR', 55);

      await expect(component.calculatePapoto()).rejects.toThrow('unexpected');
      expect(component.isCalculating()).toBe(false);
    });
  });

  describe('stale calculation after the inputs were replaced', () => {
    const papotoResult = {
      parameter: 9,
      parameter_1_2: 9,
      parameter_2_3: 9,
      parameter_1_3: 9,
      checkValidity: true,
      uncertainty: 1
    };

    /** Starts a calculation completed by the test, once the inputs were replaced meanwhile. */
    const startPendingCalculation = (outcome: { result: unknown; error: TaskError | null }) => {
      let resolveTask!: (value: unknown) => void;
      workerPythonServiceMock.runTask.mockReturnValueOnce(new Promise((res) => (resolveTask = res)) as never);
      component.updateField('leftSupport', '12');
      component.updateField('spanLength', 100);
      const calculation = component.calculatePapoto();
      return {
        calculation,
        complete: () => resolveTask({ ...outcome, diagnostics: [] })
      };
    };

    it('should not restore the result of the old inputs when an import replaced them', async () => {
      const { calculation, complete } = startPendingCalculation({ result: papotoResult, error: null });

      componentRef.setInput('measureData', { ...component.measureData(), spanLength: 250 });
      complete();
      await calculation;

      expect(component.measureData().outputs.papoto).toBeNull();
      expect(component.isCalculating()).toBe(false);
    });

    it('should not raise the error of a calculation made stale', async () => {
      const { calculation, complete } = startPendingCalculation({ result: null, error: {} as TaskError });

      componentRef.setInput('measureData', { ...component.measureData(), leftSupport: '13' });
      complete();
      await calculation;

      expect(component.papotoError()).toBe(false);
    });

    it('should store the result when the inputs did not change meanwhile', async () => {
      const { calculation, complete } = startPendingCalculation({ result: papotoResult, error: null });

      complete();
      await calculation;

      expect(component.measureData().outputs.papoto).toEqual(papotoResult);
    });
  });

  it('should calculate PAPOTO and show results', async () => {
    const mockResult = {
      parameter: 1.5,
      parameter_1_2: 2,
      parameter_2_3: 2.5,
      parameter_1_3: 3,
      checkValidity: true,
      uncertainty: 4
    };

    workerPythonServiceMock.runTask.mockResolvedValue({
      result: mockResult,
      error: null,
      diagnostics: []
    });

    // Set all required fields
    component.updateField('leftSupport', '12');
    component.updateField('spanLength', 100);
    component.updateField('measuredElevationDifference', 5);
    component.updateField('HL', 10);
    component.updateField('H1', 20);
    component.updateField('H2', 30);
    component.updateField('H3', 40);
    component.updateField('HR', 50);
    component.updateField('VL', 15);
    component.updateField('V1', 25);
    component.updateField('V2', 35);
    component.updateField('V3', 45);
    component.updateField('VR', 55);

    expect(component.measureData().outputs.papoto).toBe(null);
    expect(component.papotoError()).toBe(false);

    await component.calculatePapoto();

    expect(workerPythonServiceMock.runTask).toHaveBeenCalledWith(Task.calculatePapoto, {
      spanLength: 100,
      measuredElevationDifference: 5,
      HL: 10,
      H1: 20,
      H2: 30,
      H3: 40,
      HR: 50,
      VL: 15,
      V1: 25,
      V2: 35,
      V3: 45,
      VR: 55
    });
    expect(component.papotoError()).toBe(false);
  });

  it('should handle calculation error', async () => {
    workerPythonServiceMock.runTask.mockResolvedValue({
      result: null as unknown as {
        parameter: number;
        parameter_1_2: number;
        parameter_2_3: number;
        parameter_1_3: number;
        checkValidity: boolean;
        uncertainty: number;
      },
      error: TaskError.CALCULATION_ERROR,
      diagnostics: []
    });

    // Set all required fields
    component.updateField('leftSupport', '12');
    component.updateField('spanLength', 100);
    component.updateField('measuredElevationDifference', 5);
    component.updateField('HL', 10);
    component.updateField('H1', 20);
    component.updateField('H2', 30);
    component.updateField('H3', 40);
    component.updateField('HR', 50);
    component.updateField('VL', 15);
    component.updateField('V1', 25);
    component.updateField('V2', 35);
    component.updateField('V3', 45);
    component.updateField('VR', 55);

    expect(component.papotoError()).toBe(false);

    await component.calculatePapoto();

    expect(component.papotoError()).toBe(true);
    expect(component.measureData().outputs.papoto).toBe(null);
  });

  it('should validate form correctly with isFormValid', () => {
    expect(component.isFormValid()).toBe(false);

    // Set all required fields
    component.updateField('leftSupport', '12');
    component.updateField('spanLength', 100);
    component.updateField('measuredElevationDifference', 5);
    component.updateField('HL', 10);
    component.updateField('H1', 20);
    component.updateField('H2', 30);
    component.updateField('H3', 40);
    component.updateField('HR', 50);
    component.updateField('VL', 15);
    component.updateField('V1', 25);
    component.updateField('V2', 35);
    component.updateField('V3', 45);
    component.updateField('VR', 55);

    expect(component.isFormValid()).toBe(true);
  });

  describe('Dynamic Left Support Options', () => {
    it('should return correct support options when selectedSpan has two elements', () => {
      component.updateField('span', [12, 13]);
      fixture.detectChanges();

      expect(component.retrievedLeftSupportOptions()).toEqual([
        { label: '13', value: '13' },
        { label: '14', value: '14' }
      ]);
    });

    it('should update support options when selectedSpan changes', () => {
      component.updateField('span', [5, 6]);
      fixture.detectChanges();

      expect(component.retrievedLeftSupportOptions()).toEqual([
        { label: '6', value: '6' },
        { label: '7', value: '7' }
      ]);

      component.updateField('span', [10, 11]);
      fixture.detectChanges();

      expect(component.retrievedLeftSupportOptions()).toEqual([
        { label: '11', value: '11' },
        { label: '12', value: '12' }
      ]);
    });
  });

  describe('Calculated Horizontal Distance', () => {
    it('should return null when selectedSpan is empty', () => {
      fixture.detectChanges();

      expect(component.calculatedHorizontalDistance()).toBeNull();
    });

    it('should return null when selectedSpan has only one element', () => {
      component.updateField('span', [0]);
      fixture.detectChanges();

      expect(component.calculatedHorizontalDistance()).toBeNull();
    });

    it('should return null when litData is not available', () => {
      plotServiceMock.litData.set(null);
      component.updateField('span', [0, 1]);
      fixture.detectChanges();

      expect(component.calculatedHorizontalDistance()).toBeNull();
    });

    it('should return null when horizontal_distance field is not available in litData', () => {
      plotServiceMock.litData.set({
        output_parameters: { elevation: [5.5, 10.75] }
      } as Partial<GetSectionOutput> as GetSectionOutput);
      component.updateField('span', [0, 1]);
      fixture.detectChanges();

      expect(component.calculatedHorizontalDistance()).toBeNull();
    });

    it('should return correct horizontal distance from litData for given span', () => {
      component.updateField('span', [0, 1]);
      fixture.detectChanges();

      expect(component.calculatedHorizontalDistance()).toBe(100);
    });

    it('should update when selectedSpan changes to different index', () => {
      component.updateField('span', [0, 1]);
      fixture.detectChanges();
      expect(component.calculatedHorizontalDistance()).toBe(100);

      component.updateField('span', [1, 2]);
      fixture.detectChanges();
      expect(component.calculatedHorizontalDistance()).toBe(150);
    });
  });

  describe('Calculated Elevation', () => {
    it('should return null when selectedSpan is empty', () => {
      fixture.detectChanges();

      expect(component.calculatedElevation()).toBeNull();
    });

    it('should return null when selectedSpan has only one element', () => {
      component.updateField('span', [1]);
      fixture.detectChanges();

      expect(component.calculatedElevation()).toBeNull();
    });

    it('should return null when litData is not available', () => {
      plotServiceMock.litData.set(null);
      component.updateField('span', [0, 1]);
      fixture.detectChanges();

      expect(component.calculatedElevation()).toBeNull();
    });

    it('should return null when elevation field is not available in litData', () => {
      plotServiceMock.litData.set({
        output_parameters: { horizontal_distance: [100, 150] }
      } as Partial<GetSectionOutput> as GetSectionOutput);
      component.updateField('span', [0, 1]);
      fixture.detectChanges();

      expect(component.calculatedElevation()).toBeNull();
    });

    it('should return correct elevation from litData for given span', () => {
      component.updateField('span', [0, 1]);
      fixture.detectChanges();

      expect(component.calculatedElevation()).toBe(5.5);
    });

    it('should return elevation rounded to 2 decimal places', () => {
      component.updateField('span', [1, 2]);
      fixture.detectChanges();

      expect(component.calculatedElevation()).toBe(10.75);
    });

    it('should handle negative elevation values correctly', () => {
      component.updateField('span', [2, 3]);
      fixture.detectChanges();

      expect(component.calculatedElevation()).toBe(-3.25);
    });

    it('should update when selectedSpan changes to different index', () => {
      component.updateField('span', [0, 1]);
      fixture.detectChanges();
      expect(component.calculatedElevation()).toBe(5.5);

      component.updateField('span', [1, 2]);
      fixture.detectChanges();
      expect(component.calculatedElevation()).toBe(10.75);
    });
  });

  describe('HTML rendering', () => {
    const getByTestId = (testId: string): HTMLElement | null =>
      fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

    it('should render help-btn', () => {
      const el = getByTestId('help-btn');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('BUTTON');
    });

    it('should render an enabled station import button', () => {
      const el = getByTestId('station-import-btn') as HTMLButtonElement | null;
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('BUTTON');
      expect(el?.disabled).toBe(false);
    });

    it('should import a station file into the PAPOTO measure data', async () => {
      const input = getByTestId('station-import-input') as HTMLInputElement;
      const content = JSON.stringify(
        buildStationFileMock({
          site_and_orientation: { latitude_deg: 45.5 },
          papoto: { horizontal_angle_left_deg: 90 }
        })
      );
      Object.defineProperty(input, 'files', { value: [{ text: () => Promise.resolve(content) }], configurable: true });

      input.dispatchEvent(new Event('change'));
      await fixture.whenStable();

      expect(component.measureData().latitude).toBe(45.5);
      expect(component.measureData().HL).toBe(100);
    });

    it('should render left-support-select', () => {
      const el = getByTestId('left-support-select');
      expect(el).toBeTruthy();
    });

    it('should render span-length-input', () => {
      const el = getByTestId('span-length-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render elevation-difference-input', () => {
      const el = getByTestId('elevation-difference-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render hl-input', () => {
      const el = getByTestId('hl-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render h1-input', () => {
      const el = getByTestId('h1-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render h2-input', () => {
      const el = getByTestId('h2-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render h3-input', () => {
      const el = getByTestId('h3-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render hr-input', () => {
      const el = getByTestId('hr-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render vl-input', () => {
      const el = getByTestId('vl-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render v1-input', () => {
      const el = getByTestId('v1-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render v2-input', () => {
      const el = getByTestId('v2-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render v3-input', () => {
      const el = getByTestId('v3-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render vr-input', () => {
      const el = getByTestId('vr-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render calculate-papoto-btn', () => {
      const el = getByTestId('calculate-papoto-btn');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('BUTTON');
    });

    describe('HTML rendering - result values rounding (whole meters)', () => {
      beforeEach(async () => {
        workerPythonServiceMock.runTask.mockResolvedValue({
          result: {
            parameter: 1.59,
            parameter_1_2: 2.99,
            parameter_2_3: 3.17,
            parameter_1_3: 4.85,
            checkValidity: true,
            uncertainty: 0.59
          },
          error: null,
          diagnostics: []
        });

        component.updateField('leftSupport', '12');
        component.updateField('spanLength', 100);
        component.updateField('measuredElevationDifference', 5);
        component.updateField('HL', 10);
        component.updateField('H1', 20);
        component.updateField('H2', 30);
        component.updateField('H3', 40);
        component.updateField('HR', 50);
        component.updateField('VL', 15);
        component.updateField('V1', 25);
        component.updateField('V2', 35);
        component.updateField('V3', 45);
        component.updateField('VR', 55);

        await component.calculatePapoto();
        fixture.detectChanges();
      });

      it('should display parameter rounded to whole meters (1.59 -> 2)', () => {
        expect(getByTestId('papoto-parameter')?.textContent?.trim()).toBe('2 m');
      });

      it('should display uncertainty rounded to whole meters (0.59 -> 1)', () => {
        expect(getByTestId('papoto-uncertainty')?.textContent?.trim()).toBe('1 m');
      });

      it('should show no decimal and group the thousands for large parameters', () => {
        component.measureData.update((data) => ({
          ...data,
          outputs: {
            ...data.outputs,
            papoto: {
              ...data.outputs.papoto!,
              parameter: 2000.79,
              parameter_1_2: 2,
              uncertainty: 5
            }
          }
        }));
        fixture.detectChanges();

        expect(getByTestId('papoto-parameter')?.textContent).toContain('2,001 m');
        expect(getByTestId('papoto-uncertainty')?.textContent).toContain('5 m');
        expect(getByTestId('papoto-parameter-1-2')?.textContent).toContain('2 m');
      });

      it.each([
        ['papoto-parameter-1-2', '3 m'],
        ['papoto-parameter-2-3', '3 m'],
        ['papoto-parameter-1-3', '5 m']
      ])('should display %s rounded to whole meters', (testId, expected) => {
        expect(getByTestId(testId)?.textContent?.trim()).toBe(expected);
      });
    });
  });
});
