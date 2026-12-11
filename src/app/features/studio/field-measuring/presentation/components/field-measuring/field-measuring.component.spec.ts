import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, Input, Output, EventEmitter } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal, WritableSignal } from '@angular/core';
import { FieldMeasuringComponent } from './field-measuring.component';
import { ToolbarDialogService } from '@features/studio/toolbar/presentation/services/toolbar-dialog.service';
import { createTestMeasureData } from '../../helpers';
import { FieldMeasure, PepResult } from '../../../domain/types';
import { MessageService } from 'primeng/api';
import { SectionService } from '@services/section/section.service';
import { StudiesService } from '@services/studies/studies.service';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { BehaviorSubject } from 'rxjs';
import { Section, SkyCover, Study } from '@shared/domain';
import { LinesService } from '@shared/catalog/services/lines.service';
import { CablesService } from '@shared/catalog/services/cables.service';
import { TRANSIT_BOUNDS } from '../../constants';
import { FieldMeasureReportService } from '../../services/field-measure-report/field-measure-report.service';
import { GetSectionOutput } from '@services/worker_python/tasks/types';

import { TranslocoModule, TranslocoTestingModule } from '@jsverse/transloco';
@Component({
  selector: 'app-button',
  standalone: true,
  template: '<button><ng-content></ng-content></button>'
})
class MockButtonComponent {}

@Component({
  selector: 'app-icon',
  standalone: true,
  template: ''
})
class MockIconComponent {}

@Component({
  selector: 'app-header',
  standalone: true,
  template: ''
})
class MockHeaderComponent {
  @Input() measureData: unknown;
  @Output() fieldChange = new EventEmitter<unknown>();
}

@Component({
  selector: 'app-field-datas',
  standalone: true,
  template: ''
})
class MockFieldDatasComponent {
  @Input() isNameAlreadyTaken = false;
  @Input() measureData: unknown;
  @Output() fieldChange = new EventEmitter<unknown>();
}

@Component({
  selector: 'app-calculus-setting',
  standalone: true,
  template: ''
})
class MockCalculusSettingComponent {
  @Input() measureData: unknown;
  @Output() measureDataChange = new EventEmitter<unknown>();
}

@Component({
  selector: 'app-temperature-calculation',
  standalone: true,
  template: ''
})
class MockTemperatureCalculationComponent {
  @Input() windDirectionOptions: unknown[] = [];
  @Input() skyCoverOptions: unknown[] = [];
  @Input() measureData: unknown;
  @Output() measureDataChange = new EventEmitter<unknown>();
}

@Component({
  selector: 'app-parameter-at-15c-without-wind',
  standalone: true,
  template: ''
})
class MockParameterAt15cWithoutWindComponent {
  @Input() measureData: unknown;
  @Output() measureDataChange = new EventEmitter<unknown>();
}

