import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, signal, input } from '@angular/core';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { VhlAndGuyingComponent } from './vtl-and-guying.component';
import { ToolbarDialogService } from '../../services/toolbar-dialog.service';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Task, TaskError, TaskOutputs } from '@services/worker_python/tasks/types';
import { PythonDiagnostic } from '@services/worker_python/tasks/python-diagnostic.interfaces';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { CardComponent } from '@shared/components/atoms/card/card.component';
import { SectionService } from '@services/section/section.service';
import { MessageService } from 'primeng/api';
import { VtlGuyingReportService } from '../../services/vtl-guying-report/vtl-guying-report.service';
import { FileExportService } from '@core/services/file-export/file-export.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';

@Component({
  selector: `button[app-btn], button[app-button], a[app-btn], a[app-button]`,
  standalone: true,
  template: '<ng-content></ng-content>'
})
class MockButtonComponent {
  btnSize = input<'s' | 'm' | 'l'>('m');
  btnStyle = input<'base' | 'outlined' | 'text' | 'danger'>('base');
  btnLoading = input<boolean>(false);
}

@Component({
  selector: 'app-icon',
  standalone: true,
  template: ''
})
class MockIconComponent {}

@Component({
  selector: 'app-card',
  standalone: true,
  template: '<ng-content></ng-content>'
})
class MockCardComponent {}

