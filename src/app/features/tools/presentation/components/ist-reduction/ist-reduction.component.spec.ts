/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { BehaviorSubject, Observable } from 'rxjs';
import { CablesService } from '@shared/catalog/services/cables.service';
import { LinesService } from '@shared/catalog/services/lines.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { COMMENT_MAX_LENGTH } from '@features/tools/presentation/tools-shared.constantes';
import { IstReductionComponent } from './ist-reduction.component';

const EN_LANG = {
  'common.calculate': 'Calculate',
  'common.report': 'Report',
  'common.results': 'Results:',
  'common.comment-label': 'Comment',
  'common.comment-placeholder': 'Add a comment',
  'common.comment-counter': '{{ count }} / {{ max }} characters',
  'tools.ist-reduction.results-subtitle': 'Reduced IST',
  'tools.ist-reduction.results-placeholder-warning': 'Placeholder values',
  'tools.ist-reduction.results-announcement':
    'Winter {{ winter }}, intermediate {{ intermediate }}, summer {{ summer }}',
  'tools.ist-reduction.calculation-failed': 'Calculation failed',
  'common.cable-name-label': 'Cable name',
  'common.link-adr-label': 'Link - ADR',
  'common.lit-adr-label': 'LIT - ADR',
  'common.celsius-unit': '°C',
  'common.speed-ms-unit': 'm/s',
  'common.ampere-unit': 'A',
  'common.solar-flux-unit': 'W/m²',
  'common.season-winter': 'Winter',
  'common.season-intermediate': 'Intermediate season',
  'common.season-summer': 'Summer',
  'common.min-value-error': 'Min. value: {{ min }}',
  'common.max-value-error': 'Max. value: {{ max }}',
  'common.max-decimals-error': 'Max. decimals: {{ maxDecimals }}',
  'common.required': 'Required',
  'tools.ist-reduction.sleeves-warning': 'Only for sleeves',
  'tools.ist-reduction.measured-intensity-help': 'In a single cable',
  'tools.ist-reduction.default-value-help': 'Default value: {{ value }} {{ unit }}'
};

const CABLES = [{ name: 'Cable B' }, { name: 'Cable A' }, { name: 'Cable B' }];
const REDUCED_IST = { istReductionWinter: 1234.56, istReductionIntermediate: 1000.4, istReductionSummer: 800.6 };
const LINES = [
  { link_adr: 'Link 2', lit_adr: 'LIT 2' },
  { link_adr: 'Link 1', lit_adr: 'LIT 2' },
  { link_adr: 'Link 1', lit_adr: '' },
  { link_adr: '', lit_adr: 'LIT 1' }
];

