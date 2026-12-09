import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Select } from 'primeng/select';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, Observable } from 'rxjs';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { WindPressureConversionComponent } from './wind-pressure-conversion.component';
import { COMMENT_MAX_LENGTH } from './wind-pressure-conversion.constantes';

const EN_LANG = {
  'common.calculate': 'Calculate',
  'common.report': 'Report',
  'common.results': 'Results:',
  'common.comment-label': 'Comment',
  'common.required': 'Required',
  'common.min-value-error': 'Min. value: {{ min }}',
  'common.max-value-error': 'Max. value: {{ max }}',
  'common.max-decimals-error': 'Max. decimals: {{ maxDecimals }}',
  'common.speed-kmh-unit': 'km/h',
  'common.speed-ms-unit': 'm/s',
  'common.degree-unit': '°',
  'common.meter': 'm',
  'common.pascal-unit': 'Pa',
  'tools.wind-pressure.gust-label': 'Gust',
  'tools.wind-pressure.meteo-france-link': 'Météo France',
  'tools.wind-pressure.incidence-label': 'Incidence',
  'tools.wind-pressure.roughness-label': 'Roughness',
  'tools.wind-pressure.support-height-label': 'Height',
  'tools.wind-pressure.construction-voltage-label': 'Voltage',
  'tools.wind-pressure.force-coefficient-label': 'Force coefficient',
  'tools.wind-pressure.diagram-alt': 'Diagram',
  'tools.wind-pressure.diagram-help': 'Help',
  'tools.wind-pressure.engineering-speed-label': 'Engineering speed',
  'tools.wind-pressure.cable-pressure-label': 'Pressure on the cables',
  'tools.wind-pressure.comment-placeholder': 'Add a comment',
  'tools.wind-pressure.comment-counter': '{{ count }} / {{ max }} characters',
  'tools.wind-pressure.calculation-failed': 'Conversion failed',
  'tools.wind-pressure.results-announcement': 'Speed {{ speed }}, pressure {{ pressure }}',
  'tools.wind-pressure.roughness-options.sea': '0 - Sea',
  'tools.wind-pressure.roughness-options.open-country': 'II - Open country',
  'tools.wind-pressure.roughness-options.hedged-country': 'IIIa - Hedged country',
  'tools.wind-pressure.roughness-options.urban-or-dense-bocage': 'IIIb - Urban area',
  'tools.wind-pressure.roughness-options.city-or-forest': 'IV - City or forest'
};

const FR_LANG = {
  ...EN_LANG,
  'tools.wind-pressure.roughness-options.sea': '0 - Mer',
  'tools.wind-pressure.roughness-options.open-country': 'II - Campagne ouverte'
};

