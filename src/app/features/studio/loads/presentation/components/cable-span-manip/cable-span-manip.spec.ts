import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi, type Mock } from 'vitest';
import { signal } from '@angular/core';
import { CableSpanManipComponent } from './cable-span-manip';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { CableSpanManipService } from '../../services/cableSpanManip.service';
import { ChainsService } from '@shared/catalog/services/chains.service';
import { Section } from '@shared/domain';
import { ChargeData } from '@shared/domain/models/charge.model';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { LoadFormsService } from '../../services/loadForms.service';
import { fakeFailedSaveLoadCase, fakeSaveLoadCase } from '@features/studio/loads/presentation/services/load-forms.mock';
import { SaveLoadCaseOptions } from '@features/studio/loads/presentation/services/load-forms.interfaces';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task, TaskError } from '@services/worker_python/tasks/types';

function createSignalMock<T>(initialValue: T) {
  let value = initialValue;
  const fn = vi.fn(() => value) as unknown as Mock<() => T> & { set: Mock<(v: T) => void> };
  fn.set = vi.fn((v: T) => {
    value = v;
  });
  return fn;
}

const mockSection: Partial<Section> = {
  uuid: 'section-uuid-1',
  supports: [
    { uuid: 'support-uuid-1', number: 'PA1', armLength: 2, spanLength: 100 } as Section['supports'][0],
    { uuid: 'support-uuid-2', number: 'PA2', armLength: 3, spanLength: null } as Section['supports'][0]
  ],
  cable_span_manipulations: [],
  selected_cable_span_manipulation_uuid: null,
  selected_charge_uuid: 'charge-uuid-1',
  start_azimuth: null
};