describe('IstReductionComponent', () => {
  let component: IstReductionComponent;
  let fixture: ComponentFixture<IstReductionComponent>;
  let cablesServiceMock: { getCables: ReturnType<typeof vi.fn>; getCable: ReturnType<typeof vi.fn> };
  let linesServiceMock: { getLines: ReturnType<typeof vi.fn> };
  let loggerMock: { error: ReturnType<typeof vi.fn> };
  let notificationServiceMock: { error: ReturnType<typeof vi.fn> };
  let workerPythonServiceMock: { runTask: ReturnType<typeof vi.fn>; ready$: Observable<boolean> };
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

  const createComponent = async (): Promise<void> => {
    fixture = TestBed.createComponent(IstReductionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    cablesServiceMock = {
      getCables: vi.fn().mockResolvedValue(CABLES),
      getCable: vi.fn().mockImplementation(async (name: string) => ({ name, section: 600 }))
    };
    linesServiceMock = { getLines: vi.fn().mockResolvedValue(LINES) };
    loggerMock = { error: vi.fn() };
    notificationServiceMock = { error: vi.fn() };
    workerReady = new BehaviorSubject<boolean>(true);
    workerPythonServiceMock = {
      ready$: workerReady.asObservable(),
      runTask: vi.fn().mockResolvedValue({ result: REDUCED_IST, error: null, diagnostics: [] })
    };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: EN_LANG },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        IstReductionComponent
      ],
      providers: [
        { provide: CablesService, useValue: cablesServiceMock },
        { provide: LinesService, useValue: linesServiceMock },
        { provide: LoggerService, useValue: loggerMock },
        { provide: NotificationService, useValue: notificationServiceMock },
        { provide: WorkerPythonService, useValue: workerPythonServiceMock }
      ]
    }).compileComponents();
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe('defaults', () => {
    beforeEach(createComponent);

    it('prefills the thermal limit, the wind speed, and the temperature and solar flux of every season', () => {
      expect(component.form.getRawValue()).toEqual({
        cableName: null,
        linkAdr: null,
        litAdr: null,
        measuredIntensity: null,
        measuredTemperatureDelta: null,
        thermalLimit: 100,
        windSpeed: 0.6,
        winter: { ambientTemperature: 10, solarFlux: 400 },
        intermediate: { ambientTemperature: 20, solarFlux: 600 },
        summer: { ambientTemperature: 30, solarFlux: 30 }
      });
    });

    it('shows the default value help of the prefilled fields', () => {
      expect(getByTestId('thermal-limit-help')?.textContent?.trim()).toBe('Default value: 100 °C');
      expect(getByTestId('wind-speed-help')?.textContent?.trim()).toBe('Default value: 0.6 m/s');
      expect(getByTestId('temperature-winter-help')?.textContent?.trim()).toBe('Default value: 10 °C');
      expect(getByTestId('flux-summer-help')?.textContent?.trim()).toBe('Default value: 30 W/m²');
    });

    it('is invalid until the cable, the intensity and the temperature delta are filled', () => {
      expect(component.form.valid).toBe(false);
      component.form.patchValue({ cableName: 'Cable A', measuredIntensity: 500, measuredTemperatureDelta: 12.5 });
      expect(component.form.valid).toBe(true);
    });

    it('renders the warning, the 3 seasons of the temperature group and of the solar flux group', () => {
      expect(getByTestId('sleeves-warning')?.textContent).toContain('Only for sleeves');
      for (const season of ['winter', 'intermediate', 'summer']) {
        expect(getByTestId(`temperature-${season}-input`)).toBeTruthy();
        expect(getByTestId(`flux-${season}-input`)).toBeTruthy();
      }
      expect(getByTestId('intensity-help')?.textContent?.trim()).toBe('In a single cable');
    });
  });

  describe('catalog lists', () => {
    it('lists the cables, links and LITs once each, sorted, ignoring empty values', async () => {
      await createComponent();

      expect(component.cableOptions().map((option) => option.value)).toEqual(['Cable A', 'Cable B']);
      expect(component.linkOptions().map((option) => option.value)).toEqual(['Link 1', 'Link 2']);
      expect(component.litOptions().map((option) => option.value)).toEqual(['LIT 1', 'LIT 2']);
    });

    it('loads each catalog once and selects nothing by default', async () => {
      await createComponent();

      expect(cablesServiceMock.getCables).toHaveBeenCalledTimes(1);
      expect(linesServiceMock.getLines).toHaveBeenCalledTimes(1);
      expect(component.form.controls.cableName.value).toBeNull();
      expect(component.form.controls.linkAdr.value).toBeNull();
      expect(component.form.controls.litAdr.value).toBeNull();
    });

    it('logs the failure and offers no option when a catalog cannot be read', async () => {
      cablesServiceMock.getCables.mockRejectedValue(new Error('IndexedDB unavailable'));

      await createComponent();

      expect(component.cableOptions()).toEqual([]);
      expect(component.linkOptions().length).toBe(2);
      expect(loggerMock.error).toHaveBeenCalledTimes(1);
    });

    it('requires the cable but not the link nor the LIT', async () => {
      await createComponent();
      const { cableName, linkAdr, litAdr } = component.form.controls;

      expect(cableName.hasError('required')).toBe(true);
      expect(linkAdr.valid).toBe(true);
      expect(litAdr.valid).toBe(true);

      cableName.setValue('Cable A');
      expect(cableName.valid).toBe(true);
    });
  });

  describe('number fields limits', () => {
    beforeEach(createComponent);

    const getControl = (path: string) => component.form.get(path)!;

    // [path, accepted values, refused values]
    it.each([
      ['measuredIntensity', [0, 4000], [-1, 4001, 10.5]],
      ['measuredTemperatureDelta', [-300, 300, 12.34], [-300.01, 300.01, 1.234]],
      ['thermalLimit', [-50, 100, 1000, 12.34], [1.234]],
      ['windSpeed', [0, 20, 0.6], [-0.1, 20.1, 0.55]],
      ['winter.ambientTemperature', [0, 250, 10.25], [-1, 250.01, 10.255]],
      ['intermediate.ambientTemperature', [-50, 99], [-51, 100, 20.5]],
      ['summer.ambientTemperature', [-50, 99], [-51, 100, 30.5]],
      ['winter.solarFlux', [0, 1500], [-1, 1501, 400.5]],
      ['intermediate.solarFlux', [0, 1500], [-1, 1501, 600.5]],
      ['summer.solarFlux', [0, 1500], [-1, 1501, 30.5]]
    ] as [string, number[], number[]][])('%s accepts its bounds and refuses values outside', (path, valid, invalid) => {
      const control = getControl(path);

      for (const value of valid) {
        control.setValue(value);
        expect(control.valid, `${path} = ${value} should be accepted`).toBe(true);
      }
      for (const value of invalid) {
        control.setValue(value);
        expect(control.valid, `${path} = ${value} should be refused`).toBe(false);
      }
    });

    it.each(['measuredIntensity', 'measuredTemperatureDelta', 'thermalLimit', 'windSpeed', 'winter.solarFlux'])(
      '%s is mandatory',
      (path) => {
        const control = getControl(path);
        control.setValue(null);
        expect(control.hasError('required')).toBe(true);
      }
    );

    it('shows the error of a touched field only', () => {
      expect(getByTestId('intensity-input')?.getAttribute('aria-invalid')).toBeNull();

      component.form.controls.measuredIntensity.setValue(5000);
      component.form.controls.measuredIntensity.markAsTouched();
      fixture.detectChanges();

      expect(getByTestId('intensity-input')?.getAttribute('aria-invalid')).toBe('true');
      expect(fixture.nativeElement.querySelector('#ist-reduction-intensity-error')?.textContent).toContain(
        'Max. value: 4000'
      );
    });
  });

  describe('calculation', () => {
    const calculateButton = (): HTMLButtonElement => getByTestId('calculate-btn') as HTMLButtonElement;

    const fillValidForm = (): void => {
      component.form.patchValue({ cableName: 'Cable A', measuredIntensity: 500, measuredTemperatureDelta: 12.5 });
      fixture.detectChanges();
    };

    const calculate = async (): Promise<void> => {
      calculateButton().click();
      await fixture.whenStable();
      fixture.detectChanges();
    };

    beforeEach(createComponent);

    describe('Calculate button', () => {
      it('is disabled while the input is incomplete', () => {
        expect(calculateButton().disabled).toBe(true);
      });

      it('is disabled while a field is out of its bounds', () => {
        fillValidForm();
        component.form.controls.measuredIntensity.setValue(4001);
        fixture.detectChanges();

        expect(calculateButton().disabled).toBe(true);
      });

      it('is disabled while the cable is not in the catalog', () => {
        fillValidForm();
        component.form.controls.cableName.setValue('Unknown cable');
        fixture.detectChanges();

        expect(calculateButton().disabled).toBe(true);
      });

      it('is enabled once the form is valid', () => {
        fillValidForm();

        expect(calculateButton().disabled).toBe(false);
      });

      it('stays disabled until the Python worker is ready, then enables', () => {
        workerReady.next(false);
        fillValidForm();
        expect(calculateButton().disabled).toBe(true);

        workerReady.next(true);
        fixture.detectChanges();
        expect(calculateButton().disabled).toBe(false);
      });
    });

    it('sends the complete cable and the 3 seasons to the task, without the link and the LIT', async () => {
      fillValidForm();
      component.form.patchValue({ linkAdr: 'Link 1', litAdr: 'LIT 1' });

      await calculate();

      expect(cablesServiceMock.getCable).toHaveBeenCalledExactlyOnceWith('Cable A');
      expect(workerPythonServiceMock.runTask).toHaveBeenCalledExactlyOnceWith(Task.calculateReducedIst, {
        cable: { name: 'Cable A', section: 600 },
        measuredIntensity: 500,
        measuredTemperatureDifference: 12.5,
        maxConductorTemperature: 100,
        windSpeed: 0.6,
        ambientTemperatureWinter: 10,
        ambientTemperatureIntermediate: 20,
        ambientTemperatureSummer: 30,
        solarIrradianceWinter: 400,
        solarIrradianceIntermediate: 600,
        solarIrradianceSummer: 30
      });
    });

    it('does not call the task when the form is invalid', async () => {
      await component.calculate();

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
      expect(component.form.controls.cableName.touched).toBe(true);
    });

    it('shows the results frame only after a calculation', async () => {
      fillValidForm();
      expect(getByTestId('results-frame')).toBeNull();

      await calculate();

      expect(getByTestId('results-frame')).not.toBeNull();
    });

    it('AC1: labels the results as provisional placeholder values, only once they are shown', async () => {
      fillValidForm();
      expect(getByTestId('results-placeholder-warning')).toBeNull();

      await calculate();

      expect(getByTestId('results-frame')?.contains(getByTestId('results-placeholder-warning'))).toBe(true);
      expect(getByTestId('results-placeholder-warning')?.textContent).toContain('Placeholder values');
    });

    it('displays each season in its own row, rounded to the integer, with the ampere unit', async () => {
      fillValidForm();

      await calculate();

      expect(getByTestId('result-winter')?.textContent?.trim()).toBe('1,235\u00a0A');
      expect(getByTestId('result-intermediate')?.textContent?.trim()).toBe('1,000\u00a0A');
      expect(getByTestId('result-summer')?.textContent?.trim()).toBe('801\u00a0A');
      expect(getByTestId('results-announcement')?.textContent).toContain(
        'Winter 1,235, intermediate 1,000, summer 801'
      );
    });

    it('keeps the raw value of the task and only rounds the display', async () => {
      fillValidForm();

      await calculate();

      expect(component.results()).toEqual({ winter: 1234.56, intermediate: 1000.4, summer: 800.6 });
    });

    it('hides the results when a field changes afterwards', async () => {
      fillValidForm();
      await calculate();
      expect(getByTestId('results-frame')).not.toBeNull();

      component.form.controls.measuredIntensity.setValue(501);
      fixture.detectChanges();

      expect(getByTestId('results-frame')).toBeNull();
    });

    it('locks the form and shows the loading state during the calculation, then unlocks it', async () => {
      let resolveTask!: (value: unknown) => void;
      workerPythonServiceMock.runTask.mockReturnValue(new Promise((resolve) => (resolveTask = resolve)));
      fillValidForm();

      const pending = component.calculate();
      await vi.waitFor(() => expect(workerPythonServiceMock.runTask).toHaveBeenCalled());
      expect(component.form.disabled).toBe(true);
      expect(component.isCalculating()).toBe(true);

      resolveTask({ result: REDUCED_IST, error: null, diagnostics: [] });
      await pending;
      fixture.detectChanges();

      expect(component.form.enabled).toBe(true);
      expect(component.isCalculating()).toBe(false);
      expect(getByTestId('results-frame')).not.toBeNull();
    });

    it('shows an error toast, logs and keeps the results hidden when the task returns an error', async () => {
      workerPythonServiceMock.runTask.mockResolvedValue({ result: null, error: 'boom', diagnostics: [] });
      fillValidForm();

      await calculate();

      expect(notificationServiceMock.error).toHaveBeenCalledWith('Calculation failed');
      expect(loggerMock.error).toHaveBeenCalled();
      expect(getByTestId('results-frame')).toBeNull();
      expect(component.form.enabled).toBe(true);
    });

    it('shows an error toast and keeps the results hidden when the task rejects', async () => {
      workerPythonServiceMock.runTask.mockRejectedValue(new Error('worker crashed'));
      fillValidForm();

      await calculate();

      expect(notificationServiceMock.error).toHaveBeenCalledWith('Calculation failed');
      expect(loggerMock.error).toHaveBeenCalled();
      expect(getByTestId('results-frame')).toBeNull();
      expect(component.form.enabled).toBe(true);
    });

    it('fails without calling the task when the cable cannot be read', async () => {
      cablesServiceMock.getCable.mockResolvedValue(undefined);
      fillValidForm();

      await calculate();

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
      expect(notificationServiceMock.error).toHaveBeenCalledWith('Calculation failed');
      expect(loggerMock.error).toHaveBeenCalled();
      expect(getByTestId('results-frame')).toBeNull();
      expect(component.form.enabled).toBe(true);
    });

    describe('comment and report', () => {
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

      it('starts empty with its counter at 0', () => {
        expect(component.commentControl.value).toBe('');
        expect(getByTestId('comment-counter')?.textContent?.trim()).toBe('0 / 1000 characters');
      });

      it('updates the counter at each input', () => {
        typeComment('abc');

        expect(getByTestId('comment-counter')?.textContent?.trim()).toBe('3 / 1000 characters');
      });

      it('limits the comment to 1000 characters', () => {
        expect(getByTestId('comment-textarea')?.getAttribute('maxlength')).toBe(String(COMMENT_MAX_LENGTH));

        typeComment('a'.repeat(COMMENT_MAX_LENGTH + 1));

        expect(component.commentControl.invalid).toBe(true);
      });

      it('does not hide the results when typed', () => {
        typeComment('a comment');

        expect(getByTestId('results-frame')).not.toBeNull();
      });

      it('keeps the report button disabled', () => {
        expect((getByTestId('report-btn') as HTMLButtonElement).disabled).toBe(true);
      });
    });
  });
});
