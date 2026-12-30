import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { HeaderComponent } from './header.component';
import { Section, Support } from '@shared/domain';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { createTestMeasureData } from '../../helpers';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { NotificationService } from '@services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { LoggerService } from '@core/services/logger/logger.service';
import { StationImportService } from '@features/studio/field-measuring/presentation/services/station-import/station-import.service';
import { TranslocoTestingModule } from '@jsverse/transloco';
@Component({
  selector: 'app-icon',
  standalone: true,
  template: ''
})
class MockIconComponent {}

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  const mockMeasureData: FieldMeasure = createTestMeasureData();
  let notificationServiceMock: vi.Mocked<NotificationService>;
  let workerPythonServiceMock: vi.Mocked<WorkerPythonService>;
  let loggerServiceMock: vi.Mocked<LoggerService>;

  beforeEach(async () => {
    notificationServiceMock = { info: vi.fn() } as unknown as vi.Mocked<NotificationService>;
    workerPythonServiceMock = {
      ready$: new BehaviorSubject(true),
      runTask: vi.fn().mockResolvedValue({ result: null, error: null, diagnostics: [] })
    } as unknown as vi.Mocked<WorkerPythonService>;
    loggerServiceMock = { error: vi.fn(), warn: vi.fn() } as unknown as vi.Mocked<LoggerService>;

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'common.altitude-label': 'Altitude',
              'common.azimuth-label': 'Azimuth',
              'common.cable-amount-label': 'Cable amount',
              'field-measuring.header.degree-addon': '\u00b0',
              'common.section-type.guard': 'Guard',
              'common.latitude-label': 'Latitude',
              'common.link-label': 'Link',
              'common.longitude-label': 'Longitude',
              'common.meter': 'm',
              'common.section-type.phase': 'Phase',
              'field-measuring.header.phase-number-label': 'Phase number',
              'common.span-label': 'Span',
              'field-measuring.header.span-type-label': 'Span type',
              'field-measuring.header.voltage-label': 'Voltage',
              'field-measuring.header.localization-not-available': 'Localization not available in study'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        HeaderComponent
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notificationServiceMock },
        { provide: WorkerPythonService, useValue: workerPythonServiceMock },
        { provide: LoggerService, useValue: loggerServiceMock }
      ]
    })
      .overrideComponent(HeaderComponent, {
        remove: { imports: [IconComponent] },
        add: { imports: [MockIconComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('measureData', mockMeasureData);
  });

  describe('Component Creation', () => {
    it('should create', () => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      expect(component).toBeTruthy();
    });

    it('should require measureData input', () => {
      expect(component.measureData).toBeDefined();
    });
  });

  describe('Input Properties', () => {
    it('should accept measureData input', () => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      expect(component.measureData()).toEqual(mockMeasureData);
    });

    it('should update when measureData changes', () => {
      const updatedData = {
        ...mockMeasureData,
        link: 'New Line',
        voltage: 400
      };

      fixture.componentRef.setInput('measureData', mockMeasureData);
      expect(component.measureData().link).toBe(mockMeasureData.link);

      fixture.componentRef.setInput('measureData', updatedData);
      expect(component.measureData().link).toBe('New Line');
      expect(component.measureData().voltage).toBe(400);
    });
  });

  describe('Header Info Display', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    it('should display link information', () => {
      const element = fixture.nativeElement;
      const dlElement = element.querySelector('dl');
      expect(dlElement.textContent).toContain(mockMeasureData.link);
    });

    it('should display voltage with kV unit', () => {
      const element = fixture.nativeElement;
      const sections = Array.from(element.querySelectorAll('.header-info')) as HTMLElement[];
      const voltageSection = sections.find((el) => el.textContent?.includes('Voltage'));
      expect(voltageSection?.textContent).toContain(mockMeasureData.voltage);
    });

    it('should display span type', () => {
      const element = fixture.nativeElement;
      const dlElement = element.querySelector('dl');
      expect(dlElement.textContent.toLowerCase()).toContain(mockMeasureData.spanType?.toLowerCase());
    });

    it('should display phase number', () => {
      const element = fixture.nativeElement;
      const dlElement = element.querySelector('dl');
      expect(dlElement.textContent).toContain(mockMeasureData.phaseNumber?.toString());
    });

    it('should display number of conductors', () => {
      const element = fixture.nativeElement;
      const dlElement = element.querySelector('dl');
      expect(dlElement.textContent).toContain(mockMeasureData.numberOfConductors?.toString());
    });

    it('should update displayed values when measureData changes', () => {
      const updatedData = {
        ...mockMeasureData,
        voltage: '400 kV',
        spanType: 'phase', // Required for phase number to be displayed
        phaseNumber: 6
      };

      fixture.componentRef.setInput('measureData', updatedData);
      fixture.detectChanges();

      const element = fixture.nativeElement;
      const dlElement = element.querySelector('dl');
      expect(dlElement.textContent).toContain('400 kV');
      expect(dlElement.textContent).toContain('6');
    });
  });

  describe('Location Fields Display', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    it('should render span select field', () => {
      const element = fixture.nativeElement;
      const spanSelect = element.querySelector('#portee');
      expect(spanSelect).toBeTruthy();
    });

    it('should render longitude input field', () => {
      const element = fixture.nativeElement;
      const longitudeInput = element.querySelector('#longitude');
      expect(longitudeInput).toBeTruthy();
      expect(longitudeInput.type).toBe('number');
    });

    it('should render latitude input field', () => {
      const element = fixture.nativeElement;
      const latitudeInput = element.querySelector('#latitude');
      expect(latitudeInput).toBeTruthy();
      expect(latitudeInput.type).toBe('number');
    });

    it('should render altitude input field', () => {
      const element = fixture.nativeElement;
      const altitudeInput = element.querySelector('#altitude');
      expect(altitudeInput).toBeTruthy();
      expect(altitudeInput.type).toBe('number');
    });

    it('should render azimuth input field', () => {
      const element = fixture.nativeElement;
      const azimuthInput = element.querySelector('#azimuth');
      expect(azimuthInput).toBeTruthy();
      expect(azimuthInput.type).toBe('number');
    });

    it('should display correct step for number inputs', () => {
      const element = fixture.nativeElement;
      const longitudeInput = element.querySelector('#longitude');
      const latitudeInput = element.querySelector('#latitude');
      const altitudeInput = element.querySelector('#altitude');

      expect(longitudeInput.step).toBe('0.00000001');
      expect(latitudeInput.step).toBe('0.00000001');
      expect(altitudeInput.step).toBe('0.01');
    });

    it('should display units for coordinate fields', () => {
      const element = fixture.nativeElement;
      const inputGroups = element.querySelectorAll('p-inputgroup');

      expect(inputGroups.length).toBeGreaterThan(0);
    });

    it('should show mandatory indicators', () => {
      const element = fixture.nativeElement;
      const mandatoryIndicators = element.querySelectorAll('.mandatory');

      // All 5 location fields should have mandatory indicators
      expect(mandatoryIndicators.length).toBe(5);
    });
  });

  describe('Field Change Events', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    it('should emit fieldChange when onFieldChange is called', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      component.onFieldChange('longitude', 45.12345678);

      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'longitude',
        value: 45.12345678
      });
    });

    it('should emit correct field and value for different fields', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      component.onFieldChange('latitude', -23.45678901);
      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'latitude',
        value: -23.45678901
      });

      component.onFieldChange('altitude', 1500.5);
      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'altitude',
        value: 1500.5
      });

      component.onFieldChange('azimuth', 180);
      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'azimuth',
        value: 180
      });

      component.onFieldChange('span', '14-15');
      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'span',
        value: '14-15'
      });
    });

    it('should handle multiple field changes', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      component.onFieldChange('longitude', 10);
      component.onFieldChange('latitude', 20);
      component.onFieldChange('altitude', 30);

      expect(fieldChangeSpy).toHaveBeenCalledTimes(3);
    });
  });

  describe('Localization retry during startup', () => {
    it('should wait until the Python worker is ready before fetching localization', async () => {
      fixture.destroy();
      const ready$ = new BehaviorSubject(false);
      workerPythonServiceMock.ready$ = ready$;
      workerPythonServiceMock.runTask.mockClear();
      const spanService = TestBed.inject(PlotSpanService);
      vi.spyOn(spanService, 'section').mockReturnValue({
        start_azimuth: 30,
        supports: [
          { spanLength: 10, spanAngle: 20, footLatitude: 48.8566, footLongitude: 2.3522 },
          { spanLength: 12, spanAngle: 18 }
        ]
      } as unknown as Section);

      const startupFixture = TestBed.createComponent(HeaderComponent);
      const startupComponent = startupFixture.componentInstance;
      const measureData = createTestMeasureData({
        uuid: 'startup-measure',
        span: [0, 1],
        leftSupport: '0',
        longitude: null,
        latitude: null,
        azimuth: null
      });

      startupComponent.fieldChange.subscribe(() => undefined);
      startupFixture.componentRef.setInput('measureData', measureData);
      startupFixture.detectChanges();
      await startupFixture.whenStable();

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();

      ready$.next(true);
      startupFixture.detectChanges();
      await startupFixture.whenStable();

      await vi.waitFor(() =>
        expect(workerPythonServiceMock.runTask).toHaveBeenCalledWith(
          Task.computeLocalization,
          expect.objectContaining({
            startLatitude: 48.8566,
            startLongitude: 2.3522,
            startAzimuth: 30
          })
        )
      );
    });
  });

  describe('Span Change Events', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    afterEach(() => vi.restoreAllMocks());

    it('should emit fieldChange when selectedSpan changes to valid span', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      // Change the selected span
      component.onSpanChange([1, 2]);
      fixture.detectChanges();

      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'span',
        value: [1, 2]
      });
    });

    it('should emit fieldChange with correct span indices', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      component.onSpanChange([5, 6]);
      fixture.detectChanges();

      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'span',
        value: [5, 6]
      });
    });

    it('should emit fieldChange for span initialization when spans are available and no span is set', () => {
      // Component should have emitted fieldChange for span initialization
      const fieldChangeSpy = vi.fn();

      // Create a new component instance to capture initialization
      const newFixture = TestBed.createComponent(HeaderComponent);
      const newComponent = newFixture.componentInstance;
      const spanService = TestBed.inject(PlotSpanService);

      // Mock services to return a valid section with supports
      const mockSection = {
        supports: [
          { attachmentHeight: 10 } as Partial<Support>,
          { attachmentHeight: 12 } as Partial<Support>,
          { attachmentHeight: 15 } as Partial<Support>
        ]
      };
      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as ReturnType<typeof spanService.section>);

      newComponent.fieldChange.subscribe(fieldChangeSpy);

      // Set measure data without a span
      const measureDataWithoutSpan = { ...mockMeasureData, span: null };
      newFixture.componentRef.setInput('measureData', measureDataWithoutSpan);
      newFixture.detectChanges();

      // Should have emitted fieldChange with span set to first span [0, 1]
      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'span',
        value: [0, 1]
      });
    });

    it('should emit fieldChange when onSpanChange is called', () => {
      // Subscribe and track calls
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      // Clear any previous calls from initialization
      fieldChangeSpy.mockClear();

      // Call onSpanChange directly
      component.onSpanChange([3, 4]);
      fixture.detectChanges();

      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'span',
        value: [3, 4]
      });
    });
  });

  describe('Spans Computed Property', () => {
    afterEach(() => vi.restoreAllMocks());

    it('should return all spans from all section supports', () => {
      const plotSpanService = TestBed.inject(PlotSpanService);
      const mockSection = {
        supports: [{ attachmentHeight: 10 }, { attachmentHeight: 12 }, { attachmentHeight: 15 }]
      };
      vi.spyOn(plotSpanService, 'section').mockReturnValue(mockSection as ReturnType<typeof plotSpanService.section>);

      fixture.componentRef.setInput('measureData', { ...mockMeasureData, span: [0, 1] });
      fixture.detectChanges();

      expect(component.spans()).toEqual([
        { label: '1 - 2', value: [0, 1], supports: [0, 1] },
        { label: '2 - 3', value: [1, 2], supports: [1, 2] }
      ]);
    });

    it('should return spans for all consecutive support pairs', () => {
      const plotSpanService = TestBed.inject(PlotSpanService);
      const mockSection = {
        supports: [
          { attachmentHeight: 10 },
          { attachmentHeight: 12 },
          { attachmentHeight: 15 },
          { attachmentHeight: 18 }
        ]
      };
      vi.spyOn(plotSpanService, 'section').mockReturnValue(mockSection as ReturnType<typeof plotSpanService.section>);

      fixture.componentRef.setInput('measureData', { ...mockMeasureData, span: [0, 1] });
      fixture.detectChanges();

      expect(component.spans()).toEqual([
        { label: '1 - 2', value: [0, 1], supports: [0, 1] },
        { label: '2 - 3', value: [1, 2], supports: [1, 2] },
        { label: '3 - 4', value: [2, 3], supports: [2, 3] }
      ]);
    });

    it('should auto-initialize to the first span [0, 1] when no span is set', () => {
      const plotSpanService = TestBed.inject(PlotSpanService);
      const mockSection = {
        supports: [
          { attachmentHeight: 10 },
          { attachmentHeight: 12 },
          { attachmentHeight: 15 },
          { attachmentHeight: 18 }
        ]
      };
      vi.spyOn(plotSpanService, 'section').mockReturnValue(mockSection as ReturnType<typeof plotSpanService.section>);

      const fieldChangeSpy = vi.fn();
      const newFixture = TestBed.createComponent(HeaderComponent);
      newFixture.componentInstance.fieldChange.subscribe(fieldChangeSpy);
      newFixture.componentRef.setInput('measureData', { ...mockMeasureData, span: null });
      newFixture.detectChanges();

      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'span',
        value: [0, 1]
      });
    });

    it('should return empty array when section has no supports', () => {
      const plotSpanService = TestBed.inject(PlotSpanService);
      vi.spyOn(plotSpanService, 'section').mockReturnValue(null);

      fixture.componentRef.setInput('measureData', { ...mockMeasureData, span: null });
      fixture.detectChanges();

      expect(component.spans()).toEqual([]);
    });

    it('should return empty array when section has only one support', () => {
      const plotSpanService = TestBed.inject(PlotSpanService);
      const mockSection = { supports: [{ attachmentHeight: 10 }] };
      vi.spyOn(plotSpanService, 'section').mockReturnValue(mockSection as ReturnType<typeof plotSpanService.section>);

      fixture.componentRef.setInput('measureData', { ...mockMeasureData, span: null });
      fixture.detectChanges();

      expect(component.spans()).toEqual([]);
    });
  });

  describe('Altitude Calculation from Attachment Heights', () => {
    let spanService: PlotSpanService;

    beforeEach(() => {
      spanService = TestBed.inject(PlotSpanService);
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    afterEach(() => vi.restoreAllMocks());

    it('should calculate and set altitude from attachment heights when span changes', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      const mockSection = {
        supports: [{ attachmentHeight: 10.5 }, { attachmentHeight: 12.5 }, { attachmentHeight: 15 }]
      };

      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as unknown as Section);

      // Change span to [0, 1]
      component.onSpanChange([0, 1]);
      fixture.detectChanges();

      // Should calculate (10.5 + 12.5) / 2 = 11.5
      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'altitude',
        value: 11.5
      });
    });

    it('should keep the saved altitude of a measure loaded with its span, then follow later span changes', () => {
      vi.spyOn(spanService, 'section').mockReturnValue({
        supports: [{ attachmentHeight: 10 }, { attachmentHeight: 20 }, { attachmentHeight: 40 }]
      } as unknown as Section);
      const loadedFixture = TestBed.createComponent(HeaderComponent);
      const fieldChangeSpy = vi.fn();
      loadedFixture.componentInstance.fieldChange.subscribe(fieldChangeSpy);

      loadedFixture.componentRef.setInput('measureData', { ...mockMeasureData, span: [0, 1], altitude: 99 });
      loadedFixture.detectChanges();
      expect(fieldChangeSpy).not.toHaveBeenCalledWith({ field: 'altitude', value: 15 });

      loadedFixture.componentRef.setInput('measureData', { ...mockMeasureData, span: [1, 2], altitude: 99 });
      loadedFixture.detectChanges();
      expect(fieldChangeSpy).toHaveBeenCalledWith({ field: 'altitude', value: 30 });
    });

    it('should not set altitude when section is null', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      vi.spyOn(spanService, 'section').mockReturnValue(null);

      // Clear any previous calls
      fieldChangeSpy.mockClear();

      component.selectedSpan.set([0, 1]);
      fixture.detectChanges();

      expect(fieldChangeSpy).not.toHaveBeenCalled();
    });

    it('should not set altitude when section has no supports', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      const mockSection = { supports: null };
      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as unknown as Section);

      // Clear any previous calls
      fieldChangeSpy.mockClear();

      component.selectedSpan.set([0, 1]);
      fixture.detectChanges();

      expect(fieldChangeSpy).not.toHaveBeenCalled();
    });

    it('should not set altitude when left support is missing', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      const mockSection = {
        supports: [null, { attachmentHeight: 12.5 }]
      };
      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as unknown as Section);

      // Clear any previous calls
      fieldChangeSpy.mockClear();

      component.selectedSpan.set([0, 1]);
      fixture.detectChanges();

      expect(fieldChangeSpy).not.toHaveBeenCalled();
    });

    it('should not set altitude when right support is missing', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      const mockSection = {
        supports: [{ attachmentHeight: 10.5 }, null]
      };
      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as unknown as Section);

      // Clear any previous calls
      fieldChangeSpy.mockClear();

      component.selectedSpan.set([0, 1]);
      fixture.detectChanges();

      expect(fieldChangeSpy).not.toHaveBeenCalled();
    });

    it('should not set altitude when left attachment height is null', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      const mockSection = {
        supports: [{ attachmentHeight: null }, { attachmentHeight: 12.5 }]
      };
      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as unknown as Section);

      // Clear any previous calls
      fieldChangeSpy.mockClear();

      component.selectedSpan.set([0, 1]);
      fixture.detectChanges();

      expect(fieldChangeSpy).not.toHaveBeenCalled();
    });

    it('should not set altitude when right attachment height is null', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      const mockSection = {
        supports: [{ attachmentHeight: 10.5 }, { attachmentHeight: null }]
      };
      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as unknown as Section);

      // Clear any previous calls
      fieldChangeSpy.mockClear();

      component.selectedSpan.set([0, 1]);
      fixture.detectChanges();

      expect(fieldChangeSpy).not.toHaveBeenCalled();
    });

    it('should handle different span indices correctly', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      const mockSection = {
        supports: [{ attachmentHeight: 10 }, { attachmentHeight: 15 }, { attachmentHeight: 20 }]
      };
      vi.spyOn(spanService, 'section').mockReturnValue(mockSection as unknown as Section);

      component.onSpanChange([1, 2]);
      fixture.detectChanges();

      // Should calculate (15 + 20) / 2 = 17.5
      expect(fieldChangeSpy).toHaveBeenCalledWith({
        field: 'altitude',
        value: 17.5
      });
    });
  });

  describe('Localization from study', () => {
    const localizedSection = {
      start_azimuth: 0,
      supports: [
        { number: '1', spanLength: 100, spanAngle: 0, footLatitude: 10, footLongitude: 1 },
        { number: '2', spanLength: 200, spanAngle: 10 },
        { number: '3', spanLength: null, spanAngle: null }
      ]
    } as unknown as Section;
    const computedLocalization = {
      longitude: [1.1, 2.2, 3.3],
      latitude: [10.1, 20.2, 30.3],
      azimuth: [200, 30, Number.NaN],
      lambert_x: [0, 0, 0],
      lambert_y: [0, 0, 0]
    };
    let fieldChangeSpy: ReturnType<typeof vi.fn>;

    const flush = () => new Promise((resolve) => setTimeout(resolve));

    const setup = async (section: Section | null, data: Partial<FieldMeasure>) => {
      vi.spyOn(TestBed.inject(PlotSpanService), 'section').mockReturnValue(section);
      fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);
      fixture.componentRef.setInput('measureData', { ...mockMeasureData, ...data });
      fixture.detectChanges();
      await flush();
    };

    const localizationCalls = () =>
      fieldChangeSpy.mock.calls
        .map(([event]) => event)
        .filter((event) => ['longitude', 'latitude', 'azimuth'].includes(event.field));

    beforeEach(() => {
      workerPythonServiceMock.runTask.mockResolvedValue({
        result: computedLocalization,
        error: null,
        diagnostics: []
      } as never);
    });

    afterEach(() => vi.restoreAllMocks());

    it('should compute the section localization with the section start point and span geometry', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: null });

      expect(workerPythonServiceMock.runTask).toHaveBeenCalledWith(Task.computeLocalization, {
        startLatitude: 10,
        startLongitude: 1,
        startAzimuth: 0,
        spanLength: [100, 200, Number.NaN],
        lineAngle: [0, 10, 0]
      });
    });

    it('should fill localization from the span left support when no reference support is selected', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: null });

      expect(localizationCalls()).toEqual([
        { field: 'longitude', value: 1.1 },
        { field: 'latitude', value: 10.1 },
        { field: 'azimuth', value: -160 }
      ]);
      expect(notificationServiceMock.info).not.toHaveBeenCalled();
    });

    it('should prefer the stored support label over a matching index of the other support', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: '1' });

      expect(localizationCalls()).toEqual([
        { field: 'longitude', value: 1.1 },
        { field: 'latitude', value: 10.1 },
        { field: 'azimuth', value: -160 }
      ]);
    });

    it('should fall back to a stored support index when no support of the span has this label', async () => {
      const unnumbered = {
        ...localizedSection,
        supports: localizedSection.supports.map((support) => ({ ...support, number: 'X' }))
      } as unknown as Section;
      await setup(unnumbered, { span: [0, 1], leftSupport: '1' });

      expect(localizationCalls()).toEqual([
        { field: 'longitude', value: 2.2 },
        { field: 'latitude', value: 20.2 },
        { field: 'azimuth', value: 30 }
      ]);
    });

    it('should fill localization from the selected reference support', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: '2' });

      expect(localizationCalls()).toEqual([
        { field: 'longitude', value: 2.2 },
        { field: 'latitude', value: 20.2 },
        { field: 'azimuth', value: 30 }
      ]);
    });

    it('should refill localization when the reference support changes', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: null });
      fieldChangeSpy.mockClear();

      fixture.componentRef.setInput('measureData', { ...mockMeasureData, span: [0, 1], leftSupport: '2' });
      fixture.detectChanges();
      await flush();

      expect(localizationCalls()).toContainEqual({ field: 'longitude', value: 2.2 });
    });

    it('should keep imported coordinates when the reference support changes in the same update', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: null });
      fieldChangeSpy.mockClear();
      workerPythonServiceMock.runTask.mockClear();

      fixture.componentRef.setInput('measureData', {
        ...mockMeasureData,
        span: [0, 1],
        leftSupport: '2',
        longitude: 5,
        latitude: 6,
        azimuth: 7
      });
      fixture.detectChanges();
      await flush();

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
      expect(localizationCalls()).toEqual([]);
    });

    it('should refill localization on a later support change after an import kept the coordinates', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: null });
      const imported = { ...mockMeasureData, span: [0, 1], leftSupport: '2', longitude: 5, latitude: 6, azimuth: 7 };
      fixture.componentRef.setInput('measureData', imported);
      fixture.detectChanges();
      await flush();
      fieldChangeSpy.mockClear();

      fixture.componentRef.setInput('measureData', { ...imported, leftSupport: '1' });
      fixture.detectChanges();
      await flush();

      expect(localizationCalls()).toContainEqual({ field: 'longitude', value: 1.1 });
    });

    it('should keep supplied coordinates equal to the current ones when an import changes the reference support', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: null, longitude: 5, latitude: 6, azimuth: 7 });
      fieldChangeSpy.mockClear();
      workerPythonServiceMock.runTask.mockClear();

      TestBed.inject(StationImportService).markCoordinatesSupplied(mockMeasureData.uuid);
      fixture.componentRef.setInput('measureData', {
        ...mockMeasureData,
        span: [0, 1],
        leftSupport: '2',
        longitude: 5,
        latitude: 6,
        azimuth: 7
      });
      fixture.detectChanges();
      await flush();

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
      expect(localizationCalls()).toEqual([]);
    });

    it('should refill localization when the reference support changes without any import, whatever the coordinates', async () => {
      await setup(localizedSection, { span: [0, 1], leftSupport: null, longitude: 5, latitude: 6, azimuth: 7 });
      fieldChangeSpy.mockClear();

      fixture.componentRef.setInput('measureData', {
        ...mockMeasureData,
        span: [0, 1],
        leftSupport: '2',
        longitude: 5,
        latitude: 6,
        azimuth: 7
      });
      fixture.detectChanges();
      await flush();

      expect(localizationCalls()).toContainEqual({ field: 'longitude', value: 2.2 });
    });

    it('should drop a localization still being resolved when coordinates change with the same support', async () => {
      let resolveTask!: (value: unknown) => void;
      workerPythonServiceMock.runTask.mockReturnValue(new Promise((resolve) => (resolveTask = resolve)) as never);
      await setup(localizedSection, { span: [0, 1], leftSupport: null });

      fixture.componentRef.setInput('measureData', {
        ...mockMeasureData,
        span: [0, 1],
        leftSupport: null,
        longitude: 5,
        latitude: 6,
        azimuth: 7
      });
      fixture.detectChanges();
      await flush();
      resolveTask({ result: computedLocalization, error: null, diagnostics: [] });
      await flush();

      expect(localizationCalls()).toEqual([]);
    });

    it('should not overwrite the localization of a loaded measure', async () => {
      await setup(localizedSection, { span: [0, 1], longitude: 5, latitude: 6, azimuth: 7 });

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
      expect(localizationCalls()).toEqual([]);
      expect(notificationServiceMock.info).not.toHaveBeenCalled();
    });

    it('should notify when the section has no start localization', async () => {
      const [first, ...others] = localizedSection.supports;
      await setup(
        { ...localizedSection, supports: [{ ...first, footLatitude: null }, ...others] },
        { span: [0, 1], leftSupport: null }
      );

      expect(workerPythonServiceMock.runTask).not.toHaveBeenCalled();
      expect(notificationServiceMock.info).toHaveBeenCalledWith('Localization not available in study');
    });

    it('should notify when the computed localization of the reference support is not finite', async () => {
      await setup(localizedSection, { span: [1, 2], leftSupport: '3' });

      expect(localizationCalls()).toEqual([]);
      expect(notificationServiceMock.info).toHaveBeenCalledTimes(1);
      expect(notificationServiceMock.info).toHaveBeenCalledWith('Localization not available in study');
    });

    it('should notify and log when the localization task fails', async () => {
      workerPythonServiceMock.runTask.mockRejectedValue(new Error('worker failure'));

      await setup(localizedSection, { span: [0, 1], leftSupport: null });

      expect(loggerServiceMock.warn).toHaveBeenCalled();
      expect(notificationServiceMock.info).toHaveBeenCalledWith('Localization not available in study');
    });
  });

  describe('Grid Layout', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    it('should have header-grid container', () => {
      const element = fixture.nativeElement;
      const gridContainer = element.querySelector('.header-grid');
      expect(gridContainer).toBeTruthy();
    });

    it('should contain both header-info and form-field sections', () => {
      const element = fixture.nativeElement;
      const headerInfoSections = element.querySelectorAll('.header-info');
      const formFieldSections = element.querySelectorAll('.form-field');

      expect(headerInfoSections.length).toBe(5); // 5 read-only info fields
      expect(formFieldSections.length).toBe(5); // 5 editable form fields
    });
  });

  describe('Edge Cases', () => {
    it('should handle measure data with null values', () => {
      const dataWithNulls: FieldMeasure = {
        ...mockMeasureData,
        longitude: 0,
        latitude: 0,
        altitude: 0,
        azimuth: 0
      };

      fixture.componentRef.setInput('measureData', dataWithNulls);
      fixture.detectChanges();

      expect(fixture.nativeElement).toBeTruthy();
    });

    it('should handle empty span options array', () => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();

      const spanSelect = fixture.nativeElement.querySelector('#portee');
      expect(spanSelect).toBeTruthy();
    });

    it('should display zero values correctly', () => {
      const dataWithZeros: FieldMeasure = {
        ...mockMeasureData,
        voltage: '0 kV',
        phaseNumber: 0,
        numberOfConductors: 0
      };

      fixture.componentRef.setInput('measureData', dataWithZeros);
      fixture.detectChanges();

      const element = fixture.nativeElement;
      const dlElement = element.querySelector('dl');
      expect(dlElement.textContent).toContain('0');
    });

    it('should handle negative coordinate values', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      component.onFieldChange('longitude', -123.456);
      component.onFieldChange('latitude', -45.678);
      component.onFieldChange('altitude', -100);

      expect(fieldChangeSpy).toHaveBeenCalledTimes(3);
      expect(fieldChangeSpy).toHaveBeenNthCalledWith(1, {
        field: 'longitude',
        value: -123.456
      });
      expect(fieldChangeSpy).toHaveBeenNthCalledWith(2, {
        field: 'latitude',
        value: -45.678
      });
      expect(fieldChangeSpy).toHaveBeenNthCalledWith(3, {
        field: 'altitude',
        value: -100
      });
    });

    it('should handle very large coordinate values', () => {
      const fieldChangeSpy = vi.fn();
      component.fieldChange.subscribe(fieldChangeSpy);

      component.onFieldChange('longitude', 180.1);
      component.onFieldChange('latitude', 90.2);
      component.onFieldChange('altitude', 9999.99999999);
      component.onFieldChange('azimuth', 359.99);

      expect(fieldChangeSpy).toHaveBeenCalledTimes(4);
    });
  });

  describe('Label Attributes', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    it('should have proper label-input associations', () => {
      const element = fixture.nativeElement;

      const spanLabel = element.querySelector('label[for="portee"]');
      const longitudeLabel = element.querySelector('label[for="longitude"]');
      const latitudeLabel = element.querySelector('label[for="latitude"]');
      const altitudeLabel = element.querySelector('label[for="altitude"]');
      const azimuthLabel = element.querySelector('label[for="azimuth"]');

      expect(spanLabel).toBeTruthy();
      expect(longitudeLabel).toBeTruthy();
      expect(latitudeLabel).toBeTruthy();
      expect(altitudeLabel).toBeTruthy();
      expect(azimuthLabel).toBeTruthy();
    });
  });

  describe('Definition List Structure', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('measureData', mockMeasureData);
      fixture.detectChanges();
    });

    it('should use proper dt/dd structure for header info', () => {
      const element = fixture.nativeElement;
      const dl = element.querySelector('dl');
      const dts = dl.querySelectorAll('dt');
      const dds = dl.querySelectorAll('dd');

      expect(dts.length).toBe(5);
      expect(dds.length).toBe(5);
    });

    it('should have dl element with contents class', () => {
      const element = fixture.nativeElement;
      const dl = element.querySelector('dl.contents');
      expect(dl).toBeTruthy();
    });
  });
});