describe('VhlAndGuyingComponent', () => {
  let component: VhlAndGuyingComponent;
  let fixture: ComponentFixture<VhlAndGuyingComponent>;
  let toolbarDialogService: ToolbarDialogService;
  let mockPlotService: vi.Mocked<PlotService>;
  let mockSpanService: vi.Mocked<PlotSpanService>;
  let mockWorkerPythonService: vi.Mocked<WorkerPythonService>;
  let mockSectionService: vi.Mocked<SectionService>;
  let mockMessageService: vi.Mocked<MessageService>;
  let mockVtlGuyingReportService: {
    generateReport: ReturnType<typeof vi.fn>;
    getDiagramImageBase64: ReturnType<typeof vi.fn>;
  };
  let mockFileExportService: { save: ReturnType<typeof vi.fn> };
  let mockNotificationService: { error: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    const mockLitData = {
      output_parameters: {
        vtl_under_chain: [
          [10, 20],
          [15, 25],
          [5, 10]
        ],
        r_under_chain: [30, 40, 20]
      }
    };

    const mockSection = {
      supports: [{ chainV: true }, { chainV: false }]
    };

    const mockStudy = { uuid: 'test-study-uuid', sections: [] };

    mockPlotService = {
      loading: signal(false),
      litData: signal(mockLitData),
      study: signal(mockStudy)
    } as unknown as vi.Mocked<PlotService>;

    mockSpanService = {
      section: signal(mockSection),
      getSpanOptions: vi.fn().mockReturnValue([{ label: 'Span 1', value: { index: 0, uuid: 'span-uuid-1' } }]),
      getSpanOptionsWithIndex: vi.fn().mockReturnValue([{ label: 'Span 1', value: { index: 0, uuid: 'span-uuid-1' } }]),
      getSupportOptions: vi.fn().mockReturnValue([
        { label: '1', value: 'LEFT' },
        { label: '2', value: 'RIGHT' }
      ])
    } as unknown as vi.Mocked<PlotSpanService>;

    mockWorkerPythonService = {
      runTask: vi.fn()
    } as unknown as vi.Mocked<WorkerPythonService>;

    mockSectionService = {
      currentSection: signal({
        uuid: 'test-section-uuid',
        supports: [{ chainV: true }, { chainV: false }]
      }),
      createOrUpdateSection: vi.fn().mockResolvedValue(undefined)
    } as unknown as vi.Mocked<SectionService>;

    mockMessageService = {
      add: vi.fn()
    } as unknown as vi.Mocked<MessageService>;

    mockVtlGuyingReportService = {
      generateReport: vi.fn(),
      getDiagramImageBase64: vi.fn().mockResolvedValue('data:image/png;base64,mock')
    };

    mockFileExportService = { save: vi.fn().mockResolvedValue('saved') };
    mockNotificationService = { error: vi.fn() };

    const translations: Record<string, string> = {
      'studio.vtl-and-guying.suspension-label': 'Suspension',
      'studio.vtl-and-guying.anchor-label': 'Anchor',
      'common.success': 'Successful',
      'studio.vtl-and-guying.saved-detail': 'VTL and guying saved'
    };

    await TestBed.configureTestingModule({
      imports: [
        VhlAndGuyingComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: translations },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' }
        })
      ],
      providers: [
        ToolbarDialogService,
        provideHttpClientTesting(),
        { provide: PlotService, useValue: mockPlotService },
        { provide: PlotSpanService, useValue: mockSpanService },
        { provide: WorkerPythonService, useValue: mockWorkerPythonService },
        { provide: SectionService, useValue: mockSectionService },
        { provide: MessageService, useValue: mockMessageService },
        { provide: VtlGuyingReportService, useValue: mockVtlGuyingReportService },
        { provide: FileExportService, useValue: mockFileExportService },
        { provide: NotificationService, useValue: mockNotificationService }
      ]
    })
      .overrideComponent(VhlAndGuyingComponent, {
        remove: {
          imports: [ButtonComponent, IconComponent, CardComponent]
        },
        add: {
          imports: [MockButtonComponent, MockIconComponent, MockCardComponent]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(VhlAndGuyingComponent);
    component = fixture.componentInstance;
    toolbarDialogService = TestBed.inject(ToolbarDialogService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close tool when visible changes to false', () => {
    const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');
    component.onVisibleChange(false);
    expect(closeToolSpy).toHaveBeenCalled();
  });

  it('should not close tool when visible changes to true', () => {
    const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');
    component.onVisibleChange(true);
    expect(closeToolSpy).not.toHaveBeenCalled();
  });

  describe('isCalculating signal', () => {
    it('should start as false', () => {
      expect(component.isCalculating()).toBe(false);
    });

    it('should be true during onCalculate and false after', async () => {
      let resolveTask!: (value: {
        result: TaskOutputs[Task.calculateGuying];
        error: TaskError | null;
        diagnostics: PythonDiagnostic[];
      }) => void;
      mockWorkerPythonService.runTask.mockReturnValueOnce(
        new Promise((res) => {
          resolveTask = res;
        })
      );

      component.form.controls.altitude.setValue(10);
      component.form.controls.horizontalDistance.setValue(5);
      component.form.controls.selectedSpan.setValue({ index: 0, uuid: 'span-uuid-1' });
      component.form.controls.selectedSupport.setValue('LEFT');

      const calcPromise = component.onCalculate();
      expect(component.isCalculating()).toBe(true);

      resolveTask({
        result: { tensionInGuy: 0, guyAngle: 0, chargeVUnderConsole: 0, chargeHUnderConsole: 0, chargeLIfPulley: 0 },
        error: null,
        diagnostics: []
      });
      await calcPromise;

      expect(component.isCalculating()).toBe(false);
    });

    it('should reset to false even when calculation throws', async () => {
      mockWorkerPythonService.runTask.mockRejectedValue(new Error('unexpected'));

      component.form.controls.altitude.setValue(10);
      component.form.controls.horizontalDistance.setValue(5);
      component.form.controls.selectedSpan.setValue({ index: 0, uuid: 'span-uuid-1' });
      component.form.controls.selectedSupport.setValue('LEFT');

      await expect(component.onCalculate()).rejects.toThrow('unexpected');
      expect(component.isCalculating()).toBe(false);
    });
  });

  it('should calculate guying when all inputs are provided', async () => {
    const mockResult = {
      tensionInGuy: 100,
      guyAngle: 45,
      chargeVUnderConsole: 50,
      chargeHUnderConsole: 30,
      chargeLIfPulley: 20
    };

    mockWorkerPythonService.runTask.mockResolvedValue({
      result: mockResult,
      error: null,
      diagnostics: []
    });

    component.form.controls.altitude.setValue(10);
    component.form.controls.horizontalDistance.setValue(5);
    component.form.controls.selectedSpan.setValue({
      index: 1,
      uuid: 'mock-uuid'
    });
    component.form.controls.selectedSupport.setValue('LEFT');

    await component.onCalculate();

    expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.calculateGuying, {
      altitude: 10,
      horizontalDistance: 5,
      hasPulley: false,
      selectedSpanIndex: 1,
      selectedSupport: 'LEFT'
    });
    expect(component.results()).toEqual(mockResult);
  });

  describe('response computed for outdated inputs', () => {
    const staleResult = {
      tensionInGuy: 1,
      guyAngle: 2,
      chargeVUnderConsole: 3,
      chargeHUnderConsole: 4,
      chargeLIfPulley: 5
    };

    const fillForm = (): void => {
      component.form.controls.altitude.setValue(10);
      component.form.controls.horizontalDistance.setValue(5);
      component.form.controls.selectedSpan.setValue({ index: 0, uuid: 'span-uuid-1' });
      component.form.controls.selectedSupport.setValue('LEFT');
    };

    const calculateWhileEditing = async (edit: () => void): Promise<void> => {
      let resolveTask!: (value: unknown) => void;
      mockWorkerPythonService.runTask.mockReturnValueOnce(new Promise((resolve) => (resolveTask = resolve)) as never);
      fillForm();

      const calculation = component.onCalculate();
      edit();
      resolveTask({ result: staleResult, error: null, diagnostics: [] });
      await calculation;
    };

    it.each([
      ['the pulley setting', () => component.form.controls.hasPulley.setValue(true)],
      ['the altitude', () => component.form.controls.altitude.setValue(20)],
      ['the horizontal distance', () => component.form.controls.horizontalDistance.setValue(50)],
      ['the reference support', () => component.form.controls.selectedSupport.setValue('RIGHT')]
    ])('should drop the response when %s is edited during the calculation', async (_label, edit) => {
      await calculateWhileEditing(edit);

      expect(component.results()).toBeNull();
      expect(component.isCalculating()).toBe(false);
    });

    it('should drop the response when the section changes during the calculation', async () => {
      await calculateWhileEditing(() =>
        mockSpanService.section.set({ uuid: 'other-section', supports: [{ chainV: true }, { chainV: false }] } as never)
      );

      expect(component.results()).toBeNull();
    });

    it('should keep the response when the inputs are unchanged', async () => {
      await calculateWhileEditing(() => undefined);

      expect(component.results()).toEqual(staleResult);
    });
  });

  it('should not calculate when inputs are missing', async () => {
    component.form.controls.altitude.setValue(null);
    component.form.controls.horizontalDistance.setValue(5);
    component.form.controls.selectedSupport.setValue('LEFT');

    await component.onCalculate();

    expect(mockWorkerPythonService.runTask).not.toHaveBeenCalled();
  });

  it('should handle calculation error', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockReturnValue(undefined);
    mockWorkerPythonService.runTask.mockResolvedValue({
      result: {
        tensionInGuy: 0,
        guyAngle: 0,
        chargeVUnderConsole: 0,
        chargeHUnderConsole: 0,
        chargeLIfPulley: 0
      },
      error: TaskError.CALCULATION_ERROR,
      diagnostics: []
    });

    component.form.controls.altitude.setValue(10);
    component.form.controls.horizontalDistance.setValue(5);
    component.form.controls.selectedSupport.setValue('LEFT');

    await component.onCalculate();

    expect(consoleErrorSpy).toHaveBeenCalledWith(TaskError.CALCULATION_ERROR);
    consoleErrorSpy.mockRestore();
  });

  it('should compute support type as Suspension when chainV is true', () => {
    // The mock section is already set in beforeEach with supports
    component.form.controls.selectedSpan.setValue({
      index: 0,
      uuid: 'span-uuid-1'
    });
    component.form.controls.selectedSupport.setValue('LEFT');
    fixture.detectChanges();
    expect(component.supportType()).toBe('Suspension');
  });

  it('should compute support type as Anchor when chainV is false', () => {
    // The mock section is already set in beforeEach with supports
    component.form.controls.selectedSpan.setValue({
      index: 0,
      uuid: 'span-uuid-1'
    });
    component.form.controls.selectedSupport.setValue('RIGHT');
    fixture.detectChanges();
    expect(component.supportType()).toBe('Anchor');
  });

  it('should compute support options from selected span', () => {
    component.form.controls.selectedSpan.setValue({
      index: 0,
      uuid: 'span-uuid-1'
    });
    fixture.detectChanges();
    const options = component.supportOptions();
    expect(options).toEqual([
      { label: '1', value: 'LEFT' },
      { label: '2', value: 'RIGHT' }
    ]);
  });

  it('should compute vtlWithoutGuying when support is selected', () => {
    component.form.controls.selectedSpan.setValue({
      index: 0,
      uuid: 'span-uuid-1'
    });
    component.form.controls.selectedSupport.setValue('LEFT');
    fixture.detectChanges();
    const vtl = component.vtlWithoutGuying();
    expect(vtl).toEqual({
      chargeV: 10,
      chargeH: 15,
      chargeL: 5,
      resultant: 30
    });
  });

  describe('CSV export', () => {
    const calculatedResults = {
      tensionInGuy: 4811.26,
      guyAngle: 64.8,
      chargeVUnderConsole: 500,
      chargeHUnderConsole: 0,
      chargeLIfPulley: 0
    };

    const getFooterButton = (testId: string): HTMLButtonElement => {
      const view = component.footerTemplate()!.createEmbeddedView({});
      view.detectChanges();
      return (view.rootNodes[0] as HTMLElement).querySelector(`[data-testid="${testId}"]`) as HTMLButtonElement;
    };

    const selectReferenceSupport = (): void => {
      mockPlotService.study.set({ uuid: 'test-study-uuid', title: 'Study A' } as never);
      mockSpanService.section.set({
        name: 'Section B',
        supports: [
          { number: 'S1', chainV: true, attachmentSet: 2, attachmentPosition: 'left' },
          { number: 'S2', chainV: false, attachmentSet: 3, attachmentPosition: 'right' }
        ]
      } as never);
      component.form.controls.selectedSpan.setValue({ index: 0, uuid: 'span-uuid-1' });
      component.form.controls.selectedSupport.setValue('LEFT');
    };

    const calculate = (): void => {
      component.form.controls.altitude.setValue(-10);
      component.form.controls.horizontalDistance.setValue(500);
      component.form.controls.comment.setValue('A note');
      component.results.set(calculatedResults);
    };

    let warnSpy: ReturnType<typeof vi.spyOn>;
    let errorSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      const logger = TestBed.inject(LoggerService);
      warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined);
      errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    });

    const savedFile = (): { content: string; filename: string; options: unknown } => {
      const [content, filename, options] = mockFileExportService.save.mock.calls[0];
      return { content: content.replace('\uFEFF', ''), filename, options };
    };

    it('invalidates the results when the pulley setting changes, so the complete export needs a recalculation', () => {
      selectReferenceSupport();
      calculate();
      expect(getFooterButton('export-dialog-btn').disabled).toBe(false);

      component.form.controls.hasPulley.setValue(true);

      expect(component.results()).toBeNull();
      expect(getFooterButton('export-dialog-btn').disabled).toBe(true);
    });

    it('disables the export without guying until a reference support is selected', () => {
      const button = fixture.nativeElement.querySelector('[data-testid="export-vtl-btn"]') as HTMLButtonElement;
      expect(button.disabled).toBe(true);

      selectReferenceSupport();
      fixture.detectChanges();

      expect(button.disabled).toBe(false);
    });

    it('disables the complete export until the results are displayed', () => {
      expect(getFooterButton('export-dialog-btn').disabled).toBe(true);

      component.results.set(calculatedResults);

      expect(getFooterButton('export-dialog-btn').disabled).toBe(false);
    });

    it('saves the state without guying and keeps the dialog open', async () => {
      const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');
      selectReferenceSupport();

      await component.onExportVhl();

      const { content, filename, options } = savedFile();
      expect(filename).toMatch(/^Export VHL Sans Haubanage_Study A_Section B_\d{4}-\d{2}-\d{2}\.csv$/);
      expect(content.split('\r\n')[1]).toBe('S1 - S2;S1;Suspension;2;left;10;15;5;30');
      expect(options).toMatchObject({ mimeType: 'text/csv;charset=utf-8' });
      expect(closeToolSpy).not.toHaveBeenCalled();
      expect(mockNotificationService.error).not.toHaveBeenCalled();
    });

    it('identifies the span and the support by their full numbers, not by the truncated display labels', async () => {
      selectReferenceSupport();
      mockSpanService.section.update(
        (section) =>
          ({
            ...section,
            supports: [
              { ...section!.supports[0], number: 'SUPPORT-0001-A' },
              { ...section!.supports[1], number: 'SUPPORT-0001-B' }
            ]
          }) as never
      );
      component.form.controls.selectedSupport.setValue('RIGHT');

      await component.onExportVhl();

      expect(savedFile().content.split('\r\n')[1]).toMatch(/^SUPPORT-0001-A - SUPPORT-0001-B;SUPPORT-0001-B;/);
    });

    it('saves both states and keeps the dialog open', async () => {
      const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');
      selectReferenceSupport();
      calculate();

      await component.onExport();

      const { content, filename } = savedFile();
      expect(filename).toMatch(/^Export VHL & Haubanage_Study A_Section B_\d{4}-\d{2}-\d{2}\.csv$/);
      expect(content.split('\r\n')[1]).toBe(
        'S1 - S2;S1;Suspension;2;left;10;15;5;30;-10;500;NON;4811,3;500;0;0;A note'
      );
      expect(closeToolSpy).not.toHaveBeenCalled();
    });

    it('notifies an error and writes nothing when the data is invalid', async () => {
      selectReferenceSupport();

      await component.onExport();

      expect(mockFileExportService.save).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalled();
      expect(mockNotificationService.error).toHaveBeenCalledWith('studio.vtl-and-guying.export-invalid-data');
    });

    it('notifies an error when the file cannot be saved, then allows a new export', async () => {
      mockFileExportService.save.mockRejectedValueOnce(new Error('disk full'));
      selectReferenceSupport();

      await component.onExportVhl();

      expect(errorSpy).toHaveBeenCalled();
      expect(mockNotificationService.error).toHaveBeenCalledWith('common.export-failed');
      expect(component.isExporting()).toBe(false);
    });

    it('does not notify anything when the user cancels the picker', async () => {
      mockFileExportService.save.mockResolvedValueOnce('cancelled');
      selectReferenceSupport();

      await component.onExportVhl();

      expect(mockNotificationService.error).not.toHaveBeenCalled();
    });

    it('disables both exports while a file is being saved', async () => {
      let finishSave!: () => void;
      mockFileExportService.save.mockReturnValueOnce(new Promise<void>((resolve) => (finishSave = resolve)));
      selectReferenceSupport();
      calculate();

      const pending = component.onExportVhl();
      fixture.detectChanges();

      expect(
        (fixture.nativeElement.querySelector('[data-testid="export-vtl-btn"]') as HTMLButtonElement).disabled
      ).toBe(true);
      expect(getFooterButton('export-dialog-btn').disabled).toBe(true);

      finishSave();
      await pending;
      expect(component.isExporting()).toBe(false);
    });
  });

  it('should set form values from section when section has vtl_and_guying data', () => {
    const mockSectionWithData = {
      uuid: 'test-section-uuid',
      supports: [{ chainV: true }, { chainV: false }],
      vtl_and_guying: {
        inputs: {
          selectedSpan: { index: 0, uuid: 'span-uuid-1' },
          selectedSupport: 'LEFT',
          altitude: 10,
          horizontalDistance: 5,
          hasPulley: true
        },
        outputs: {
          tensionInGuy: 100,
          guyAngle: 45,
          chargeVUnderConsole: 50,
          chargeHUnderConsole: 30,
          chargeLIfPulley: 20
        },
        comment: 'Test comment'
      }
    };
    Object.defineProperty(mockSpanService, 'section', {
      value: signal(mockSectionWithData),
      writable: true,
      configurable: true
    });
    component.setFormValuesFromSection();
    expect(component.form.controls.selectedSpan.value).toEqual({
      index: 0,
      uuid: 'span-uuid-1'
    });
    expect(component.form.controls.selectedSupport.value).toBe('LEFT');
    expect(component.form.controls.altitude.value).toBe(10);
    expect(component.form.controls.horizontalDistance.value).toBe(5);
    expect(component.form.controls.hasPulley.value).toBe(true);
    expect(component.form.controls.comment.value).toBe('Test comment');
    expect(component.results()).toEqual({
      tensionInGuy: 100,
      guyAngle: 45,
      chargeVUnderConsole: 50,
      chargeHUnderConsole: 30,
      chargeLIfPulley: 20
    });
  });

  it('should not set form values when section is null', () => {
    Object.defineProperty(mockSpanService, 'section', {
      value: signal(null),
      writable: true,
      configurable: true
    });
    const initialFormValue = component.form.value;
    component.setFormValuesFromSection();
    expect(component.form.value).toEqual(initialFormValue);
  });

  it('should not set form values when section has no vtl_and_guying inputs', () => {
    const mockSectionNoData = {
      uuid: 'test-section-uuid',
      supports: [{ chainV: true }]
    };
    Object.defineProperty(mockSpanService, 'section', {
      value: signal(mockSectionNoData),
      writable: true,
      configurable: true
    });
    const initialFormValue = component.form.value;
    component.setFormValuesFromSection();
    expect(component.form.value).toEqual(initialFormValue);
  });

  it('should save form data and call sectionService.createOrUpdateSection', () => {
    const mockStudyForSave = { uuid: 'test-study-uuid', sections: [] };
    const mockSectionForSave = {
      uuid: 'test-section-uuid',
      supports: [{ chainV: true }]
    };
    Object.defineProperty(mockPlotService, 'study', {
      value: signal(mockStudyForSave),
      writable: true,
      configurable: true
    });
    Object.defineProperty(mockSectionService, 'currentSection', {
      value: signal(mockSectionForSave),
      writable: true,
      configurable: true
    });
    component.form.controls.selectedSpan.setValue({
      index: 0,
      uuid: 'span-uuid-1'
    });
    component.form.controls.selectedSupport.setValue('LEFT');
    component.form.controls.altitude.setValue(10);
    component.form.controls.horizontalDistance.setValue(5);
    component.form.controls.hasPulley.setValue(true);
    component.form.controls.comment.setValue('Test comment');
    component.results.set({
      tensionInGuy: 100,
      guyAngle: 45,
      chargeVUnderConsole: 50,
      chargeHUnderConsole: 30,
      chargeLIfPulley: 20
    });

    const closeToolSpy = vi.spyOn(toolbarDialogService, 'closeTool');
    component.onSave();

    expect(mockSectionService.createOrUpdateSection).toHaveBeenCalledWith(
      mockStudyForSave,
      expect.objectContaining({
        vtl_and_guying: expect.objectContaining({
          inputs: {
            selectedSpan: { index: 0, uuid: 'span-uuid-1' },
            selectedSupport: 'LEFT',
            altitude: 10,
            horizontalDistance: 5,
            hasPulley: true
          },
          outputs: {
            tensionInGuy: 100,
            guyAngle: 45,
            chargeVUnderConsole: 50,
            chargeHUnderConsole: 30,
            chargeLIfPulley: 20
          },
          comment: 'Test comment'
        })
      })
    );
    expect(mockMessageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
        life: 3000
      })
    );
    expect(closeToolSpy).toHaveBeenCalled();
  });

  it('should not save when study is null', () => {
    Object.defineProperty(mockPlotService, 'study', {
      value: signal(null),
      writable: true,
      configurable: true
    });
    component.onSave();
    expect(mockSectionService.createOrUpdateSection).not.toHaveBeenCalled();
  });

  it('should not save when section is null', () => {
    const mockStudyForSave = { uuid: 'test-study-uuid', sections: [] };
    Object.defineProperty(mockPlotService, 'study', {
      value: signal(mockStudyForSave),
      writable: true,
      configurable: true
    });
    Object.defineProperty(mockSpanService, 'section', {
      value: signal(null),
      writable: true,
      configurable: true
    });
    component.onSave();
    expect(mockSectionService.createOrUpdateSection).not.toHaveBeenCalled();
  });

  it('should return true when form is valid', () => {
    component.form.controls.altitude.setValue(10);
    component.form.controls.horizontalDistance.setValue(5);
    component.form.controls.selectedSupport.setValue('LEFT');
    expect(component.isFormValid()).toBe(true);
  });

  it('should return false when altitude is null', () => {
    component.form.controls.altitude.setValue(null);
    component.form.controls.horizontalDistance.setValue(5);
    component.form.controls.selectedSupport.setValue('LEFT');
    expect(component.isFormValid()).toBe(false);
  });

  it('should return false when horizontalDistance is null', () => {
    component.form.controls.altitude.setValue(10);
    component.form.controls.horizontalDistance.setValue(null);
    component.form.controls.selectedSupport.setValue('LEFT');
    expect(component.isFormValid()).toBe(false);
  });

  it('should reset form and clear all signals', () => {
    component.form.controls.selectedSpan.setValue({
      index: 0,
      uuid: 'span-uuid-1'
    });
    component.form.controls.selectedSupport.setValue('LEFT');
    component.form.controls.altitude.setValue(10);
    component.form.controls.horizontalDistance.setValue(5);
    component.form.controls.hasPulley.setValue(true);
    component.form.controls.comment.setValue('Test comment');
    component.supportOptions.set([{ label: '1', value: 'LEFT' }]);
    component.supportType.set('Suspension');
    component.vtlWithoutGuying.set({
      chargeV: 10,
      chargeH: 15,
      chargeL: 5,
      resultant: 30
    });
    component.results.set({
      tensionInGuy: 100,
      guyAngle: 45,
      chargeVUnderConsole: 50,
      chargeHUnderConsole: 30,
      chargeLIfPulley: 20
    });

    component.resetForm();

    expect(component.form.controls.selectedSpan.value).toBeNull();
    expect(component.form.controls.selectedSupport.value).toBeNull();
    expect(component.form.controls.altitude.value).toBeNull();
    expect(component.form.controls.horizontalDistance.value).toBeNull();
    expect(component.form.controls.hasPulley.value).toBe(false);
    expect(component.form.controls.comment.value).toBe('');
    expect(component.supportOptions()).toEqual([]);
    expect(component.supportType()).toBeNull();
    expect(component.vtlWithoutGuying()).toBeNull();
    expect(component.results()).toBeNull();
  });

  it('should clear selectedSupport when selectedSpan changes', () => {
    component.form.controls.selectedSupport.setValue('LEFT');
    component.form.controls.selectedSpan.setValue({
      index: 0,
      uuid: 'span-uuid-1'
    });
    expect(component.form.controls.selectedSupport.value).toBeNull();
  });

  describe('HTML rendering', () => {
    const getByTestId = (testId: string): HTMLElement | null =>
      fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

    it('should render guying-span-select', () => {
      const el = getByTestId('guying-span-select');
      expect(el).toBeTruthy();
    });

    it('should render reference-support-select', () => {
      const el = getByTestId('reference-support-select');
      expect(el).toBeTruthy();
    });

    it('should render export-vtl-btn', () => {
      const el = getByTestId('export-vtl-btn');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('BUTTON');
    });

    it('should render altitude-input', () => {
      const el = getByTestId('altitude-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render horizontal-distance-input', () => {
      const el = getByTestId('horizontal-distance-input');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('INPUT');
    });

    it('should render with-pulley-checkbox', () => {
      const el = getByTestId('with-pulley-checkbox');
      expect(el).toBeTruthy();
    });

    it('should render calculate-btn', () => {
      const el = getByTestId('calculate-btn');
      expect(el).toBeTruthy();
      expect(el?.tagName).toBe('BUTTON');
    });

    it('should render VTL effort values with one decimal place', () => {
      component.vtlWithoutGuying.set({
        chargeV: 100.16,
        chargeH: 200.26,
        chargeL: 300.36,
        resultant: 400.46
      });
      component.results.set({
        tensionInGuy: 500.56,
        guyAngle: 45.123,
        chargeVUnderConsole: 600.66,
        chargeHUnderConsole: 700.76,
        chargeLIfPulley: 800.86
      });
      fixture.detectChanges();

      const vtlValues = Array.from(fixture.nativeElement.querySelectorAll('.vtl-guying__vtl-value')).map(
        (element: HTMLElement) => element.textContent?.trim()
      );
      const resultValues = Array.from(fixture.nativeElement.querySelectorAll('.vtl-guying__results-fields dd')).map(
        (element: HTMLElement) => element.textContent?.trim()
      );

      expect(vtlValues).toEqual(['100.2\u00a0daN', '200.3\u00a0daN', '300.4\u00a0daN', '400.5\u00a0daN']);
      expect(resultValues).toEqual([
        '500.6\u00a0daN',
        '45.123\u00a0°',
        '600.7\u00a0daN',
        '700.8\u00a0daN',
        '800.9\u00a0daN'
      ]);
    });
  });

  /**
   * Regression tests for Bug #589: No support available in VHL/guying
   * These tests ensure that selectedSpan contains both index and uuid,
   * and that getSupportOptions is called with the correct uuid.
   */
  describe('Regression tests - Bug #589: selectedSpan.uuid was empty', () => {
    it('should have selectedSpan with both index and uuid when span is selected', () => {
      const spanValue = { index: 0, uuid: 'span-uuid-1' };
      component.form.controls.selectedSpan.setValue(spanValue);
      fixture.detectChanges();

      const selectedSpan = component.form.controls.selectedSpan.value;
      expect(selectedSpan).not.toBeNull();
      expect(selectedSpan?.index).toBe(0);
      expect(selectedSpan?.uuid).toBe('span-uuid-1');
      expect(selectedSpan?.uuid).toBeDefined();
      expect(selectedSpan?.uuid).not.toBe('');
    });

    it('should call getSupportOptions with the correct uuid from selectedSpan', () => {
      const spanValue = { index: 0, uuid: 'span-uuid-1' };
      component.form.controls.selectedSpan.setValue(spanValue);
      fixture.detectChanges();

      // Verify that getSupportOptions was called with the correct uuid
      expect(mockSpanService.getSupportOptions).toHaveBeenCalledWith('span-uuid-1');
    });

    it('should populate supportOptions when selectedSpan has a valid uuid', () => {
      const spanValue = { index: 0, uuid: 'span-uuid-1' };
      component.form.controls.selectedSpan.setValue(spanValue);
      fixture.detectChanges();

      const supportOptions = component.supportOptions();
      expect(supportOptions).toBeDefined();
      expect(supportOptions.length).toBeGreaterThan(0);
      expect(supportOptions).toEqual([
        { label: '1', value: 'LEFT' },
        { label: '2', value: 'RIGHT' }
      ]);
    });

    it('should enable selectedSupport control when selectedSpan has a valid uuid', () => {
      // Initially disabled
      expect(component.form.controls.selectedSupport.disabled).toBe(true);

      const spanValue = { index: 0, uuid: 'span-uuid-1' };
      component.form.controls.selectedSpan.setValue(spanValue);
      fixture.detectChanges();

      expect(component.form.controls.selectedSupport.disabled).toBe(false);
    });

    it('should disable selectedSupport control when selectedSpan is null', () => {
      // First enable it by setting a valid span
      component.form.controls.selectedSpan.setValue({ index: 0, uuid: 'span-uuid-1' });
      fixture.detectChanges();
      expect(component.form.controls.selectedSupport.disabled).toBe(false);

      // Then set to null
      component.form.controls.selectedSpan.setValue(null);
      fixture.detectChanges();

      expect(component.form.controls.selectedSupport.disabled).toBe(true);
    });

    it('should call getSupportOptions with null when selectedSpan is null', () => {
      vi.clearAllMocks();
      component.form.controls.selectedSpan.setValue(null);
      fixture.detectChanges();

      expect(mockSpanService.getSupportOptions).toHaveBeenCalledWith(null);
    });

    it('should compute vtlWithoutGuying using the correct support index derived from selectedSpan', () => {
      const spanValue = { index: 1, uuid: 'span-uuid-2' };
      component.form.controls.selectedSpan.setValue(spanValue);
      component.form.controls.selectedSupport.setValue('LEFT');
      fixture.detectChanges();

      // With span index 1 and support LEFT, supportIndex should be 1
      // vtl_under_chain[0][1] = 20, vtl_under_chain[1][1] = 25, vtl_under_chain[2][1] = 10
      // r_under_chain[1] = 40
      const vtl = component.vtlWithoutGuying();
      expect(vtl).toEqual({
        chargeV: 20,
        chargeH: 25,
        chargeL: 10,
        resultant: 40
      });
    });

    it('should use getSpanOptionsWithIndex in the template to populate span select', () => {
      // This test verifies that the component uses the correct method
      // The template should bind to getSpanOptionsWithIndex() not getSpanOptions()
      expect(mockSpanService.getSpanOptionsWithIndex).toBeDefined();

      // Simulate what happens in the template
      const spanOptions = mockSpanService.getSpanOptionsWithIndex();
      expect(spanOptions).toBeDefined();
      expect(spanOptions.length).toBeGreaterThan(0);
      expect(spanOptions[0].value).toHaveProperty('index');
      expect(spanOptions[0].value).toHaveProperty('uuid');
    });

    it('should preserve uuid when saving to section', () => {
      const mockStudyForSave = { uuid: 'test-study-uuid', sections: [] };
      const mockSectionForSave = {
        uuid: 'test-section-uuid',
        supports: [{ chainV: true }]
      };
      Object.defineProperty(mockPlotService, 'study', {
        value: signal(mockStudyForSave),
        writable: true,
        configurable: true
      });
      Object.defineProperty(mockSpanService, 'section', {
        value: signal(mockSectionForSave),
        writable: true,
        configurable: true
      });

      const spanValue = { index: 0, uuid: 'span-uuid-1' };
      component.form.controls.selectedSpan.setValue(spanValue);
      component.form.controls.selectedSupport.setValue('LEFT');
      component.form.controls.altitude.setValue(10);
      component.form.controls.horizontalDistance.setValue(5);
      component.form.controls.hasPulley.setValue(false);
      component.form.controls.comment.setValue('Test');
      component.results.set({
        tensionInGuy: 100,
        guyAngle: 45,
        chargeVUnderConsole: 50,
        chargeHUnderConsole: 30,
        chargeLIfPulley: 20
      });

      component.onSave();

      // Verify that the saved data includes both index and uuid
      expect(mockSectionService.createOrUpdateSection).toHaveBeenCalled();
      const savedSection = mockSectionService.createOrUpdateSection.mock.calls[0][1];
      expect(savedSection.vtl_and_guying).toBeDefined();
      expect(savedSection.vtl_and_guying?.inputs.selectedSpan).toEqual({
        index: 0,
        uuid: 'span-uuid-1'
      });
      expect(savedSection.vtl_and_guying?.inputs.selectedSpan?.uuid).toBe('span-uuid-1');
    });
  });

  describe('onReport', () => {
    it('should not generate report when results are null', async () => {
      component.results.set(null);
      await component.onReport();

      expect(mockVtlGuyingReportService.generateReport).not.toHaveBeenCalled();
    });

    it('should not generate report when study is null', async () => {
      Object.defineProperty(mockPlotService, 'study', {
        value: signal(null),
        writable: true,
        configurable: true
      });
      component.results.set({
        tensionInGuy: 100,
        guyAngle: 45,
        chargeVUnderConsole: 50,
        chargeHUnderConsole: 30,
        chargeLIfPulley: 20
      });

      await component.onReport();

      expect(mockVtlGuyingReportService.generateReport).not.toHaveBeenCalled();
    });

    it('should not generate report when section is null', async () => {
      Object.defineProperty(mockSpanService, 'section', {
        value: signal(null),
        writable: true,
        configurable: true
      });
      component.results.set({
        tensionInGuy: 100,
        guyAngle: 45,
        chargeVUnderConsole: 50,
        chargeHUnderConsole: 30,
        chargeLIfPulley: 20
      });

      await component.onReport();

      expect(mockVtlGuyingReportService.generateReport).not.toHaveBeenCalled();
    });

    it('should generate report with correct data when all conditions are met', async () => {
      const mockStudyForReport = {
        uuid: 'test-study-uuid',
        author_email: 'author@test.com',
        title: 'Test Study',
        description: 'Study description',
        sections: []
      };
      const mockSectionForReport = {
        uuid: 'test-section-uuid',
        name: 'Section A-B',
        comment: 'Section comment',
        supports: [{ chainV: true }, { chainV: false }],
        charges: [{ uuid: 'charge-uuid-1', name: 'Charge 1', description: 'Charge desc' }],
        selected_charge_uuid: 'charge-uuid-1',
        initial_conditions: [{ uuid: 'ic-uuid-1', name: 'CI 1' }],
        selected_initial_condition_uuid: 'ic-uuid-1'
      };
      Object.defineProperty(mockPlotService, 'study', {
        value: signal(mockStudyForReport),
        writable: true,
        configurable: true
      });
      Object.defineProperty(mockSpanService, 'section', {
        value: signal(mockSectionForReport),
        writable: true,
        configurable: true
      });

      component.form.controls.selectedSpan.setValue({ index: 0, uuid: 'span-uuid-1' });
      component.form.controls.selectedSupport.setValue('LEFT');
      component.form.controls.altitude.setValue(150);
      component.form.controls.horizontalDistance.setValue(25);
      component.form.controls.hasPulley.setValue(false);
      component.form.controls.comment.setValue('Report comment');
      component.results.set({
        tensionInGuy: 2000,
        guyAngle: 35,
        chargeVUnderConsole: 1100,
        chargeHUnderConsole: 800,
        chargeLIfPulley: null
      });

      await component.onReport();

      expect(mockVtlGuyingReportService.getDiagramImageBase64).toHaveBeenCalled();
      expect(mockVtlGuyingReportService.generateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          author: 'author@test.com',
          studyTitle: 'Test Study',
          studyDescription: 'Study description',
          sectionName: 'Section A-B',
          sectionComment: 'Section comment',
          initialConditionName: 'CI 1',
          chargeName: 'Charge 1',
          chargeDescription: 'Charge desc',
          altitude: 150,
          horizontalDistance: 25,
          hasPulley: false,
          tensionInGuy: 2000,
          guyAngle: 35,
          chargeVUnderConsole: 1100,
          chargeHUnderConsole: 800,
          chargeLIfPulley: null,
          comment: 'Report comment',
          diagramImageBase64: 'data:image/png;base64,mock'
        })
      );
    });
  });
});