describe('FieldMeasuringComponent', () => {
  let component: FieldMeasuringComponent;
  let fixture: ComponentFixture<FieldMeasuringComponent>;
  let toolbarDialogService: ToolbarDialogService;
  let mockReportService: { generateReport: ReturnType<typeof vi.fn> };

  const getByTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    const mockMessageService = {
      add: vi.fn()
    } as unknown as MessageService;

    const mockStudiesService = {
      ready: new BehaviorSubject<boolean>(true),
      currentStudy: vi.fn().mockReturnValue(null),
      getStudy: vi.fn(),
      getStudyAsObservable: vi.fn(),
      updateStudy: vi.fn().mockResolvedValue(undefined)
    } as unknown as StudiesService;

    const mockSectionService = {
      setCurrentSection: vi.fn()
    } as unknown as SectionService;

    // Create a test measure with a proper UUID
    const testMeasure = createTestMeasureData({
      uuid: 'test-measure-uuid'
    });

    const mockSection: Section = {
      uuid: 'test-section-uuid',
      field_measures: [testMeasure],
      selected_field_measure_uuid: testMeasure.uuid,
      initial_conditions: [],
      charges: []
    } as unknown as Section;

    const mockSpanService = {
      section: signal<Section | null>(mockSection)
    };

    const mockPlotService = {
      modifySection: vi.fn().mockResolvedValue(undefined),
      study: signal<Study | null>(null),
      litData: signal<GetSectionOutput | null>(null)
    } as unknown as PlotService;

    mockReportService = { generateReport: vi.fn().mockResolvedValue(undefined) };

    const mockLinesService = {
      getLines: vi.fn().mockResolvedValue([])
    } as unknown as LinesService;

    const mockCablesService = {
      getCables: vi.fn().mockResolvedValue([]),
      ready: new BehaviorSubject<boolean>(true)
    } as unknown as CablesService;

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'common.export': 'Export',
              'common.report': 'Report',
              'common.save': 'Save',
              'field-measuring.actions.success-detail': 'Data saved successfully',
              'common.success': 'Success',
              'common.error': 'Error',
              'field-measuring.tabs.parameter-15c': 'Parameter at 15\u00b0C without wind',
              'field-measuring.tabs.parameter-calculation': 'Parameter calculation',
              'field-measuring.tabs.temperature-calculation': 'Temperature calculation',
              'field-measuring.tabs.terrain-data': 'Terrain data',
              'field-measuring.shared.dialog-title': 'Compute base parameter from terrain measurement'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        })
      ],
      providers: [
        ToolbarDialogService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MessageService, useValue: mockMessageService },
        { provide: StudiesService, useValue: mockStudiesService },
        { provide: SectionService, useValue: mockSectionService },
        { provide: PlotService, useValue: mockPlotService },
        { provide: PlotSpanService, useValue: mockSpanService },
        { provide: LinesService, useValue: mockLinesService },
        { provide: CablesService, useValue: mockCablesService },
        { provide: FieldMeasureReportService, useValue: mockReportService }
      ]
    })
      .overrideComponent(FieldMeasuringComponent, {
        set: {
          imports: [
            TabsModule,
            TranslocoModule,
            MockButtonComponent,
            MockIconComponent,
            MockHeaderComponent,
            MockFieldDatasComponent,
            MockCalculusSettingComponent,
            MockTemperatureCalculationComponent,
            MockParameterAt15cWithoutWindComponent
          ]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(FieldMeasuringComponent);
    component = fixture.componentInstance;
    toolbarDialogService = TestBed.inject(ToolbarDialogService);
  });

  describe('Component Creation', () => {
    it('should initialize measureData with createInitialMeasureData result', () => {
      // Component initializes with createInitialMeasureData(null, '') which creates mostly null values
      const measureData = component.measureData();
      expect(measureData).toBeDefined();
      expect(measureData.calculationMethod).toBe('papoto');
      expect(measureData.calculationType).toBe('tangente');
      expect(measureData.diffuseSolarFlux).toBe(123);
      expect(measureData.diffuseDirectSolarFlux).toBe(246);
    });

    it('should initialize activeTab with terrainData', () => {
      expect(component.activeTab()).toBe('terrainData');
    });
  });

  describe('Lifecycle Hooks', () => {
    it('should clear templates on ngOnDestroy', () => {
      const setTemplatesSpy = vi.spyOn(toolbarDialogService, 'setTemplates');

      component.ngOnDestroy();

      expect(setTemplatesSpy).toHaveBeenCalledWith({});
    });

    it('should react to dialog open state in effect', async () => {
      toolbarDialogService.openTool('field-measuring');
      fixture.detectChanges();

      // field-measuring opens init phase first
      expect(toolbarDialogService.isOpen()).toBe(true);
      expect(toolbarDialogService.phase()).toBe('init');
    });
  });

  describe('Signal Properties', () => {
    it('should have windDirectionOptions signal initialized', () => {
      expect(component.windDirectionOptions()).toBeDefined();
      expect(Array.isArray(component.windDirectionOptions())).toBe(true);
    });

    it('should have skyCoverOptions signal initialized', () => {
      expect(component.skyCoverOptions()).toBeDefined();
      expect(Array.isArray(component.skyCoverOptions())).toBe(true);
    });

    it('should have leftSupportOptions signal initialized', () => {
      expect(component.leftSupportOptions()).toBeDefined();
      expect(Array.isArray(component.leftSupportOptions())).toBe(true);
    });
  });

  describe('onVisibleChange', () => {
    it('should close tool when visible is false', () => {
      const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');

      component.onVisibleChange(false);

      expect(closeToolSpy).toHaveBeenCalled();
    });

    it('should not close tool when visible is true', () => {
      const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');

      component.onVisibleChange(true);

      expect(closeToolSpy).not.toHaveBeenCalled();
    });
  });

  describe('onFieldChange', () => {
    it('should update measureData signal with new field value', () => {
      const initialData = component.measureData();

      component.onFieldChange('longitude', 45.123456);

      const updatedData = component.measureData();
      expect(updatedData.longitude).toBe(45.123456);
      expect(updatedData).not.toBe(initialData);
    });

    it('should preserve other fields when updating one field', () => {
      const initialLine = component.measureData().link;

      component.onFieldChange('longitude', 99.999999);

      expect(component.measureData().link).toBe(initialLine);
      expect(component.measureData().longitude).toBe(99.999999);
    });

    it('should handle multiple field changes', () => {
      component.onFieldChange('longitude', 10);
      component.onFieldChange('latitude', 20);
      component.onFieldChange('altitude', 30);

      const data = component.measureData();
      expect(data.longitude).toBe(10);
      expect(data.latitude).toBe(20);
      expect(data.altitude).toBe(30);
    });

    it('should handle string field changes', () => {
      component.onFieldChange('link', 'New Line Name');
      expect(component.measureData().link).toBe('New Line Name');
    });

    it('should handle null field changes', () => {
      component.onFieldChange('ambientTemperature', null);
      expect(component.measureData().ambientTemperature).toBeNull();
    });

    it('should clear stale PAPOTO output when any PAPOTO input field changes', () => {
      // Set up measure data with computed PAPOTO output
      const measureDataWithOutput = createTestMeasureData({
        spanLength: 100,
        HL: 1,
        H1: 2,
        H2: 3,
        H3: 4,
        HR: 5,
        outputs: {
          papoto: {
            parameter: 500,
            parameter_1_2: 1,
            parameter_2_3: 2,
            parameter_1_3: 3,
            checkValidity: true,
            uncertainty: 0.1
          },
          cableTemperature: null,
          parameter15C: null,
          tangentAimingSupport: null,
          tangentAimingExterior: null,
          tangentAimingInterior: null
        }
      });
      component.measureData.set(measureDataWithOutput);

      expect(component.measureData().outputs.papoto).not.toBeNull();

      // Change a PAPOTO input field
      component.onFieldChange('spanLength', 150);

      // Verify PAPOTO output is cleared
      expect(component.measureData().spanLength).toBe(150);
      expect(component.measureData().outputs.papoto).toBeNull();
    });

    it('should preserve PAPOTO output when non-PAPOTO input field changes', () => {
      // Set up measure data with computed PAPOTO output
      const measureDataWithOutput = createTestMeasureData({
        spanLength: 100,
        outputs: {
          papoto: {
            parameter: 500,
            parameter_1_2: 1,
            parameter_2_3: 2,
            parameter_1_3: 3,
            checkValidity: true,
            uncertainty: 0.1
          },
          cableTemperature: null,
          parameter15C: null,
          tangentAimingSupport: null,
          tangentAimingExterior: null,
          tangentAimingInterior: null
        }
      });
      component.measureData.set(measureDataWithOutput);

      const originalOutput = component.measureData().outputs.papoto;

      // Change a non-PAPOTO field
      component.onFieldChange('windSpeed', 12);

      // Verify PAPOTO output is preserved
      expect(component.measureData().windSpeed).toBe(12);
      expect(component.measureData().outputs.papoto).toBe(originalOutput);
    });

    it('should clear PAPOTO output for all PAPOTO input fields', () => {
      const papotoInputFields: (keyof FieldMeasure)[] = [
        'leftSupport',
        'spanLength',
        'measuredElevationDifference',
        'HL',
        'H1',
        'H2',
        'H3',
        'HR',
        'VL',
        'V1',
        'V2',
        'V3',
        'VR'
      ];

      papotoInputFields.forEach((field) => {
        const measureDataWithOutput = createTestMeasureData({
          outputs: {
            papoto: {
              parameter: 500,
              parameter_1_2: 1,
              parameter_2_3: 2,
              parameter_1_3: 3,
              checkValidity: true,
              uncertainty: 0.1
            },
            cableTemperature: null,
            parameter15C: null,
            tangentAimingSupport: null,
            tangentAimingExterior: null,
            tangentAimingInterior: null
          }
        });
        component.measureData.set(measureDataWithOutput);

        expect(component.measureData().outputs.papoto).not.toBeNull();

        // Change the PAPOTO input field with appropriate test value
        const testValue = field === 'leftSupport' ? '1' : field === 'calculationType' ? 'parametre' : 100;
        component.onFieldChange(field, testValue);

        // Verify PAPOTO output is cleared
        expect(component.measureData().outputs.papoto).toBeNull(
          `PAPOTO output should be cleared when ${field} changes`
        );
      });
    });
  });

  describe('onExport', () => {
    const createFullyValidMeasureData = (overrides?: Partial<FieldMeasure>): FieldMeasure =>
      createTestMeasureData({
        name: 'MT 1',
        span: [0, 1],
        longitude: 1,
        latitude: 1,
        altitude: 100,
        azimuth: 10,
        windSpeed: 5,
        ambientTemperature: 20,
        windDirection: 'N',
        skyCover: SkyCover.N0,
        transit: (TRANSIT_BOUNDS.min + TRANSIT_BOUNDS.max) / 2,
        measuredDiffusedPlusDirectSolarFlux: 100,
        leftSupport: '0',
        spanLength: 100,
        measuredElevationDifference: 5,
        HL: 1,
        H1: 2,
        H2: 3,
        H3: 4,
        HR: 5,
        VL: 1,
        V1: 2,
        V2: 3,
        V3: 4,
        VR: 5,
        updateMode15C: 'auto',
        outputs: {
          papoto: {
            parameter: 500,
            parameter_1_2: 1,
            parameter_2_3: 2,
            parameter_1_3: 3,
            checkValidity: true,
            uncertainty: 0.1
          },
          cableTemperature: {
            cableSolarFlux: 100,
            cableTemperature: 25,
            cableTemperatureUncertainty: 1
          },
          parameter15C: {
            parameter15C: 480,
            parameter15CMinusUncertainty: 470,
            parameter15CPlusUncertainty: 490
          },
          tangentAimingSupport: null,
          tangentAimingExterior: null,
          tangentAimingInterior: null
        },
        ...overrides
      });

    it('should export successfully even when a tab is invalid, exporting missing fields as null', () => {
      component.measureData.set(createTestMeasureData({ name: 'Invalid' }));
      const messageService = TestBed.inject(MessageService);
      const addSpy = vi.spyOn(messageService, 'add');
      const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
      const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

      component.onExport();

      expect(addSpy).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);

      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
      clickSpy.mockRestore();
    });

    it('should download the measure data as a JSON file via the Blob fallback when showSaveFilePicker is unavailable', () => {
      component.measureData.set(createFullyValidMeasureData());

      const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
      const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      const createElementSpy = vi.spyOn(document, 'createElement');

      component.onExport();

      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
      const blobArg = createObjectUrlSpy.mock.calls[0][0] as Blob;
      expect(blobArg.type).toBe('application/json');

      const anchor = createElementSpy.mock.results.find((result) => result.value.tagName === 'A')
        ?.value as HTMLAnchorElement;
      expect(anchor.download).toMatch(/^Export Mesure de terrain_MT 1_.*\.json$/);
      expect(anchor.href).toBe('blob:test');
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:test');

      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
      clickSpy.mockRestore();
      createElementSpy.mockRestore();
    });

    it('should save via showSaveFilePicker when the File System Access API is available', async () => {
      component.measureData.set(createFullyValidMeasureData());

      const writable = {
        write: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined)
      };
      const handle = {
        createWritable: vi.fn().mockResolvedValue(writable)
      };
      const showSaveFilePickerSpy = vi.fn().mockResolvedValue(handle);
      (globalThis as typeof globalThis & { showSaveFilePicker?: unknown }).showSaveFilePicker = showSaveFilePickerSpy;
      const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL');

      await component.onExport();

      expect(showSaveFilePickerSpy).toHaveBeenCalledTimes(1);
      expect(handle.createWritable).toHaveBeenCalledTimes(1);
      expect(writable.write).toHaveBeenCalledTimes(1);
      const jsonArg = writable.write.mock.calls[0][0] as string;
      expect(JSON.parse(jsonArg).groundMeasurement).toBeDefined();
      expect(writable.close).toHaveBeenCalledTimes(1);
      expect(createObjectUrlSpy).not.toHaveBeenCalled();

      createObjectUrlSpy.mockRestore();
      delete (globalThis as typeof globalThis & { showSaveFilePicker?: unknown }).showSaveFilePicker;
    });

    it('should export the saved snapshot, not the unsaved live data', async () => {
      component.measureData.set(createFullyValidMeasureData());
      await component.onSave();
      const saved = component.measureData();
      component.measureData.set({ ...saved, outputs: { ...saved.outputs, parameter15C: null } });
      const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
      const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

      await component.onExport();

      const blobArg = createObjectUrlSpy.mock.calls[0][0] as Blob;
      expect(await blobArg.text()).toContain('480');

      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
      clickSpy.mockRestore();
    });

    it('should not fall back to the Blob download when the user cancels the save picker', async () => {
      component.measureData.set(createFullyValidMeasureData());

      const showSaveFilePickerSpy = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
      (globalThis as typeof globalThis & { showSaveFilePicker?: unknown }).showSaveFilePicker = showSaveFilePickerSpy;
      const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL');

      await component.onExport();

      expect(showSaveFilePickerSpy).toHaveBeenCalledTimes(1);
      expect(createObjectUrlSpy).not.toHaveBeenCalled();

      createObjectUrlSpy.mockRestore();
      delete (globalThis as typeof globalThis & { showSaveFilePicker?: unknown }).showSaveFilePicker;
    });

    it('should export successfully in auto mode even when the parameter at 15°C has not been computed yet', async () => {
      component.measureData.set(
        createFullyValidMeasureData({
          updateMode15C: 'auto',
          outputs: {
            papoto: null,
            cableTemperature: null,
            parameter15C: null,
            tangentAimingSupport: null,
            tangentAimingExterior: null,
            tangentAimingInterior: null
          }
        })
      );
      const messageService = TestBed.inject(MessageService);
      const addSpy = vi.spyOn(messageService, 'add');
      const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
      const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

      await component.onExport();

      expect(addSpy).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);

      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
      clickSpy.mockRestore();
    });
  });

  describe('canReportOrExport', () => {
    const validMeasure = () =>
      createTestMeasureData({
        name: 'MT 1',
        span: [0, 1],
        longitude: 1,
        latitude: 1,
        altitude: 100,
        azimuth: 10,
        windSpeed: 5,
        ambientTemperature: 20,
        windDirection: 'N',
        skyCover: SkyCover.N0,
        transit: (TRANSIT_BOUNDS.min + TRANSIT_BOUNDS.max) / 2,
        measuredDiffusedPlusDirectSolarFlux: 100,
        leftSupport: '0',
        spanLength: 100,
        measuredElevationDifference: 5,
        HL: 1,
        H1: 2,
        H2: 3,
        H3: 4,
        HR: 5,
        VL: 1,
        V1: 2,
        V2: 3,
        V3: 4,
        VR: 5
      });

    it('should be false when the form is invalid, even once saved', async () => {
      component.measureData.set({ ...validMeasure(), windSpeed: null });
      await component.onSave();
      expect(component.canReportOrExport()).toBe(false);
    });

    it('should be false when the form is valid but not saved', () => {
      component.measureData.set(validMeasure());
      expect(component.canReportOrExport()).toBe(false);
    });

    it('should be true when the form is valid and saved', async () => {
      component.measureData.set(validMeasure());
      await component.onSave();
      expect(component.canReportOrExport()).toBe(true);
    });

    it('should stay true when opening only cleared a stale automatic 15°C result (no input edited since the save)', async () => {
      const base = validMeasure();
      component.measureData.set({
        ...base,
        outputs: {
          ...base.outputs,
          parameter15C: { parameter15CMinusUncertainty: 1, parameter15C: 2, parameter15CPlusUncertainty: 3 }
        }
      });
      await component.onSave();
      const saved = component.measureData();
      component.measureData.set({ ...saved, outputs: { ...saved.outputs, parameter15C: null } });
      expect(component.hasEditedInputs()).toBe(false);
      expect(component.canReportOrExport()).toBe(true);
    });

    it('should be false when only the calculus method was switched since the save', async () => {
      component.measureData.set(validMeasure());
      await component.onSave();
      component.measureData.set({ ...component.measureData(), calculationMethod: 'tangente-aiming' });
      expect(component.hasEditedInputs()).toBe(false);
      expect(component.canReportOrExport()).toBe(false);
    });

    it('should be false on the parameter calculation tab with PEP, which has no result to report yet', async () => {
      component.measureData.set({ ...validMeasure(), calculationMethod: 'pep' });
      await component.onSave();
      component.activeTab.set('parameterCalculation');
      expect(component.isParameterCalculationValid()).toBe(false);
      expect(component.canReportOrExport()).toBe(false);
    });

    it('should explain nothing when the buttons are active', async () => {
      component.measureData.set(validMeasure());
      await component.onSave();
      expect(component.reportExportBlockedReason()).toBeNull();
    });

    it('should name the invalid data as the reason of the inactive buttons', async () => {
      component.measureData.set({ ...validMeasure(), windSpeed: null });
      await component.onSave();
      const reason = component.reportExportBlockedReason();
      expect(reason).toContain('field-measuring.report.blocked-invalid-tabs');
      expect(reason).not.toContain('field-measuring.report.blocked-unsaved');
    });

    it('should give a single reason at a time, the invalid data before the missing save', () => {
      component.measureData.set({ ...validMeasure(), windSpeed: null });
      const reason = component.reportExportBlockedReason();
      expect(reason).toContain('field-measuring.report.blocked-invalid-tabs');
      expect(reason).not.toContain('field-measuring.report.blocked-unsaved');
    });

    it('should name the missing save as the reason of the inactive buttons', () => {
      component.measureData.set(validMeasure());
      const reason = component.reportExportBlockedReason();
      expect(reason).toContain('field-measuring.report.blocked-unsaved');
      expect(reason).not.toContain('field-measuring.report.blocked-invalid-tabs');
    });

    it('should become false again once an input is edited after the save', async () => {
      component.measureData.set(validMeasure());
      await component.onSave();
      component.onFieldChange('windSpeed', 12);
      expect(component.canReportOrExport()).toBe(false);
    });

    it('should ignore the invalid data of a tab that is not displayed', async () => {
      component.measureData.set({ ...validMeasure(), transit: null, windSpeed: null });
      await component.onSave();
      component.activeTab.set('parameterCalculation');
      expect(component.canReportOrExport()).toBe(true);
      component.activeTab.set('parameterAt15CWithoutWind');
      expect(component.canReportOrExport()).toBe(true);
    });

    it('should be false on every tab when the global form is invalid, even once saved', async () => {
      component.measureData.set({ ...validMeasure(), longitude: null });
      await component.onSave();
      component.activeTab.set('parameterCalculation');
      expect(component.canReportOrExport()).toBe(false);
      expect(component.reportExportBlockedReason()).toContain('field-measuring.report.blocked-invalid-global');
    });

    it('should be false when the displayed tab is invalid, even once saved', async () => {
      component.measureData.set({ ...validMeasure(), transit: null });
      await component.onSave();
      component.activeTab.set('temperatureCalculation');
      expect(component.canReportOrExport()).toBe(false);
      expect(component.reportExportBlockedReason()).toContain('field-measuring.report.blocked-invalid-tabs');
    });

    it.each([
      ['parameterCalculation', { HL: null }],
      [
        'parameterAt15CWithoutWind',
        { updateMode15C: 'manual' as const, manualParameterCalculation15CWithoutWind: null }
      ]
    ] as const)('should be false when the displayed %s tab is invalid, even once saved', async (tab, invalid) => {
      component.measureData.set({ ...validMeasure(), ...invalid });
      await component.onSave();
      component.activeTab.set(tab);
      expect(component.canReportOrExport()).toBe(false);
    });

    describe('PEP method (same rule as PAPOTO and tangent aiming: RG.MES.EXP-BTN.1, RG.MES.RAP-BTN.1)', () => {
      const validPep = () => ({
        ...validMeasure(),
        calculationMethod: 'pep' as const,
        pepLeftSupport: '0',
        lengthBetweenSightGD: 100,
        elevationDifferenceBetweenSightGD: 5,
        xSight1: 10,
        xSight2: 20,
        xSight3: 30,
        ySight1: -1,
        ySight2: -2,
        ySight3: -3
      });

      it('should be true with valid PEP inputs once saved, without a calculated result', async () => {
        component.measureData.set(validPep());
        await component.onSave();
        component.activeTab.set('parameterCalculation');
        expect(component.measureData().outputs.pep).toBeNull();
        expect(component.isParameterCalculationValid()).toBe(true);
        expect(component.canReportOrExport()).toBe(true);
        expect(component.reportExportBlockedReason()).toBeNull();
      });

      it('should stay true when a PEP result exists', async () => {
        const base = validPep();
        const pep = {
          parameter: 1,
          uncertainty: 1,
          parameter_1: 1,
          parameter_2: 1,
          parameter_3: 1,
          checkValidity: true
        };
        component.measureData.set({ ...base, outputs: { ...base.outputs, pep } });
        await component.onSave();
        component.activeTab.set('parameterCalculation');
        expect(component.canReportOrExport()).toBe(true);
      });

      it.each([
        ['without left support', { pepLeftSupport: null }],
        ['with an input out of its bounds', { xSight1: 5001 }],
        ['with an input below its lower bound', { xSight1: -0.01 }],
        ['with an empty input', { ySight2: null }]
      ] as const)('should be false %s, even once saved, and name the invalid tab', async (_label, invalid) => {
        component.measureData.set({ ...validPep(), ...invalid });
        await component.onSave();
        component.activeTab.set('parameterCalculation');
        expect(component.isParameterCalculationValid()).toBe(false);
        expect(component.canReportOrExport()).toBe(false);
        expect(component.reportExportBlockedReason()).toContain('field-measuring.report.blocked-invalid-tabs');
      });

      it.each([0, 5000])('should be true with an input exactly on its bound (xSight1 = %s)', async (xSight1) => {
        component.measureData.set({ ...validPep(), xSight1 });
        await component.onSave();
        component.activeTab.set('parameterCalculation');
        expect(component.isParameterCalculationValid()).toBe(true);
        expect(component.canReportOrExport()).toBe(true);
      });

      it('should be false when the PEP inputs are valid but not saved', () => {
        component.measureData.set(validPep());
        component.activeTab.set('parameterCalculation');
        expect(component.canReportOrExport()).toBe(false);
        expect(component.reportExportBlockedReason()).toContain('field-measuring.report.blocked-unsaved');
      });
    });

    describe('manual 15°C tab (RG: all four fields required, uncertainties positive, cable temperature signed)', () => {
      const manual15C = {
        parameterPapoto: 1000,
        parameterUncertaintyPapoto: 10,
        cableTemperatureCalibration: -5,
        cableTemperatureCalibrationUncertainty: 2
      };

      it.each([
        ['accept a negative cable temperature', manual15C, true],
        ['reject a missing parameter uncertainty', { ...manual15C, parameterUncertaintyPapoto: undefined }, false],
        ['reject a negative parameter uncertainty', { ...manual15C, parameterUncertaintyPapoto: -1 }, false],
        [
          'reject a negative temperature uncertainty',
          { ...manual15C, cableTemperatureCalibrationUncertainty: -1 },
          false
        ]
      ] as const)('should %s', async (_label, manualData, expected) => {
        component.measureData.set({
          ...validMeasure(),
          updateMode15C: 'manual',
          manualParameterCalculation15CWithoutWind: manualData
        });
        await component.onSave();
        component.activeTab.set('parameterAt15CWithoutWind');
        expect(component.isParameter15CValid()).toBe(expected);
        expect(component.canReportOrExport()).toBe(expected);
      });
    });
  });

  describe('onReport', () => {
    it('should generate the report of the current measure with its study context', async () => {
      component.measureData.set(createTestMeasureData({ name: 'Measure 1', span: [0, 1] }));

      await component.onReport();

      expect(mockReportService.generateReport).toHaveBeenCalledTimes(1);
      const data = mockReportService.generateReport.mock.calls[0][0];
      expect(data.measureName).toBe('Measure 1');
      expect(data.sections).toHaveLength(4);
    });

    it('should report the saved measure, not the unsaved edits', async () => {
      component.measureData.set(createTestMeasureData({ name: 'Saved name', calculationMethod: 'papoto' }));
      await component.onSave();
      component.measureData.set({ ...component.measureData(), name: 'Edited name', calculationMethod: 'pep' });

      await component.onReport();

      const data = mockReportService.generateReport.mock.calls[0][0];
      expect(data.measureName).toBe('Saved name');
      expect(data.sections[1].rows[0][0]?.value).toBe('common.papoto-label');
    });

    it('should generate the report for a tangent aiming method too', async () => {
      component.measureData.set(createTestMeasureData({ calculationMethod: 'tangente-aiming-interior' }));

      await component.onReport();

      expect(mockReportService.generateReport).toHaveBeenCalledTimes(1);
    });
  });

  describe('onSave', () => {
    it('should call modifySection with updated field_measures', async () => {
      const plotService = TestBed.inject(PlotService);
      const spanService = TestBed.inject(PlotSpanService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');

      // Open main dialog to initialize measureData from PlotService
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      await new Promise((resolve) => setTimeout(resolve, 100));

      const section = spanService.section();

      await component.onSave();

      expect(modifySectionSpy).toHaveBeenCalledWith({
        field_measures: [...(section?.field_measures || []), component.measureData()]
      });
    });

    it('should return early if section is not available', async () => {
      const plotService = TestBed.inject(PlotService);
      const spanService = TestBed.inject(PlotSpanService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');

      // Set section to null using the signal setter
      const sectionSignal = spanService.section as ReturnType<typeof signal<Section | null>>;
      sectionSignal.set(null);

      await component.onSave();

      expect(modifySectionSpy).not.toHaveBeenCalled();
      expect(closeToolSpy).not.toHaveBeenCalled();
    });

    it('should close tool dialog after saving', async () => {
      const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');

      // Open main dialog to initialize measureData from PlotService
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      await new Promise((resolve) => setTimeout(resolve, 100));

      await component.onSave();

      // onSave no longer closes the tool - it shows a success message instead
      expect(closeToolSpy).not.toHaveBeenCalled();
    });
  });

  describe('onSave - tangent aiming (support)', () => {
    it('should reset the non displayed field and persist the displayed ones', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      component.measureData.set(
        createTestMeasureData({
          calculationMethod: 'tangente-aiming',
          calculationType: 'parametre',
          cableParameter: 100,
          cableTangentAngle: 5
        })
      );

      await component.onSave();

      const saved = modifySectionSpy.mock.calls[0][0].field_measures?.at(-1);
      expect(saved?.cableParameter).toBe(100);
      expect(saved?.cableTangentAngle).toBeNull();
      expect(component.measureData().cableTangentAngle).toBeNull();
    });

    it('should persist the default span length when it is left empty', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      component.measureData.set(
        createTestMeasureData({
          calculationMethod: 'tangente-aiming',
          calculationType: 'parametre',
          tangentLeftSupport: '0',
          tangentSpanLength: null,
          cableParameter: 100
        })
      );

      await component.onSave();

      const saved = modifySectionSpy.mock.calls[0][0].field_measures?.at(-1);
      expect(saved?.tangentSpanLength).toBe(0);
      expect(component.measureData().tangentSpanLength).toBe(0);
    });

    it('should reset the papoto inputs when tangent aiming is active', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      component.measureData.set(
        createTestMeasureData({ calculationMethod: 'tangente-aiming', HL: 5, leftSupport: '1', cableTangentAngle: 100 })
      );

      await component.onSave();

      const saved = modifySectionSpy.mock.calls[0][0].field_measures?.at(-1);
      expect(saved?.HL).toBeNull();
      expect(saved?.leftSupport).toBeNull();
      expect(saved?.cableTangentAngle).toBe(100);
    });

    it('should reset tangent aiming to defaults when papoto is active', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      component.measureData.set(
        createTestMeasureData({ calculationMethod: 'papoto', HL: 5, tangentSpanLength: 12, cableTangentAngle: 5 })
      );

      await component.onSave();

      const saved = modifySectionSpy.mock.calls[0][0].field_measures?.at(-1);
      expect(saved?.HL).toBe(5);
      expect(saved?.tangentSpanLength).not.toBe(12);
      expect(saved?.cableTangentAngle).not.toBe(5);
    });

    it('should validate the tab through the tangent aiming rules', () => {
      component.measureData.set(createTestMeasureData({ calculationMethod: 'tangente-aiming' }));
      expect(component.isParameterCalculationValid()).toBe(false);
      component.measureData.set(
        createTestMeasureData({
          calculationMethod: 'tangente-aiming',
          tangentLeftSupport: '0',
          tangentSpanLength: 10,
          cableHAccDistance: 1,
          cableVerticalAccAngle: 1,
          cableTangentAngle: 100
        })
      );
      expect(component.isParameterCalculationValid()).toBe(true);
    });

    it('should take the tangent aiming result into account for computed outputs', () => {
      component.measureData.set(createTestMeasureData({ calculationMethod: 'tangente-aiming' }));
      expect(component.hasComputedOutputs()).toBe(false);
      const base = component.measureData();
      component.measureData.set({
        ...base,
        outputs: {
          ...base.outputs,
          tangentAimingSupport: { parameter: 1, uncertainty: 1, criterion: 1, checkValidity: true }
        }
      });
      expect(component.hasComputedOutputs()).toBe(true);
    });
  });

  describe.each(['tangente-aiming', 'tangente-aiming-exterior', 'tangente-aiming-interior'] as const)(
    'canSave - %s',
    (calculationMethod) => {
      const outputKey = {
        'tangente-aiming': 'tangentAimingSupport',
        'tangente-aiming-exterior': 'tangentAimingExterior',
        'tangente-aiming-interior': 'tangentAimingInterior'
      }[calculationMethod] as 'tangentAimingSupport';
      const result = { parameter: 1, uncertainty: 1, criterion: 1, checkValidity: true };
      const validMeasure = () =>
        createTestMeasureData({
          name: 'Measure 1',
          calculationMethod,
          tangentLeftSupport: '0',
          tangentSpanLength: 10,
          cableHAccDistance: 1,
          cableVerticalAccAngle: 1,
          cableTangentAngle: 100,
          exteriorLeftSupport: '0',
          exteriorSpanLength: 10,
          exteriorHAccDistance: 1,
          exteriorVerticalAccAngleLeft: 1,
          exteriorVerticalAccAngleRight: 1,
          exteriorTangentAngle: 100,
          interiorLeftSupport: '0',
          interiorSpanLength: 10,
          interiorHAccDistance: 1,
          interiorVerticalAccAngleLeft: 1,
          interiorVerticalAccAngleRight: 1,
          interiorTangentAngle: 100
        });

      it('should enable the save button without calculation', () => {
        component.measureData.set(validMeasure());
        expect(component.canSave()).toBe(true);
      });

      it('should enable the save button once the measure has been calculated', () => {
        const base = validMeasure();
        component.measureData.set({ ...base, outputs: { ...base.outputs, [outputKey]: result } });
        expect(component.canSave()).toBe(true);
      });

      it('should enable the save button even when the parameter inputs are incomplete', () => {
        const base = validMeasure();
        component.measureData.set({
          ...base,
          tangentSpanLength: null,
          exteriorSpanLength: null,
          interiorSpanLength: null
        });
        expect(component.isParameterCalculationValid()).toBe(false);
        expect(component.canSave()).toBe(true);
      });

      it('should enable the save button even when the terrain data is incomplete', () => {
        component.measureData.set({ ...validMeasure(), windSpeed: null, longitude: null });
        expect(component.isGlobalFormValid()).toBeFalsy();
        expect(component.isTerrainDataValid()).toBeFalsy();
        expect(component.canSave()).toBe(true);
      });

      it('should disable the save button when the measure has no name', () => {
        component.measureData.set({ ...validMeasure(), name: '  ' });
        expect(component.canSave()).toBe(false);
      });

      it('should disable the save button when the name is already taken', () => {
        component.measureData.set(validMeasure());
        vi.spyOn(component, 'isNameAlreadyTaken').mockReturnValue(true);
        expect(component.canSave()).toBe(false);
      });

      it('should re-enable the save button after a save when a parameter input is edited without calculation', async () => {
        const base = validMeasure();
        component.measureData.set({ ...base, outputs: { ...base.outputs, [outputKey]: result } });
        await component.onSave();
        expect(component.canSave()).toBe(false);
        const saved = component.measureData();
        component.measureData.set({
          ...saved,
          interiorHAccDistance: 3,
          outputs: { ...saved.outputs, [outputKey]: null }
        });
        expect(component.canSave()).toBe(true);
      });

      it('should keep the save button disabled after a save when only the calculus mode is switched', async () => {
        const base = validMeasure();
        component.measureData.set({ ...base, outputs: { ...base.outputs, [outputKey]: result } });
        await component.onSave();
        const saved = component.measureData();
        const otherMethod = (['tangente-aiming', 'tangente-aiming-exterior', 'tangente-aiming-interior'] as const).find(
          (method) => method !== calculationMethod
        )!;
        component.measureData.set({ ...saved, calculationMethod: otherMethod });
        expect(component.hasEditedInputs()).toBe(false);
        expect(component.canSave()).toBe(false);
      });

      it('should re-enable the save button after a save when a terrain field is edited', async () => {
        const base = validMeasure();
        component.measureData.set({ ...base, outputs: { ...base.outputs, [outputKey]: result } });
        await component.onSave();
        expect(component.canSave()).toBe(false);
        component.onFieldChange('windSpeed', 12);
        expect(component.canSave()).toBe(true);
      });
    }
  );

  describe('canSave - pep', () => {
    it('should re-enable the save button after a save when a PEP input is edited (RG.PEP.ENR-BTN.1)', async () => {
      component.measureData.set(
        createTestMeasureData({ name: 'Measure 1', calculationMethod: 'pep', pepLeftSupport: '0', xSight1: 10 })
      );
      await component.onSave();
      expect(component.canSave()).toBe(false);

      component.measureData.set({ ...component.measureData(), xSight1: 20 });
      expect(component.canSave()).toBe(true);
    });

    it('should save the PEP inputs and reset the inputs of the other methods (RG.PEP.ENR-BTN.2)', async () => {
      const modifySectionSpy = vi.spyOn(TestBed.inject(PlotService), 'modifySection');
      component.measureData.set(
        createTestMeasureData({
          name: 'Measure 1',
          calculationMethod: 'pep',
          pepLeftSupport: '0',
          xSight1: 10,
          ySight3: -5,
          HL: 5,
          tangentSpanLength: 400
        })
      );

      await component.onSave();

      const saved = modifySectionSpy.mock.calls[0][0].field_measures?.at(-1);
      expect(saved?.calculationMethod).toBe('pep');
      expect(saved?.pepLeftSupport).toBe('0');
      expect(saved?.xSight1).toBe(10);
      expect(saved?.ySight3).toBe(-5);
      expect(saved?.HL).toBeNull();
      expect(saved?.tangentSpanLength).not.toBe(400);
    });
  });

  describe('onSave - tangent aiming (exterior)', () => {
    it('should reset the non displayed field and the other modes, keeping the displayed ones', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      component.measureData.set(
        createTestMeasureData({
          calculationMethod: 'tangente-aiming-exterior',
          exteriorCalculationType: 'parametre',
          exteriorParameter: 100,
          exteriorTangentAngle: 5,
          HL: 5
        })
      );

      await component.onSave();

      const saved = modifySectionSpy.mock.calls[0][0].field_measures?.at(-1);
      expect(saved?.exteriorParameter).toBe(100);
      expect(saved?.exteriorTangentAngle).toBeNull();
      expect(saved?.HL).toBeNull();
    });

    it('should validate the tab through the exterior rules and gate the report/export buttons', () => {
      component.measureData.set(createTestMeasureData({ calculationMethod: 'tangente-aiming-exterior' }));
      expect(component.isTangentAimingMethod()).toBe(true);
      expect(component.isParameterCalculationValid()).toBe(false);
      component.measureData.set(
        createTestMeasureData({
          calculationMethod: 'tangente-aiming-exterior',
          exteriorLeftSupport: '0',
          exteriorSpanLength: 10,
          exteriorHAccDistance: 1,
          exteriorVerticalAccAngleLeft: 1,
          exteriorVerticalAccAngleRight: 1,
          exteriorTangentAngle: 100
        })
      );
      expect(component.isParameterCalculationValid()).toBe(true);
    });

    it('should take the exterior result into account for computed outputs', () => {
      component.measureData.set(createTestMeasureData({ calculationMethod: 'tangente-aiming-exterior' }));
      expect(component.hasComputedOutputs()).toBe(false);
      const base = component.measureData();
      component.measureData.set({
        ...base,
        outputs: {
          ...base.outputs,
          tangentAimingExterior: { parameter: 1, uncertainty: 1, criterion: 1, checkValidity: true }
        }
      });
      expect(component.hasComputedOutputs()).toBe(true);
    });
  });

  describe('onSave - tangent aiming (interior)', () => {
    it('should persist the displayed fields and reset the other modes', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      component.measureData.set(
        createTestMeasureData({
          calculationMethod: 'tangente-aiming-interior',
          interiorTangentAngle: 100,
          interiorHAccDistance: 4000,
          HL: 5,
          exteriorSpanLength: 300
        })
      );

      await component.onSave();

      const saved = modifySectionSpy.mock.calls[0][0].field_measures?.at(-1);
      expect(saved?.interiorTangentAngle).toBe(100);
      expect(saved?.interiorParameter).toBeNull();
      expect(saved?.interiorHAccDistance).toBe(4000);
      expect(saved?.HL).toBeNull();
      expect(saved?.exteriorSpanLength).toBe(0);
    });

    it('should validate the tab through the interior rules and gate the report/export buttons', () => {
      component.measureData.set(createTestMeasureData({ calculationMethod: 'tangente-aiming-interior' }));
      expect(component.isTangentAimingMethod()).toBe(true);
      expect(component.isParameterCalculationValid()).toBe(false);
      component.measureData.set(
        createTestMeasureData({
          calculationMethod: 'tangente-aiming-interior',
          interiorLeftSupport: '0',
          interiorSpanLength: 10,
          interiorHAccDistance: 1,
          interiorVerticalAccAngleLeft: 1,
          interiorVerticalAccAngleRight: 1,
          interiorTangentAngle: 100
        })
      );
      expect(component.isParameterCalculationValid()).toBe(true);
    });

    it('should take the interior result into account for computed outputs', () => {
      component.measureData.set(createTestMeasureData({ calculationMethod: 'tangente-aiming-interior' }));
      expect(component.hasComputedOutputs()).toBe(false);
      const base = component.measureData();
      component.measureData.set({
        ...base,
        outputs: {
          ...base.outputs,
          tangentAimingInterior: { parameter: 1, uncertainty: 1, criterion: 1, checkValidity: true }
        }
      });
      expect(component.hasComputedOutputs()).toBe(true);
    });
  });

  describe('hasEditedInputs', () => {
    it('should be false right after initialization and true after an edit', async () => {
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));
      fixture.detectChanges();

      expect(component.hasEditedInputs()).toBe(false);

      component.onFieldChange('windSpeed', 12);

      expect(component.hasEditedInputs()).toBe(true);
    });

    it('should become false again after a successful save', async () => {
      const plotService = TestBed.inject(PlotService);
      vi.spyOn(plotService, 'modifySection').mockResolvedValue(undefined);

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));
      fixture.detectChanges();

      component.onFieldChange('windSpeed', 12);
      expect(component.hasEditedInputs()).toBe(true);

      await component.onSave();

      expect(component.hasEditedInputs()).toBe(false);
    });

    it('should count a new automatic 15°C result as an edit, and a cleared one as neutral', async () => {
      const plotService = TestBed.inject(PlotService);
      vi.spyOn(plotService, 'modifySection').mockResolvedValue(undefined);

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));
      fixture.detectChanges();

      component.onFieldChange('windSpeed', 12);
      await component.onSave();
      const saved = component.measureData();
      expect(component.canSave()).toBe(false);

      const parameter15C = { parameter15CMinusUncertainty: 1, parameter15C: 2, parameter15CPlusUncertainty: 3 };
      component.measureData.set({ ...saved, outputs: { ...saved.outputs, parameter15C } });
      expect(component.hasEditedInputs()).toBe(true);

      component.measureData.set({ ...saved, outputs: { ...saved.outputs, parameter15C: null } });
      expect(component.hasEditedInputs()).toBe(false);
    });
  });

  describe('isTerrainDataValid - transit bounds', () => {
    const validBase = {
      name: 'Test',
      span: [1, 2],
      longitude: 2,
      latitude: 48,
      altitude: 100,
      azimuth: 90,
      windSpeed: 10,
      ambientTemperature: 20,
      windDirection: 'North',
      skyCover: SkyCover.N5
    };

    it('should return true when transit is null (progressive save allowed)', () => {
      component.measureData.set(createTestMeasureData({ ...validBase, transit: null }));
      expect(component.isTerrainDataValid()).toBeTruthy();
    });

    it('should return true when transit is within bounds', () => {
      component.measureData.set(createTestMeasureData({ ...validBase, transit: 2000 }));
      expect(component.isTerrainDataValid()).toBeTruthy();
    });

    it('should return true when transit is at minimum boundary', () => {
      component.measureData.set(createTestMeasureData({ ...validBase, transit: TRANSIT_BOUNDS.min }));
      expect(component.isTerrainDataValid()).toBeTruthy();
    });

    it('should return true when transit is at maximum boundary', () => {
      component.measureData.set(createTestMeasureData({ ...validBase, transit: TRANSIT_BOUNDS.max }));
      expect(component.isTerrainDataValid()).toBeTruthy();
    });

    it('should return false when transit is below minimum', () => {
      component.measureData.set(createTestMeasureData({ ...validBase, transit: TRANSIT_BOUNDS.min - 1 }));
      expect(component.isTerrainDataValid()).toBeFalsy();
    });

    it('should return false when transit is above maximum', () => {
      component.measureData.set(createTestMeasureData({ ...validBase, transit: TRANSIT_BOUNDS.max + 1 }));
      expect(component.isTerrainDataValid()).toBeFalsy();
    });
  });

  describe('onImportStationData', () => {
    it('should log import station data message', () => {
      const consoleSpy = vi.spyOn(console, 'log');

      component.onImportStationData();

      expect(consoleSpy).toHaveBeenCalledWith('Import station data');
    });
  });

  describe('Active Tab Management', () => {
    it('should allow changing active tab', () => {
      component.activeTab.set('parameterCalculation');
      expect(component.activeTab()).toBe('parameterCalculation');

      component.activeTab.set('temperatureCalculation');
      expect(component.activeTab()).toBe('temperatureCalculation');

      component.activeTab.set('parameterAt15CWithoutWind');
      expect(component.activeTab()).toBe('parameterAt15CWithoutWind');
    });
  });

  describe('Integration with ToolbarDialogService', () => {
    it('should work with service open state', async () => {
      expect(toolbarDialogService.isOpen()).toBe(false);

      toolbarDialogService.openTool('field-measuring');
      expect(toolbarDialogService.isOpen()).toBe(true);
      expect(toolbarDialogService.phase()).toBe('init');

      // Proceed to main component (event-driven transition)
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      expect(toolbarDialogService.isOpen()).toBe(true);
      expect(toolbarDialogService.phase()).toBe('main');

      await component.onSave();
      // onSave no longer closes the dialog - it shows a success message instead
      expect(toolbarDialogService.isOpen()).toBe(true);
      expect(toolbarDialogService.phase()).toBe('main');
    });

    it('should work with onVisibleChange integration', () => {
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      expect(toolbarDialogService.isOpen()).toBe(true);
      expect(toolbarDialogService.phase()).toBe('main');

      component.onVisibleChange(false);
      expect(toolbarDialogService.isOpen()).toBe(false);
    });
  });

  describe('Edge Cases', () => {
    it('should handle field changes', () => {
      component.onFieldChange('ambientTemperature', 25);

      expect(component.measureData().ambientTemperature).toBe(25);
    });

    it('should handle multiple save calls', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');

      // Open main dialog to initialize measureData from PlotService
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();

      await component.onSave();
      // Re-open for subsequent calls
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      await component.onSave();
      // Re-open for third call
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      await component.onSave();

      expect(modifySectionSpy).toHaveBeenCalledTimes(3);
    });
  });

  describe('Constructor Effect', () => {
    it('should create component with effect registered', () => {
      // The effect is registered in constructor
      expect(component).toBeTruthy();

      // Opening the dialog should trigger the effect
      toolbarDialogService.openTool('field-measuring');
      fixture.detectChanges();

      // field-measuring opens init phase first
      expect(toolbarDialogService.isOpen()).toBe(true);
      expect(toolbarDialogService.phase()).toBe('init');
    });
  });

  describe('initializeMeasureData', () => {
    it('should call initializeMeasureData when dialog opens to main view', async () => {
      const linesService = TestBed.inject(LinesService);

      const getLinesSpy = vi.spyOn(linesService, 'getLines');

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();

      // Wait for async operations (getLines, getCables)
      await new Promise((resolve) => setTimeout(resolve, 50));
      fixture.detectChanges();

      // Verify that getLines was called as part of initialization
      expect(getLinesSpy).toHaveBeenCalled();

      const measureData = component.measureData();
      // Verify that data from section was populated
      expect(measureData.voltage).toBeDefined();
      expect(measureData.link).toBeDefined();
    });

    it('should revive date and time stored as ISO strings (imported study)', async () => {
      const spanService = TestBed.inject(PlotSpanService) as unknown as { section: WritableSignal<Section | null> };
      const measureDate = new Date(2026, 6, 14, 10, 30);
      const importedMeasure = {
        ...createTestMeasureData({ uuid: 'imported-uuid', season: 'winter' }),
        date: measureDate.toISOString(),
        time: measureDate.toISOString()
      } as unknown as FieldMeasure;
      spanService.section.set({
        ...spanService.section()!,
        field_measures: [importedMeasure],
        selected_field_measure_uuid: 'imported-uuid'
      });

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));

      const measureData = component.measureData();
      expect(measureData.date).toBeInstanceOf(Date);
      expect(measureData.date?.getTime()).toBe(measureDate.getTime());
      expect(measureData.time).toBeInstanceOf(Date);
      expect(measureData.time?.getTime()).toBe(measureDate.getTime());
      expect(measureData.season).toBe('winter');
    });

    it('should default the calculation type and inputs of an interior measure saved without them', async () => {
      const spanService = TestBed.inject(PlotSpanService);
      const sectionSignal = spanService.section as ReturnType<typeof signal<Section | null>>;
      const section = sectionSignal() as Section;
      const legacy = {
        ...createTestMeasureData({ uuid: 'legacy-interior', calculationMethod: 'tangente-aiming-interior' }),
        interiorCalculationType: undefined,
        interiorParameter: undefined
      } as unknown as FieldMeasure;
      sectionSignal.set({ ...section, field_measures: [legacy], selected_field_measure_uuid: 'legacy-interior' });

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(component.measureData()).toMatchObject({ interiorCalculationType: 'tangente', interiorParameter: 20 });
    });

    it('should open a support measure saved with the parametre type on the parametre type', async () => {
      const spanService = TestBed.inject(PlotSpanService);
      const sectionSignal = spanService.section as ReturnType<typeof signal<Section | null>>;
      const section = sectionSignal() as Section;
      const legacy = createTestMeasureData({
        uuid: 'legacy-support',
        calculationMethod: 'tangente-aiming',
        calculationType: 'parametre',
        cableParameter: 1500,
        cableTangentAngle: null
      });
      sectionSignal.set({ ...section, field_measures: [legacy], selected_field_measure_uuid: 'legacy-support' });

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(component.measureData()).toMatchObject({
        calculationType: 'parametre',
        cableTangentAngle: 0,
        cableParameter: 1500
      });
    });
    it('should drop the mocked PEP result of a measure saved before the PEP calculation existed', async () => {
      const spanService = TestBed.inject(PlotSpanService);
      const sectionSignal = spanService.section as ReturnType<typeof signal<Section | null>>;
      const section = sectionSignal() as Section;
      const base = createTestMeasureData({ uuid: 'legacy-pep', calculationMethod: 'pep', pepLeftSupport: '0' });
      const legacyPep = {
        parameter: 2000,
        parameter_1_2: 1990,
        parameter_2_3: 2010,
        parameter_1_3: 2000,
        checkValidity: true,
        uncertainty: 5
      } as unknown as PepResult;
      const legacy: FieldMeasure = {
        ...base,
        outputs: {
          ...base.outputs,
          pep: legacyPep,
          parameter15C: { parameter15CMinusUncertainty: 1, parameter15C: 2, parameter15CPlusUncertainty: 3 }
        }
      };
      sectionSignal.set({ ...section, field_measures: [legacy], selected_field_measure_uuid: 'legacy-pep' });

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(component.measureData().outputs.pep).toBeNull();
      expect(component.measureData().outputs.parameter15C).toBeNull();
    });
  });

  describe('last saved tab', () => {
    it('should store the active tab in the saved measure', async () => {
      const plotService = TestBed.inject(PlotService);
      const modifySectionSpy = vi.spyOn(plotService, 'modifySection');
      component.measureData.set(createTestMeasureData({ uuid: 'tab-measure' }));
      component.activeTab.set('parameterCalculation');

      await component.onSave();

      expect(modifySectionSpy.mock.calls[0][0].field_measures?.at(-1)?.savedTab).toBe('parameterCalculation');
      expect(component.measureData().savedTab).toBe('parameterCalculation');
    });

    it.each(['parameterCalculation', 'temperatureCalculation', 'parameterAt15CWithoutWind'] as const)(
      'should reopen a measure saved on the %s tab on that tab',
      async (savedTab) => {
        const spanService = TestBed.inject(PlotSpanService);
        const sectionSignal = spanService.section as ReturnType<typeof signal<Section | null>>;
        const section = sectionSignal() as Section;
        sectionSignal.set({
          ...section,
          field_measures: [{ ...createTestMeasureData({ uuid: 'saved-measure' }), savedTab }],
          selected_field_measure_uuid: 'saved-measure'
        });

        toolbarDialogService.openTool('field-measuring');
        toolbarDialogService.proceedToMainComponent();
        toolbarDialogService.completePendingTransition();
        fixture.detectChanges();
        await new Promise((resolve) => setTimeout(resolve, 50));

        expect(component.activeTab()).toBe(savedTab);
      }
    );

    it('should open on the terrain data tab when the measure has no saved tab', async () => {
      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(component.activeTab()).toBe('terrainData');
    });
  });

  describe('measure saved before the interior output existed', () => {
    it('should load the missing outputs as null so the interior result is not considered computed', async () => {
      const spanService = TestBed.inject(PlotSpanService);
      const sectionSignal = spanService.section as ReturnType<typeof signal<Section | null>>;
      const section = sectionSignal() as Section;
      const legacyMeasure = createTestMeasureData({
        uuid: 'legacy-measure',
        calculationMethod: 'tangente-aiming-interior'
      });
      const { tangentAimingInterior: _omitted, ...legacyOutputs } = legacyMeasure.outputs;
      sectionSignal.set({
        ...section,
        field_measures: [{ ...legacyMeasure, outputs: legacyOutputs as FieldMeasure['outputs'] }],
        selected_field_measure_uuid: 'legacy-measure'
      });

      toolbarDialogService.openTool('field-measuring');
      toolbarDialogService.proceedToMainComponent();
      toolbarDialogService.completePendingTransition();
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(component.measureData().outputs.tangentAimingInterior).toBeNull();
      expect(component.hasComputedOutputs()).toBe(false);
    });
  });

  describe('onFieldChange edge cases', () => {
    it('should return early when measureData is falsy', () => {
      component.measureData.set(null as unknown as FieldMeasure);

      component.onFieldChange('name', 'New Name');

      expect(component.measureData()).toBeNull();
    });
  });

  describe('onSave - adding new measure', () => {
    let plotService: PlotService;
    let spanService: PlotSpanService;

    beforeEach(() => {
      plotService = TestBed.inject(PlotService);
      spanService = TestBed.inject(PlotSpanService);
    });

    it('should add new field measure when uuid does not exist', async () => {
      const existingMeasure = createTestMeasureData({ uuid: 'existing-uuid' });
      const newMeasure = createTestMeasureData({ uuid: 'new-uuid' });

      const mockSection = {
        uuid: 'section-789',
        field_measures: [existingMeasure],
        selected_field_measure_uuid: 'new-uuid'
      };

      (spanService.section as ReturnType<typeof signal<Section | null>>).set(mockSection as unknown as Section);
      component.measureData.set(newMeasure);

      const modifySpy = vi.spyOn(plotService, 'modifySection');

      await component.onSave();

      expect(modifySpy).toHaveBeenCalledWith({
        field_measures: [existingMeasure, component.measureData()]
      });
    });

    it('should return early when measureData is null', async () => {
      const mockSection = {
        uuid: 'section-999',
        field_measures: []
      };

      (spanService.section as ReturnType<typeof signal<Section | null>>).set(mockSection as unknown as Section);
      component.measureData.set(null as unknown as FieldMeasure);

      const modifySpy = vi.spyOn(plotService, 'modifySection');

      await component.onSave();

      expect(modifySpy).not.toHaveBeenCalled();
    });
  });

  describe('UC: field measuring rendering', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('UC-FM1: should render terrain data tab', () => {
      const tab = getByTestId('terrain-data-tab');
      expect(tab).toBeTruthy();
      expect(tab!.textContent).toContain('Terrain data');
    });

    it('UC-FM2: should render parameter calculation tab', () => {
      const tab = getByTestId('parameter-calc-tab');
      expect(tab).toBeTruthy();
    });

    it('UC-FM3: should render temperature calculation tab', () => {
      const tab = getByTestId('temperature-calc-tab');
      expect(tab).toBeTruthy();
    });

    it('UC-FM4: should render param at 15C tab', () => {
      const tab = getByTestId('param-15c-tab');
      expect(tab).toBeTruthy();
    });
  });
});