describe('CableSpanManipComponent', () => {
  let component: CableSpanManipComponent;
  let fixture: ComponentFixture<CableSpanManipComponent>;
  let mockPlotService: vi.Mocked<PlotService>;
  let mockPlotSpanService: vi.Mocked<PlotSpanService>;
  let mockCableSpanManipService: vi.Mocked<CableSpanManipService>;
  let mockChainsService: { getChains: vi.Mock };
  let mockLoadFormsService: vi.Mocked<LoadFormsService>;
  let mockWorkerPythonService: { runTask: Mock };

  const getByTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    mockPlotService = {
      study: createSignalMock(null),
      loading: signal(false),
      plotOptions: createSignalMock({ startSupport: 0, endSupport: 1 }),
      plotOptionsChange: vi.fn()
    } as unknown as vi.Mocked<PlotService>;

    mockPlotSpanService = {
      section: createSignalMock<Partial<Section> | null>(mockSection),
      getSupportIndex: vi.fn().mockReturnValue(0),
      getSupportOptions: vi.fn().mockReturnValue([
        { label: 'PA1', value: 'LEFT' },
        { label: 'PA2', value: 'RIGHT' }
      ]),
      getSpanOptions: signal([{ label: 'PA1 - PA2', value: 'support-uuid-1' }])
    } as unknown as vi.Mocked<PlotSpanService>;

    mockCableSpanManipService = {
      save: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      deleteFromCharge: vi.fn().mockResolvedValue(false),
      clearPersistedFormData: vi.fn(),
      reloadSection: vi.fn().mockResolvedValue(undefined),
      selectedSpanUuid: signal<string | null>(null),
      clearSelectedSpan: vi.fn(() => mockCableSpanManipService.selectedSpanUuid.set(null))
    } as unknown as vi.Mocked<CableSpanManipService>;

    mockChainsService = {
      getChains: vi.fn().mockResolvedValue([])
    };

    mockLoadFormsService = {
      calculateLoad: vi.fn().mockResolvedValue(undefined),
      restoredLoadCase: signal(0),
      calculationError: signal(null),
      saveTemporaryLoadDataInSection: vi.fn(fakeSaveLoadCase(mockPlotService))
    } as unknown as vi.Mocked<LoadFormsService>;

    mockWorkerPythonService = { runTask: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [
        CableSpanManipComponent,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              common: {
                'min-value-error': 'Min. value: {{ min }}',
                'max-value-error': 'Max. value: {{ max }}',
                'max-decimals-error': 'Max decimals: {{ maxDecimals }}'
              }
            }
          },
          translocoConfig: {
            availableLangs: ['en'],
            defaultLang: 'en'
          },
          preloadLangs: true
        })
      ],
      providers: [
        { provide: PlotService, useValue: mockPlotService },
        { provide: PlotSpanService, useValue: mockPlotSpanService },
        { provide: CableSpanManipService, useValue: mockCableSpanManipService },
        { provide: ChainsService, useValue: mockChainsService },
        { provide: LoadFormsService, useValue: mockLoadFormsService },
        { provide: WorkerPythonService, useValue: mockWorkerPythonService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CableSpanManipComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — form structure
  // ---------------------------------------------------------------------------
  describe('HTML rendering - form structure', () => {
    it('should render the form', () => {
      const form = getByTestId('cable-span-manip-form');
      expect(form).toBeTruthy();
      expect(form?.tagName).toBe('FORM');
    });

    it('should render the zoom button', () => {
      const btn = getByTestId('cable-span-manip-zoom');
      expect(btn).toBeTruthy();
      expect(btn?.tagName).toBe('BUTTON');
    });

    it('should render the reset button', () => {
      const btn = getByTestId('cable-span-manip-reset');
      expect(btn).toBeTruthy();
      expect(btn?.tagName).toBe('BUTTON');
    });

    it('should render the span select', () => {
      const select = getByTestId('cable-span-manip-scope');
      expect(select).toBeTruthy();
    });

    it('should render the reference support select', () => {
      const select = getByTestId('cable-span-manip-reference-support');
      expect(select).toBeTruthy();
    });

    it('should render the distance to ref support input', () => {
      const input = getByTestId('cable-span-manip-dist-ref-support') as HTMLInputElement;
      expect(input).toBeTruthy();
      expect(input?.tagName).toBe('INPUT');
    });

    it('should render the cable manip type select', () => {
      const select = getByTestId('cable-span-manip-type');
      expect(select).toBeTruthy();
    });

    it('should render the cable manip method select', () => {
      const select = getByTestId('cable-span-manip-method');
      expect(select).toBeTruthy();
    });

    it('should render the lateral distance input', () => {
      const input = getByTestId('cable-span-manip-lateral-dist') as HTMLInputElement;
      expect(input).toBeTruthy();
      expect(input?.tagName).toBe('INPUT');
    });

    it('should render the altitude input', () => {
      const input = getByTestId('cable-span-manip-altitude') as HTMLInputElement;
      expect(input).toBeTruthy();
      expect(input?.tagName).toBe('INPUT');
    });

    it('should render the distance calculation button as disabled', () => {
      const btn = getByTestId('cable-span-manip-dist-calc-btn') as HTMLButtonElement;
      expect(btn).toBeTruthy();
      expect(btn.disabled).toBe(true);
    });

    it('should render the distance result read-only field', () => {
      const dd = getByTestId('cable-span-manip-dist-result');
      expect(dd).toBeTruthy();
      expect(dd?.textContent?.trim()).toBe('- m');
    });

    it('should render the anchoring select', () => {
      const select = getByTestId('cable-span-manip-anchoring');
      expect(select).toBeTruthy();
    });

    it('AC1: should not render the save button', () => {
      expect(getByTestId('cable-span-manip-save')).toBeNull();
    });

    it('should render the delete button', () => {
      const btn = getByTestId('cable-span-manip-delete');
      expect(btn).toBeTruthy();
      expect(btn?.tagName).toBe('BUTTON');
    });

    it('should render the calculate button', () => {
      const btn = getByTestId('cable-span-manip-calculate');
      expect(btn).toBeTruthy();
      expect(btn?.tagName).toBe('BUTTON');
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — conditional sections
  // ---------------------------------------------------------------------------
  describe('HTML rendering - conditional anchoring sections', () => {
    it('should render sling length when anchoring is with_sling', () => {
      expect(getByTestId('cable-span-manip-sling-length')).toBeTruthy();
    });

    it('should not render chain fields when anchoring is with_sling', () => {
      expect(getByTestId('cable-span-manip-chain-name')).toBeNull();
      expect(getByTestId('cable-span-manip-chain-length')).toBeNull();
    });
  });

  describe('HTML rendering - isWithCrane conditional', () => {
    it('should render the longitudinal distance input when cableManipType is with_a_crane', () => {
      expect(getByTestId('cable-span-manip-longitudinal-dist')).toBeTruthy();
      expect(getByTestId('cable-span-manip-longitudinal-dist-readonly')).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — validation error messages
  // ---------------------------------------------------------------------------
  describe('HTML rendering - validation error messages', () => {
    // p-message error blocks are identified by their `id` attribute, not `data-testid`.
    const getById = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`#${id}`);

    it('should not render any distanceToRefSupport error message when the value is valid', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
      component.form.controls.distanceToRefSupport.setValue(10);
      fixture.detectChanges();
      expect(getById('distanceToRefSupport-error-min')).toBeNull();
      expect(getById('distanceToRefSupport-error-max')).toBeNull();
      expect(getById('distanceToRefSupport-error-maxDecimals')).toBeNull();
    });

    it('should render the min error message when distanceToRefSupport is below the dynamic minimum', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
      component.form.controls.distanceToRefSupport.setValue(-999);
      fixture.detectChanges();
      const message = getById('distanceToRefSupport-error-min');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain(String(component.distRefSupportMin()));
    });

    it('should render the max error message when distanceToRefSupport is above the dynamic maximum', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
      component.form.controls.distanceToRefSupport.setValue(999);
      fixture.detectChanges();
      const message = getById('distanceToRefSupport-error-max');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain(String(component.distRefSupportMax()));
    });

    it('should render the maxDecimals error message when distanceToRefSupport has more than two decimals', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
      component.form.controls.distanceToRefSupport.setValue(1.234);
      fixture.detectChanges();
      expect(getById('distanceToRefSupport-error-maxDecimals')).toBeTruthy();
    });

    it('should render the min error message when longitudinalDistance is below -100', () => {
      component.form.controls.longitudinalDistance.setValue(-101);
      fixture.detectChanges();
      const message = getById('longitudinalDistance-error-min');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('-100');
    });

    it('should render the max error message when longitudinalDistance is above 5000', () => {
      component.form.controls.longitudinalDistance.setValue(5001);
      fixture.detectChanges();
      const message = getById('longitudinalDistance-error-max');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('5000');
    });

    it('should render the maxDecimals error message when longitudinalDistance has more than two decimals', () => {
      component.form.controls.longitudinalDistance.setValue(1.234);
      fixture.detectChanges();
      expect(getById('longitudinalDistance-error-maxDecimals')).toBeTruthy();
    });

    it('should render the min error message when lateralDistance is below -100', () => {
      component.form.controls.lateralDistance.setValue(-101);
      fixture.detectChanges();
      const message = getById('lateralDistance-error-min');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('-100');
    });

    it('should render the max error message when lateralDistance is above 100', () => {
      component.form.controls.lateralDistance.setValue(101);
      fixture.detectChanges();
      const message = getById('lateralDistance-error-max');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('100');
    });

    it('should render the maxDecimals error message when lateralDistance has more than two decimals', () => {
      component.form.controls.lateralDistance.setValue(1.234);
      fixture.detectChanges();
      expect(getById('lateralDistance-error-maxDecimals')).toBeTruthy();
    });

    it('should render the min error message when altitude is below -100', () => {
      component.form.controls.altitude.setValue(-101);
      fixture.detectChanges();
      const message = getById('altitude-error-min');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('-100');
    });

    it('should render the max error message when altitude is above 9000', () => {
      component.form.controls.altitude.setValue(9001);
      fixture.detectChanges();
      const message = getById('altitude-error-max');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('9000');
    });

    it('should render the maxDecimals error message when altitude has more than two decimals', () => {
      component.form.controls.altitude.setValue(1.234);
      fixture.detectChanges();
      expect(getById('altitude-error-maxDecimals')).toBeTruthy();
    });

    it('should render the min error message when slingLength is below 0', () => {
      component.form.controls.slingLength.setValue(-1);
      fixture.detectChanges();
      const message = getById('slingLength-error-min');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('0');
    });

    it('should render the max error message when slingLength is above 99', () => {
      component.form.controls.slingLength.setValue(100);
      fixture.detectChanges();
      const message = getById('slingLength-error-max');
      expect(message).toBeTruthy();
      expect(message?.textContent).toContain('99');
    });

    it('should render the maxDecimals error message when slingLength has more than two decimals', () => {
      component.form.controls.slingLength.setValue(1.234);
      fixture.detectChanges();
      expect(getById('slingLength-error-maxDecimals')).toBeTruthy();
    });

    it('should not render any sling length error message once the value becomes valid again', () => {
      component.form.controls.slingLength.setValue(100);
      fixture.detectChanges();
      expect(getById('slingLength-error-max')).toBeTruthy();
      component.form.controls.slingLength.setValue(5);
      fixture.detectChanges();
      expect(getById('slingLength-error-max')).toBeNull();
    });

    describe('chain fields (anchoring = with_chain)', () => {
      beforeEach(() => {
        fixture = TestBed.createComponent(CableSpanManipComponent);
        component = fixture.componentInstance;
        component.form.controls.anchoring.enable();
        component.form.controls.anchoring.setValue('with_chain');
        fixture.detectChanges();
      });

      it('should render the maxDecimals error message when chainLength has more than two decimals', () => {
        component.form.controls.chainLength.setValue(1.234);
        fixture.detectChanges();
        expect(getById('chainLength-error-maxDecimals')).toBeTruthy();
      });

      it('should render the maxDecimals error message when chainWeight has more than two decimals', () => {
        component.form.controls.chainWeight.setValue(1.234);
        fixture.detectChanges();
        expect(getById('chainWeight-error-maxDecimals')).toBeTruthy();
      });

      it('should render the maxDecimals error message when chainSurface has more than two decimals', () => {
        component.form.controls.chainSurface.setValue(1.234);
        fixture.detectChanges();
        expect(getById('chainSurface-error-maxDecimals')).toBeTruthy();
      });

      it('should render the maxDecimals error message when counterWeight has more than two decimals', () => {
        component.form.controls.counterWeight.setValue(1.234);
        fixture.detectChanges();
        expect(getById('counterWeight-error-maxDecimals')).toBeTruthy();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — button states
  // ---------------------------------------------------------------------------
  describe('HTML rendering - button states', () => {
    it('should disable calculate button when form is invalid', () => {
      component.form.controls.spanUuid.setValue(null);
      component.form.controls.referenceSupport.setValue(null);
      fixture.detectChanges();
      const btn = getByTestId('cable-span-manip-calculate') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('AC3: should enable calculate button on a valid unchanged form', () => {
      component.form.patchValue({
        spanUuid: 'support-uuid-1',
        distanceToRefSupport: 0,
        lateralDistance: 0,
        altitude: 0,
        slingLength: 5
      });
      component.form.controls.referenceSupport.enable();
      component.form.controls.referenceSupport.setValue('LEFT');
      component.isDirtySinceLastSave.set(false);
      fixture.detectChanges();
      const btn = getByTestId('cable-span-manip-calculate') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    it('should disable delete button when no manipulation is saved for the span', () => {
      const btn = getByTestId('cable-span-manip-delete') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('should enable delete button when a manipulation is saved', () => {
      component.canDelete.set(true);
      fixture.detectChanges();
      const btn = getByTestId('cable-span-manip-delete') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    it('should disable zoom button when no scope is selected', () => {
      component.form.controls.spanUuid.setValue(null);
      fixture.detectChanges();
      const btn = getByTestId('cable-span-manip-zoom') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('should enable zoom button when a scope is selected and not loading', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.isLoading.set(false);
      fixture.detectChanges();
      const btn = getByTestId('cable-span-manip-zoom') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    it('should disable buttons when isLoading is true', () => {
      component.form.patchValue({
        spanUuid: 'support-uuid-1',
        distanceToRefSupport: 0,
        lateralDistance: 0,
        altitude: 0,
        slingLength: 5
      });
      component.form.controls.referenceSupport.enable();
      component.form.controls.referenceSupport.setValue('LEFT');
      component.isDirtySinceLastSave.set(true);
      component.isLoading.set(true);
      fixture.detectChanges();

      const calculate = getByTestId('cable-span-manip-calculate') as HTMLButtonElement;
      const reset = getByTestId('cable-span-manip-reset') as HTMLButtonElement;
      const zoom = getByTestId('cable-span-manip-zoom') as HTMLButtonElement;

      expect(calculate.disabled).toBe(true);
      expect(reset.disabled).toBe(true);
      expect(zoom.disabled).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — accessibility
  // ---------------------------------------------------------------------------
  describe('HTML rendering - accessibility', () => {
    it('should not set aria-busy when not loading', () => {
      const form = getByTestId('cable-span-manip-form');
      expect(form?.getAttribute('aria-busy')).toBe('false');
    });

    it('should set aria-busy when loading', () => {
      component.isLoading.set(true);
      fixture.detectChanges();
      const form = getByTestId('cable-span-manip-form');
      expect(form?.getAttribute('aria-busy')).toBe('true');
    });
  });
  // ---------------------------------------------------------------------------
  // onScopeChange()
  // ---------------------------------------------------------------------------
  describe('onScopeChange()', () => {
    it('should disable referenceSupport and clear options when uuid is null', () => {
      component.form.controls.referenceSupport.enable();
      component.onScopeChange(null);
      expect(component.form.controls.referenceSupport.disabled).toBe(true);
      expect(component.supportRefOptions()).toHaveLength(0);
    });

    it('should enable referenceSupport and set options when valid uuid is given', () => {
      component.onScopeChange('support-uuid-1');
      expect(component.form.controls.referenceSupport.enabled).toBe(true);
      expect(component.supportRefOptions().length).toBeGreaterThan(0);
    });

    it('should update distRefSupportMin and distRefSupportMax from support data', () => {
      // distRefSupportMin/Max are computed from the scope form control value and section signal,
      // so both must be updated (as the real p-select does via formControlName + onChange).
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
      // armLength = 2, spanLength = 100 → min = -2, max = 102
      expect(component.distRefSupportMin()).toBe(-2);
      expect(component.distRefSupportMax()).toBe(102);
    });

    it('should not call plotOptionsChange when scope changes (zoom is explicit)', () => {
      vi.clearAllMocks();
      component.onScopeChange('support-uuid-1');
      expect(mockPlotService.plotOptionsChange).not.toHaveBeenCalled();
    });

    it('should set isDirtySinceLastSave to true for a new manipulation (no saved data)', () => {
      component.isDirtySinceLastSave.set(false);
      component.onScopeChange('support-uuid-1');
      expect(component.isDirtySinceLastSave()).toBe(true);
    });

    it('should set isDirtySinceLastSave to false when loading an existing manipulation', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        cable_span_manipulations: [
          {
            uuid: 'manip-uuid-1',
            spanUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            referenceSupport: 'LEFT',
            distanceToRefSupport: 0,
            cableManipType: 'with_a_crane',
            cableManipMethod: 'clamp',
            longitudinalDistance: 5,
            lateralDistance: 0,
            altitude: 0,
            anchoring: 'with_sling',
            chainName: null,
            chainLength: null,
            chainWeight: null,
            chainSurface: null,
            counterWeight: null,
            slingLength: 5
          }
        ]
      } as unknown as Section);
      component.isDirtySinceLastSave.set(true);
      component.onScopeChange('support-uuid-1');
      expect(component.isDirtySinceLastSave()).toBe(false);
    });

    it('should load saved manipulation values when one exists for the span', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        cable_span_manipulations: [
          {
            uuid: 'manip-uuid-1',
            spanUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            referenceSupport: 'RIGHT',
            distanceToRefSupport: 10,
            cableManipType: 'with_a_crane',
            cableManipMethod: 'clamp',
            longitudinalDistance: 5,
            lateralDistance: 2,
            altitude: 100,
            anchoring: 'with_sling',
            chainName: null,
            chainLength: null,
            chainWeight: null,
            chainSurface: null,
            counterWeight: null,
            slingLength: 3
          }
        ]
      } as unknown as Section);

      component.onScopeChange('support-uuid-1');

      expect(component.form.controls.referenceSupport.value).toBe('RIGHT');
      expect(component.form.controls.distanceToRefSupport.value).toBe(10);
      expect(component.form.controls.slingLength.value).toBe(3);
      expect(component.canDelete()).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // span pre-selection from the section plot
  // ---------------------------------------------------------------------------
  describe('span pre-selection from the plot', () => {
    beforeEach(() => {
      mockPlotSpanService.section.set({
        ...mockSection,
        cable_span_manipulations: [
          {
            uuid: 'manip-uuid-2',
            spanUuid: 'support-uuid-2',
            chargeUuid: 'charge-uuid-1',
            referenceSupport: 'RIGHT',
            distanceToRefSupport: 12,
            cableManipType: 'with_a_crane',
            cableManipMethod: 'clamp',
            longitudinalDistance: 5,
            lateralDistance: 2,
            altitude: 30,
            anchoring: 'with_sling',
            chainName: null,
            chainLength: null,
            chainWeight: null,
            chainSurface: null,
            counterWeight: null,
            slingLength: 4
          }
        ]
      } as unknown as Section);
    });

    it('should select the span and load its manipulation', () => {
      mockCableSpanManipService.selectedSpanUuid.set('support-uuid-2');
      fixture.detectChanges();

      expect(component.form.controls.spanUuid.value).toBe('support-uuid-2');
      expect(component.canDelete()).toBe(true);
      expect(component.form.controls.referenceSupport.value).toBe('RIGHT');
      expect(component.form.controls.distanceToRefSupport.value).toBe(12);
      expect(component.form.controls.altitude.value).toBe(30);
    });

    it('should clear the pre-selection once consumed, so the same span can be selected again', () => {
      mockCableSpanManipService.selectedSpanUuid.set('support-uuid-2');
      fixture.detectChanges();

      expect(mockCableSpanManipService.clearSelectedSpan).toHaveBeenCalledOnce();
      expect(mockCableSpanManipService.selectedSpanUuid()).toBeNull();

      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
      mockCableSpanManipService.selectedSpanUuid.set('support-uuid-2');
      fixture.detectChanges();

      expect(component.form.controls.spanUuid.value).toBe('support-uuid-2');
    });

    it('should leave the form untouched without a pre-selection', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      fixture.detectChanges();

      expect(component.form.controls.spanUuid.value).toBe('support-uuid-1');
      expect(mockCableSpanManipService.clearSelectedSpan).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // resetForm()
  // ---------------------------------------------------------------------------
  describe('resetForm()', () => {
    it('should reset content fields to defaults', () => {
      component.form.controls.lateralDistance.setValue(50);
      component.form.controls.altitude.setValue(200);
      component.form.controls.slingLength.setValue(10);
      component.resetForm();
      expect(component.form.controls.lateralDistance.value).toBe(0);
      expect(component.form.controls.altitude.value).toBe(0);
      expect(component.form.controls.slingLength.value).toBe(5);
    });

    it('should reset isDirtySinceLastSave to false', () => {
      component.isDirtySinceLastSave.set(true);
      component.resetForm();
      expect(component.isDirtySinceLastSave()).toBe(false);
    });

    it('should preserve the current scope', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1', { emitEvent: false });
      component.resetForm();
      expect(component.form.controls.spanUuid.value).toBe('support-uuid-1');
    });
  });

  // ---------------------------------------------------------------------------
  // zoomToSpan()
  // ---------------------------------------------------------------------------
  describe('zoomToSpan()', () => {
    it('should not call plotOptionsChange when no scope is selected', () => {
      component.form.controls.spanUuid.setValue(null);
      vi.clearAllMocks();
      component.zoomToSpan();
      expect(mockPlotService.plotOptionsChange).not.toHaveBeenCalled();
    });

    it('should call plotOptionsChange with span index when scope is selected', () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.zoomToSpan();
      expect(mockPlotService.plotOptionsChange).toHaveBeenCalledWith({ startSupport: 0, endSupport: 1 });
    });
  });

  // ---------------------------------------------------------------------------
  // calculateSpanManip()
  // ---------------------------------------------------------------------------
  describe('calculateSpanManip()', () => {
    beforeEach(() => {
      component.form.patchValue({
        spanUuid: 'support-uuid-1',
        distanceToRefSupport: 5,
        lateralDistance: 0,
        altitude: 0,
        slingLength: 5
      });
      component.form.controls.referenceSupport.enable();
      component.form.controls.referenceSupport.setValue('LEFT');
      component.form.controls.distanceToRefSupport.setValidators([]);
      component.form.controls.distanceToRefSupport.updateValueAndValidity({ emitEvent: false });
    });

    it('AC3: should do nothing if form is invalid', async () => {
      component.form.controls.spanUuid.setValue(null);
      await component.calculateSpanManip();
      expect(mockCableSpanManipService.save).not.toHaveBeenCalled();
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).not.toHaveBeenCalled();
    });

    it('should call cableSpanManipService.save with form values', async () => {
      await component.calculateSpanManip();
      expect(mockCableSpanManipService.save).toHaveBeenCalledWith(
        expect.objectContaining({
          spanUuid: 'support-uuid-1',
          referenceSupport: 'LEFT',
          distanceToRefSupport: 5,
          lateralDistance: 0,
          altitude: 0,
          slingLength: 5
        })
      );
    });

    it('AC2: should calculate, then save the manipulation and reload the section, then save the load case', async () => {
      const callOrder: string[] = [];
      mockCableSpanManipService.save.mockImplementation(async () => {
        callOrder.push('manip-save');
      });
      mockCableSpanManipService.reloadSection.mockImplementation(async () => {
        callOrder.push('reload');
      });
      mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(async (options?: SaveLoadCaseOptions) => {
        callOrder.push('calculate');
        await options?.persistSectionChanges?.();
        callOrder.push('load-case-save');
        return true;
      });

      await component.calculateSpanManip();

      expect(callOrder).toEqual(['calculate', 'manip-save', 'reload', 'load-case-save']);
      expect(mockLoadFormsService.calculateLoad).not.toHaveBeenCalled();
    });

    it('AC2: submitting the form runs the sequence once', async () => {
      fixture.detectChanges();
      (getByTestId('cable-span-manip-calculate') as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(mockCableSpanManipService.save).toHaveBeenCalledOnce();
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalledOnce();
    });

    it('should reset isDirtySinceLastSave and set canDelete after the save', async () => {
      component.isDirtySinceLastSave.set(true);
      await component.calculateSpanManip();
      expect(component.isDirtySinceLastSave()).toBe(false);
      expect(component.canDelete()).toBe(true);
    });

    it('AC1: should save nothing and go back to the saved values when the calculation fails', async () => {
      const savedManip = {
        uuid: 'manip-uuid-1',
        spanUuid: 'support-uuid-1',
        chargeUuid: 'charge-uuid-1',
        lateralDistance: 7
      };
      mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(
        fakeFailedSaveLoadCase(mockPlotService, mockLoadFormsService, {
          spanManipParams: [savedManip]
        } as unknown as ChargeData)
      );

      await component.calculateSpanManip();
      TestBed.flushEffects();

      expect(mockCableSpanManipService.save).not.toHaveBeenCalled();
      expect(mockCableSpanManipService.reloadSection).not.toHaveBeenCalled();
      expect(component.form.controls.lateralDistance.value).toBe(7);
      expect(component.canDelete()).toBe(true);
      expect(component.isLoading()).toBe(false);
    });

    it('AC3: should not flag the manipulation when the manipulation save rejects', async () => {
      mockCableSpanManipService.save.mockRejectedValue(new Error('save failed'));
      component.canDelete.set(false);
      component.isDirtySinceLastSave.set(true);

      await expect(component.calculateSpanManip()).rejects.toThrow('save failed');

      expect(mockCableSpanManipService.reloadSection).not.toHaveBeenCalled();
      expect(component.canDelete()).toBe(false);
      expect(component.isDirtySinceLastSave()).toBe(true);
      expect(component.isLoading()).toBe(false);
    });

    it('AC3: should be loading during the sequence then not after', async () => {
      let loadingDuring = false;
      mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(async () => {
        loadingDuring = component.isLoading();
        return true;
      });

      await component.calculateSpanManip();

      expect(loadingDuring).toBe(true);
      expect(component.isLoading()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // deleteForm()
  // ---------------------------------------------------------------------------
  describe('deleteForm()', () => {
    it('AC2: should drop the manipulation from the load case, calculate, then delete the record', async () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_span_manipulations: [{ uuid: 'manip-uuid-1', spanUuid: 'support-uuid-1', chargeUuid: 'charge-uuid-1' }]
      } as unknown as Section);
      mockPlotService.temporaryLoadData = {
        spanManipParams: [
          { uuid: 'manip-uuid-1', spanUuid: 'support-uuid-1', chargeUuid: 'charge-uuid-1' },
          { uuid: 'other', spanUuid: 'other-span', chargeUuid: 'charge-uuid-1' }
        ]
      } as unknown as PlotService['temporaryLoadData'];

      await component.deleteForm();

      expect(mockPlotService.temporaryLoadData!.spanManipParams.map((m) => m.uuid)).toEqual(['other']);
      expect(mockCableSpanManipService.delete).toHaveBeenCalledWith('manip-uuid-1');
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalledOnce();
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection.mock.invocationCallOrder[0]).toBeLessThan(
        mockCableSpanManipService.delete.mock.invocationCallOrder[0]
      );
      expect(mockCableSpanManipService.reloadSection).toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });

    it.each([
      ['a section record', [{ uuid: 'manip-uuid-1', spanUuid: 'support-uuid-1', chargeUuid: 'charge-uuid-1' }]],
      ['a copy saved with the load case only', []]
    ])(
      'AC3: should delete nothing and go back to the saved values when the recalculation fails, for %s',
      async (_, records) => {
        const manip = {
          uuid: 'manip-uuid-1',
          spanUuid: 'support-uuid-1',
          chargeUuid: 'charge-uuid-1',
          lateralDistance: 7
        };
        mockPlotSpanService.section.set({ ...mockSection, cable_span_manipulations: records } as unknown as Section);
        mockPlotService.temporaryLoadData = { spanManipParams: [manip] } as unknown as PlotService['temporaryLoadData'];
        component.form.controls.spanUuid.setValue('support-uuid-1', { emitEvent: false });
        component.onScopeChange('support-uuid-1');
        component.form.controls.lateralDistance.setValue(9);
        mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(
          fakeFailedSaveLoadCase(mockPlotService, mockLoadFormsService, {
            spanManipParams: [manip]
          } as unknown as ChargeData)
        );

        await component.deleteForm();
        TestBed.flushEffects();

        const [options] = mockLoadFormsService.saveTemporaryLoadDataInSection.mock.calls[0] as [SaveLoadCaseOptions];
        expect(options.mutate).toEqual(expect.any(Function));
        expect(options.persistSectionChanges).toEqual(expect.any(Function));
        expect(mockCableSpanManipService.delete).not.toHaveBeenCalled();
        expect(mockCableSpanManipService.deleteFromCharge).not.toHaveBeenCalled();
        expect(mockCableSpanManipService.clearPersistedFormData).not.toHaveBeenCalled();
        expect(component.form.controls.lateralDistance.value).toBe(7);
        expect(component.canDelete()).toBe(true);
        expect(component.isLoading()).toBe(false);
      }
    );

    it('should call delete service when a manipulation exists for the selected span', async () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      mockPlotSpanService.section.set({
        ...mockSection,
        cable_span_manipulations: [
          {
            uuid: 'manip-uuid-1',
            spanUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            referenceSupport: 'LEFT',
            distanceToRefSupport: 0,
            cableManipType: 'with_a_crane',
            cableManipMethod: 'clamp',
            longitudinalDistance: null,
            lateralDistance: 0,
            altitude: 0,
            anchoring: 'with_sling',
            chainName: null,
            chainLength: null,
            chainWeight: null,
            chainSurface: null,
            counterWeight: null,
            slingLength: 5
          }
        ]
      } as unknown as Section);

      await component.deleteForm();

      expect(mockCableSpanManipService.delete).toHaveBeenCalledWith('manip-uuid-1');
    });

    it('should not call delete when no manipulation exists for the selected span', async () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      mockPlotSpanService.section.set({ ...mockSection, cable_span_manipulations: [] } as unknown as Section);

      await component.deleteForm();

      expect(mockCableSpanManipService.delete).not.toHaveBeenCalled();
    });

    it('should clear the persisted form data and save the load case even without a saved manipulation', async () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      mockPlotSpanService.section.set({ ...mockSection, cable_span_manipulations: [] } as unknown as Section);

      await component.deleteForm();

      expect(mockCableSpanManipService.delete).not.toHaveBeenCalled();
      expect(mockCableSpanManipService.clearPersistedFormData).toHaveBeenCalledWith('support-uuid-1');
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalledOnce();
      expect(component.isLoading()).toBe(false);
    });

    it('should drop the temporary manipulation even when the load case holds no spanManipParams', async () => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      mockPlotService.temporaryLoadData = {} as unknown as PlotService['temporaryLoadData'];

      await component.deleteForm();

      expect(mockPlotService.temporaryLoadData!.spanManipParams).toEqual([]);
    });

    it('should log, notify and clear isLoading without clearing the form data when delete rejects', async () => {
      const logger = TestBed.inject(LoggerService);
      const notificationService = TestBed.inject(NotificationService);
      const loggerSpy = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
      const notifySpy = vi.spyOn(notificationService, 'error').mockImplementation(() => undefined);
      const failure = new Error('delete failed');
      component.form.controls.spanUuid.setValue('support-uuid-1');
      mockPlotSpanService.section.set({
        ...mockSection,
        cable_span_manipulations: [{ uuid: 'manip-uuid-1', spanUuid: 'support-uuid-1', chargeUuid: 'charge-uuid-1' }]
      } as unknown as Section);
      mockCableSpanManipService.delete.mockRejectedValueOnce(failure);

      await component.deleteForm();

      expect(loggerSpy).toHaveBeenCalledWith('Failed to delete cable span manipulation', failure);
      expect(notifySpy).toHaveBeenCalledOnce();
      expect(mockCableSpanManipService.clearPersistedFormData).not.toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });

    it('should set canDelete to false after deletion', async () => {
      component.canDelete.set(true);
      await component.deleteForm();
      expect(component.canDelete()).toBe(false);
    });

    it('should reset form fields to defaults after deletion', async () => {
      component.form.controls.lateralDistance.setValue(50);
      component.form.controls.slingLength.setValue(10);
      await component.deleteForm();
      expect(component.form.controls.lateralDistance.value).toBe(0);
      expect(component.form.controls.slingLength.value).toBe(5);
    });

    it.each(['delete', 'deleteFromCharge'] as const)(
      'should keep the form and the calculation inputs when %s rejects',
      async (method) => {
        const manip = {
          uuid: 'manip-uuid-1',
          spanUuid: 'support-uuid-1',
          chargeUuid: 'charge-uuid-1',
          lateralDistance: 7
        };
        // A manipulation saved only with the load case has no section entry
        mockPlotSpanService.section.set({
          ...mockSection,
          cable_span_manipulations: method === 'delete' ? [manip] : []
        } as unknown as Section);
        mockPlotService.temporaryLoadData = { spanManipParams: [manip] } as unknown as PlotService['temporaryLoadData'];
        mockCableSpanManipService[method].mockRejectedValue(new Error('delete failed'));
        component.form.controls.spanUuid.setValue('support-uuid-1', { emitEvent: false });
        component.onScopeChange('support-uuid-1');

        await component.deleteForm();

        expect(mockCableSpanManipService[method]).toHaveBeenCalled();
        expect(component.form.controls.lateralDistance.value).toBe(7);
        expect(component.canDelete()).toBe(true);
        expect(mockPlotService.temporaryLoadData?.spanManipParams).toEqual([manip]);
        expect(component.isLoading()).toBe(false);
      }
    );

    it('should leave the form of a span selected while the deletion was running', async () => {
      let finishDeletion!: (deleted: boolean) => void;
      mockCableSpanManipService.deleteFromCharge.mockReturnValue(
        new Promise<boolean>((resolve) => (finishDeletion = resolve))
      );
      component.form.controls.spanUuid.setValue('support-uuid-1');

      const deletion = component.deleteForm();
      component.form.controls.spanUuid.setValue('support-uuid-2');
      component.form.controls.lateralDistance.setValue(7);
      finishDeletion(true);
      await deletion;

      expect(component.form.controls.spanUuid.value).toBe('support-uuid-2');
      expect(component.form.controls.lateralDistance.value).toBe(7);
    });

    it('should leave the form and the calculation inputs of a load case selected while the deletion was running', async () => {
      let finishDeletion!: (deleted: boolean) => void;
      mockCableSpanManipService.deleteFromCharge.mockReturnValue(
        new Promise<boolean>((resolve) => (finishDeletion = resolve))
      );
      const otherCase = {
        uuid: 'other-case',
        spanUuid: 'support-uuid-1',
        chargeUuid: 'charge-uuid-2',
        lateralDistance: 7
      };
      component.form.controls.spanUuid.setValue('support-uuid-1');

      const deletion = component.deleteForm();
      mockPlotSpanService.section.set({ ...mockSection, selected_charge_uuid: 'charge-uuid-2' } as Section);
      mockPlotService.temporaryLoadData = {
        spanManipParams: [otherCase]
      } as unknown as PlotService['temporaryLoadData'];
      component.onScopeChange('support-uuid-1');
      finishDeletion(true);
      await deletion;

      expect(component.form.controls.lateralDistance.value).toBe(7);
      expect(component.canDelete()).toBe(true);
      expect(mockPlotService.temporaryLoadData?.spanManipParams.map((m) => m.uuid)).toEqual([otherCase.uuid]);
      expect(mockCableSpanManipService.clearPersistedFormData).not.toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });
  });

  describe('deleteForm() with parameters saved with the load case', () => {
    beforeEach(() => {
      mockPlotSpanService.section.set({ ...mockSection, cable_span_manipulations: [] } as unknown as Section);
      component.form.controls.spanUuid.setValue('support-uuid-1', { emitEvent: false });
    });

    it('should remove a manipulation saved only with the load case, then reload', async () => {
      mockCableSpanManipService.deleteFromCharge.mockResolvedValue(true);

      await component.deleteForm();

      expect(mockCableSpanManipService.deleteFromCharge).toHaveBeenCalledWith('support-uuid-1', 'charge-uuid-1');
      expect(mockCableSpanManipService.reloadSection).toHaveBeenCalled();
    });

    it('should not reload when there was nothing to remove', async () => {
      await component.deleteForm();

      expect(mockCableSpanManipService.reloadSection).not.toHaveBeenCalled();
    });

    it('should leave no entry for the span in the parameters to be saved with the load case', async () => {
      const otherSpan = { uuid: 'other', spanUuid: 'support-uuid-2' };
      mockPlotService.temporaryLoadData = {
        spanManipParams: [{ uuid: 'deleted', spanUuid: 'support-uuid-1' }, otherSpan]
      } as unknown as PlotService['temporaryLoadData'];

      await component.deleteForm();

      expect(mockPlotService.temporaryLoadData?.spanManipParams).toEqual([otherSpan]);
    });

    it('should save the load case so the manipulation leaves the plot, even with nothing saved in the section', async () => {
      await component.deleteForm();

      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // calculateSpanManip()
  // ---------------------------------------------------------------------------
  describe('calculateSpanManip() deletion availability', () => {
    const deleteButton = () => getByTestId('cable-span-manip-delete') as HTMLButtonElement;

    beforeEach(() => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
    });

    it('should enable deletion once the manipulation is calculated', async () => {
      await component.calculateSpanManip();
      fixture.detectChanges();

      expect(deleteButton().disabled).toBe(false);
    });

    it('should not enable deletion for a span selected while the calculation was running', async () => {
      const calculation = component.calculateSpanManip();
      component.form.controls.spanUuid.setValue('support-uuid-2');
      await calculation;
      fixture.detectChanges();

      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalled();
      expect(deleteButton().disabled).toBe(true);
    });

    it('should not enable deletion for a load case selected while the calculation was running', async () => {
      const calculation = component.calculateSpanManip();
      mockPlotSpanService.section.set({ ...mockSection, selected_charge_uuid: 'charge-uuid-2' } as Section);
      await calculation;
      fixture.detectChanges();

      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalled();
      expect(deleteButton().disabled).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // isFormInvalid()
  // ---------------------------------------------------------------------------
  describe('isFormInvalid()', () => {
    it('should return true when scope is null', () => {
      component.form.controls.spanUuid.setValue(null);
      expect(component.isFormInvalid()).toBe(true);
    });

    it('should return false when all required fields are valid', () => {
      component.form.patchValue({
        spanUuid: 'support-uuid-1',
        distanceToRefSupport: 0,
        lateralDistance: 0,
        altitude: 0,
        slingLength: 5
      });
      component.form.controls.referenceSupport.enable();
      component.form.controls.referenceSupport.setValue('LEFT');
      component.form.controls.distanceToRefSupport.setValidators([]);
      component.form.controls.distanceToRefSupport.updateValueAndValidity({ emitEvent: false });
      expect(component.isFormInvalid()).toBe(false);
    });
  });

  describe('temporary load data sync', () => {
    const selectSpan = (uuid: string | null): void => {
      component.form.controls.spanUuid.setValue(uuid);
      component.form.controls.spanUuid.markAsDirty();
      component.onScopeChange(uuid);
      fixture.detectChanges();
    };

    const editField = (name: 'lateralDistance' | 'altitude', value: number): void => {
      component.form.controls[name].setValue(value);
      component.form.controls[name].markAsDirty();
    };

    const tempParams = () => mockPlotService.temporaryLoadData!.spanManipParams;

    beforeEach(() => {
      mockPlotService.temporaryLoadData = { spanManipParams: [] } as unknown as PlotService['temporaryLoadData'];
    });

    it('should write the whole form snapshot once a field is edited', () => {
      selectSpan('support-uuid-1');
      editField('lateralDistance', 3);
      editField('altitude', 4);
      fixture.detectChanges();

      expect(tempParams()).toHaveLength(1);
      expect(tempParams()[0]).toMatchObject({
        spanUuid: 'support-uuid-1',
        chargeUuid: 'charge-uuid-1',
        referenceSupport: 'LEFT',
        lateralDistance: 3,
        altitude: 4,
        slingLength: 5
      });
    });

    it('should update the same entry on subsequent edits', () => {
      selectSpan('support-uuid-1');
      editField('lateralDistance', 3);
      fixture.detectChanges();
      const firstUuid = tempParams()[0].uuid;

      editField('lateralDistance', 7);
      fixture.detectChanges();

      expect(tempParams()).toHaveLength(1);
      expect(tempParams()[0].uuid).toBe(firstUuid);
      expect(tempParams()[0].lateralDistance).toBe(7);
    });

    it('should reuse the persisted manipulation uuid for the current charge', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        cable_span_manipulations: [
          {
            uuid: 'persisted-span-manip-uuid',
            spanUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            referenceSupport: 'RIGHT',
            distanceToRefSupport: 10,
            cableManipType: 'with_a_crane',
            cableManipMethod: 'clamp',
            longitudinalDistance: 0,
            lateralDistance: 1,
            altitude: 2,
            anchoring: 'with_sling',
            chainName: null,
            chainLength: null,
            chainWeight: null,
            chainSurface: null,
            counterWeight: null,
            slingLength: 5
          }
        ]
      } as unknown as Section);
      selectSpan('support-uuid-1');

      editField('altitude', 9);
      fixture.detectChanges();

      expect(tempParams()).toHaveLength(1);
      expect(tempParams()[0]).toMatchObject({
        uuid: 'persisted-span-manip-uuid',
        referenceSupport: 'RIGHT',
        distanceToRefSupport: 10,
        altitude: 9
      });
    });

    it('should not write anything when no span is selected', () => {
      selectSpan(null);
      editField('lateralDistance', 3);
      fixture.detectChanges();
      expect(tempParams()).toHaveLength(0);
    });

    it('should not overwrite the entry when switching back to an edited span', () => {
      selectSpan('support-uuid-1');
      editField('lateralDistance', 3);
      fixture.detectChanges();

      selectSpan('support-uuid-1');

      expect(tempParams()).toHaveLength(1);
      expect(tempParams()[0].lateralDistance).toBe(3);
    });
  });

  // ---------------------------------------------------------------------------
  // Distance between points (indicative, never persisted)
  // ---------------------------------------------------------------------------
  describe('distance between points', () => {
    const button = () => getByTestId('cable-span-manip-dist-calc-btn') as HTMLButtonElement;
    const result = () => getByTestId('cable-span-manip-dist-result')?.textContent?.trim();

    const selectSpan = (): void => {
      component.form.controls.spanUuid.setValue('support-uuid-1');
      component.onScopeChange('support-uuid-1');
      fixture.detectChanges();
    };

    const deferred = <T>() => {
      let resolve!: (value: T) => void;
      const promise = new Promise<T>((r) => (resolve = r));
      return { promise, resolve };
    };

    const ok = (distance: number) => ({ result: { distance }, error: null, diagnostics: [] });

    it('AC2: should be disabled until a span is selected, then enabled with valid fields', () => {
      expect(button().disabled).toBe(true);

      selectSpan();

      expect(button().disabled).toBe(false);
      expect(button().type).toBe('button');
    });

    it.each(['distanceToRefSupport', 'longitudinalDistance', 'lateralDistance', 'altitude'] as const)(
      'AC2: should be disabled when %s is invalid or empty',
      (name) => {
        selectSpan();

        component.form.controls[name].setValue(100000);
        fixture.detectChanges();
        expect(button().disabled).toBe(true);

        component.form.controls[name].setValue(null);
        fixture.detectChanges();
        expect(button().disabled).toBe(true);
      }
    );

    it('AC2: should be disabled when no reference support is selected', () => {
      selectSpan();

      component.form.controls.referenceSupport.setValue(null);
      fixture.detectChanges();

      expect(button().disabled).toBe(true);
    });

    it('AC3: should send both positions to the engine on click, without submitting the form', async () => {
      mockWorkerPythonService.runTask.mockResolvedValue(ok(1));
      selectSpan();
      component.form.patchValue({
        referenceSupport: 'RIGHT',
        distanceToRefSupport: 10,
        longitudinalDistance: 20,
        lateralDistance: 3,
        altitude: 4
      });
      fixture.detectChanges();

      button().click();
      await fixture.whenStable();

      expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.calculateSpanManipDistance, {
        spanIndex: 0,
        referenceSupport: 'RIGHT',
        distanceToRefSupport: 10,
        longitudinalDistance: 20,
        lateralDistance: 3,
        altitude: 4
      });
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).not.toHaveBeenCalled();
    });

    it('AC4: should display the distance in meters with at most two decimals', async () => {
      selectSpan();
      expect(result()).toBe('- m');

      mockWorkerPythonService.runTask.mockResolvedValue(ok(1));
      await component.calculateDistance();
      fixture.detectChanges();
      expect(result()).toBe('1 m');

      mockWorkerPythonService.runTask.mockResolvedValue(ok(12.3456));
      await component.calculateDistance();
      fixture.detectChanges();
      expect(result()).toBe('12.35 m');
    });

    it('AC5: should go back to "- m" when an input changes', async () => {
      mockWorkerPythonService.runTask.mockResolvedValue(ok(5));
      selectSpan();
      await component.calculateDistance();
      expect(component.distance()).toBe(5);

      component.form.controls.altitude.setValue(7);
      fixture.detectChanges();

      expect(component.distance()).toBeNull();
      expect(result()).toBe('- m');
    });

    it('AC5: should go back to "- m" when the span changes or the form is reset', async () => {
      mockWorkerPythonService.runTask.mockResolvedValue(ok(5));
      selectSpan();
      await component.calculateDistance();

      component.onScopeChange('support-uuid-1');
      expect(component.distance()).toBeNull();

      await component.calculateDistance();
      component.resetForm();
      expect(component.distance()).toBeNull();
    });

    it('AC5: should ignore a response received after an input changed', async () => {
      const pending = deferred<ReturnType<typeof ok>>();
      mockWorkerPythonService.runTask.mockReturnValue(pending.promise);
      selectSpan();

      const calculation = component.calculateDistance();
      expect(component.isCalculatingDistance()).toBe(true);
      fixture.detectChanges();
      expect(button().disabled).toBe(true);
      component.form.controls.altitude.setValue(9);
      pending.resolve(ok(42));
      await calculation;

      expect(component.distance()).toBeNull();
      expect(component.isCalculatingDistance()).toBe(false);
    });

    it('AC5: should not start a second calculation while one is running', async () => {
      const pending = deferred<ReturnType<typeof ok>>();
      mockWorkerPythonService.runTask.mockReturnValue(pending.promise);
      selectSpan();

      const first = component.calculateDistance();
      void component.calculateDistance();
      pending.resolve(ok(1));
      await first;

      expect(mockWorkerPythonService.runTask).toHaveBeenCalledTimes(1);
    });

    it('AC7: should log, notify and keep "- m" when the engine answers with an error', async () => {
      const logger = vi.spyOn(TestBed.inject(LoggerService), 'error').mockImplementation(() => undefined);
      const notify = vi.spyOn(TestBed.inject(NotificationService), 'error').mockImplementation(() => undefined);
      mockWorkerPythonService.runTask.mockResolvedValue({
        result: null,
        error: TaskError.CALCULATION_ERROR,
        diagnostics: []
      });
      selectSpan();

      await component.calculateDistance();
      fixture.detectChanges();

      expect(logger).toHaveBeenCalledOnce();
      expect(notify).toHaveBeenCalledOnce();
      expect(result()).toBe('- m');
      expect(component.isCalculatingDistance()).toBe(false);
    });

    it('AC7: should log and notify when the worker rejects', async () => {
      const logger = vi.spyOn(TestBed.inject(LoggerService), 'error').mockImplementation(() => undefined);
      const notify = vi.spyOn(TestBed.inject(NotificationService), 'error').mockImplementation(() => undefined);
      mockWorkerPythonService.runTask.mockRejectedValue(new Error('worker down'));
      selectSpan();

      await component.calculateDistance();

      expect(logger).toHaveBeenCalledOnce();
      expect(notify).toHaveBeenCalledOnce();
      expect(component.distance()).toBeNull();
    });

    it('AC6: should not require the distance to calculate or save the manipulation', async () => {
      selectSpan();
      expect(component.distance()).toBeNull();
      expect(component.isFormInvalid()).toBe(false);

      await component.calculateSpanManip();

      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalledOnce();
      expect(mockCableSpanManipService.save).toHaveBeenCalledWith(
        expect.not.objectContaining({ distance: expect.anything() })
      );
    });
  });
});