describe('WindPressureConversionComponent', () => {
  let component: WindPressureConversionComponent;
  let fixture: ComponentFixture<WindPressureConversionComponent>;
  let workerPythonServiceMock: { runTask: ReturnType<typeof vi.fn>; ready$: Observable<boolean> };
  let notificationServiceMock: { error: ReturnType<typeof vi.fn> };
  let loggerMock: { error: ReturnType<typeof vi.fn> };
  let workerReady: BehaviorSubject<boolean>;

  let originalMatchMedia: typeof globalThis.matchMedia;

  beforeAll(() => {
    originalMatchMedia = globalThis.matchMedia;
    // PrimeNG overlay rendering needs matchMedia
    Object.defineProperty(globalThis, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
      }))
    });
  });

  afterAll(() => {
    Object.defineProperty(globalThis, 'matchMedia', { writable: true, value: originalMatchMedia });
  });

  const getByTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const calculateButton = (): HTMLButtonElement => getByTestId('calculate-btn') as HTMLButtonElement;

  const fillValidForm = (): void => {
    component.form.patchValue({
      gustSpeed: 100,
      windIncidence: 90,
      terrainRoughness: 'IIIa',
      supportHeight: 42.5
    });
    fixture.detectChanges();
  };

  const calculate = async (): Promise<void> => {
    calculateButton().click();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    workerReady = new BehaviorSubject<boolean>(true);
    workerPythonServiceMock = {
      ready$: workerReady.asObservable(),
      runTask: vi.fn().mockResolvedValue({
        result: { engineeringSpeed: 8.14, cablePressure: 90.4 },
        error: null,
        diagnostics: []
      })
    };
    notificationServiceMock = { error: vi.fn() };
    loggerMock = { error: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: EN_LANG, fr: FR_LANG },
          translocoConfig: { availableLangs: ['en', 'fr'], defaultLang: 'en' },
          preloadLangs: true
        }),
        WindPressureConversionComponent
      ],
      providers: [
        { provide: WorkerPythonService, useValue: workerPythonServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock },
        { provide: LoggerService, useValue: loggerMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(WindPressureConversionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe('defaults', () => {
    it('AC2-AC5: leaves the gust, incidence, roughness and height empty', () => {
      expect(component.form.getRawValue()).toMatchObject({
        gustSpeed: null,
        windIncidence: null,
        terrainRoughness: null,
        supportHeight: null
      });
    });

    it('AC4: offers the 5 roughness categories', () => {
      expect(component.roughnessOptions().map((option) => option.value)).toEqual(['0', 'II', 'IIIa', 'IIIb', 'IV']);
    });

    it('AC4: gives the roughness options a translated label, updated on language change', () => {
      const labels = (): string[] => component.roughnessOptions().map((option) => option.label);
      expect(labels()[0]).toBe('0 - Sea');

      TestBed.inject(TranslocoService).setActiveLang('fr');

      expect(labels().slice(0, 2)).toEqual(['0 - Mer', 'II - Campagne ouverte']);
    });

    it('AC4: exposes the translated labels as the accessible names of the roughness options', async () => {
      fixture.debugElement.query(By.directive(Select)).componentInstance.show();
      fixture.detectChanges();
      await fixture.whenStable();

      const names = Array.from(document.body.querySelectorAll('[role="option"]')).map((option) =>
        option.getAttribute('aria-label')
      );
      document.body.querySelectorAll('.p-select-overlay').forEach((overlay) => overlay.remove());
      expect(names).toEqual(component.roughnessOptions().map((option) => option.label));
    });

    it('AC7-AC8: defaults to the 225 / 400 KV voltage and the weak winds coefficient', () => {
      expect(component.form.getRawValue()).toMatchObject({
        constructionVoltage: '225-400',
        forceCoefficient: 'weak'
      });
    });

    it('AC11: hides the results frame', () => {
      expect(getByTestId('results-frame')).toBeNull();
    });

    it('AC14: starts with an empty comment', () => {
      expect(component.commentControl.value).toBe('');
    });
  });

  describe('validation', () => {
    it.each([
      ['gustSpeed', 301, 'Max. value: 300'],
      ['gustSpeed', 10.5, 'Max. decimals: 0'],
      ['gustSpeed', -1, 'Min. value: 0'],
      ['windIncidence', 91, 'Max. value: 90'],
      ['supportHeight', 200.01, 'Max. value: 200']
    ] as const)('AC2/AC3/AC5: shows an error for %s = %s', (field, value, message) => {
      component.form.controls[field].setValue(value);
      component.form.controls[field].markAsDirty();
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain(message);
    });

    it('AC5: accepts 2 decimals for the support height and rejects 3', () => {
      component.form.controls.supportHeight.setValue(12.34);
      expect(component.form.controls.supportHeight.valid).toBe(true);

      component.form.controls.supportHeight.setValue(12.345);
      expect(component.form.controls.supportHeight.errors).toHaveProperty('maxDecimals');
    });

    it('AC2/AC3: accepts the bounds 0, 300 and 90', () => {
      component.form.patchValue({ gustSpeed: 0, windIncidence: 90 });
      expect(component.form.controls.gustSpeed.valid).toBe(true);
      expect(component.form.controls.windIncidence.valid).toBe(true);

      component.form.patchValue({ gustSpeed: 300 });
      expect(component.form.controls.gustSpeed.valid).toBe(true);
    });
  });

  describe('Calculate button', () => {
    it('AC9: is disabled while the required fields are empty', () => {
      expect(calculateButton().disabled).toBe(true);
    });

    it('AC9: stays disabled while a field is out of its bounds', () => {
      fillValidForm();
      component.form.controls.gustSpeed.setValue(301);
      fixture.detectChanges();

      expect(calculateButton().disabled).toBe(true);
    });

    it('AC9: is enabled once the 6 fields are valid', () => {
      fillValidForm();

      expect(calculateButton().disabled).toBe(false);
    });

    it('keeps "Calculate" disabled until the Python worker is ready, then enables it', () => {
      workerReady.next(false);
      fillValidForm();
      expect(calculateButton().disabled).toBe(true);

      workerReady.next(true);
      fixture.detectChanges();
      expect(calculateButton().disabled).toBe(false);
    });

    it('AC16: keeps the report button of the results frame disabled', async () => {
      expect(getByTestId('report-btn')).toBeNull();
      fillValidForm();
      await calculate();

      expect((getByTestId('report-btn') as HTMLButtonElement).disabled).toBe(true);
    });
  });

  describe('calculation', () => {
    it('AC10: sends the form to the task (km/h, roughness id, voltage id, force coefficient id)', async () => {
      fillValidForm();

      await calculate();

      expect(workerPythonServiceMock.runTask).toHaveBeenCalledExactlyOnceWith(Task.convertWindSpeedToPressure, {
        gustSpeed: 100,
        windIncidence: 90,
        terrainRoughness: 'IIIa',
        supportHeight: 42.5,
        constructionVoltage: '225-400',
        forceCoefficient: 'weak'
      });
    });

    it('does not call the task when the form is invalid', async () => {
      await component.calculate();

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
    });

    it('AC10-AC13: displays the speed with 1 decimal and the pressure with 0 decimal, with the pressure label', async () => {
      fillValidForm();

      await calculate();

      expect(getByTestId('engineering-speed-value')?.textContent).toContain('8.1');
      expect(getByTestId('engineering-speed-value')?.textContent).not.toContain('8.14');
      expect(getByTestId('engineering-speed-value')?.textContent).toContain('m/s');
      expect(getByTestId('cable-pressure-value')?.textContent?.trim()).toBe('90\u00a0Pa');
      expect(getByTestId('results-frame')?.textContent).toContain('Pressure on the cables');
      expect(getByTestId('results-announcement')?.textContent).toContain('Speed 8.1, pressure 90');
    });

    it('AC11: hides the results when a field changes afterwards', async () => {
      fillValidForm();
      await calculate();
      expect(getByTestId('results-frame')).not.toBeNull();

      component.form.controls.supportHeight.setValue(43);
      fixture.detectChanges();

      expect(getByTestId('results-frame')).toBeNull();
    });

    it('locks the form and shows the loading state during the calculation, then unlocks it', async () => {
      let resolveTask!: (value: unknown) => void;
      workerPythonServiceMock.runTask.mockReturnValue(new Promise((resolve) => (resolveTask = resolve)));
      fillValidForm();

      const pending = component.calculate();
      fixture.detectChanges();
      expect(component.form.disabled).toBe(true);
      expect(component.isCalculating()).toBe(true);

      resolveTask({ result: { engineeringSpeed: 1, cablePressure: 2 }, error: null, diagnostics: [] });
      await pending;
      fixture.detectChanges();

      expect(component.form.enabled).toBe(true);
      expect(component.isCalculating()).toBe(false);
      expect(getByTestId('results-frame')).not.toBeNull();
    });

    it('AC11: shows an error toast, logs and keeps the results hidden when the task returns an error', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({ result: null, error: 'boom', diagnostics: [] });
      fillValidForm();

      await calculate();

      expect(notificationServiceMock.error).toHaveBeenCalledWith('Conversion failed');
      expect(loggerMock.error).toHaveBeenCalled();
      expect(getByTestId('results-frame')).toBeNull();
      expect(component.form.enabled).toBe(true);
    });

    it('AC11: shows an error toast and keeps the results hidden when the task rejects', async () => {
      workerPythonServiceMock.runTask.mockRejectedValue(new Error('worker crashed'));
      fillValidForm();

      await calculate();

      expect(notificationServiceMock.error).toHaveBeenCalledWith('Conversion failed');
      expect(loggerMock.error).toHaveBeenCalled();
      expect(getByTestId('results-frame')).toBeNull();
      expect(component.form.enabled).toBe(true);
    });
  });

  describe('comment', () => {
    const typeComment = (text: string): void => {
      const textarea = getByTestId('comment-textarea') as HTMLTextAreaElement;
      textarea.value = text;
      textarea.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };

    beforeEach(async () => {
      fillValidForm();
      await calculate();
    });

    it('AC15: updates the counter at each input', () => {
      expect(getByTestId('comment-counter')?.textContent?.trim()).toBe('0 / 1000 characters');

      typeComment('abc');

      expect(getByTestId('comment-counter')?.textContent?.trim()).toBe('3 / 1000 characters');
    });

    it('AC14: limits the comment to 1000 characters', () => {
      expect(getByTestId('comment-textarea')?.getAttribute('maxlength')).toBe(String(COMMENT_MAX_LENGTH));

      typeComment('a'.repeat(COMMENT_MAX_LENGTH + 1));

      expect(component.commentControl.invalid).toBe(true);
    });

    it('does not hide the results when typed', () => {
      typeComment('a comment');

      expect(getByTestId('results-frame')).not.toBeNull();
    });
  });

  describe('diagram and links', () => {
    it('AC6: shows the French diagram, then the English one after a language change', async () => {
      TestBed.inject(TranslocoService).setActiveLang('fr');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(getByTestId('wind-diagram')?.getAttribute('src')).toBe('img/convert-wind_v2.svg');

      TestBed.inject(TranslocoService).setActiveLang('en');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(getByTestId('wind-diagram')?.getAttribute('src')).toBe('img/convert-wind_v2.en.svg');
    });

    it('opens the Météo France link in a new tab without leaking the opener', () => {
      const link = getByTestId('meteo-france-link');

      expect(link?.getAttribute('target')).toBe('_blank');
      expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    });
  });
});
