import { cloneDeep } from 'lodash';
import type { Mock } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LoadFormsService } from './loadForms.service';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotOptionsService } from '@services/plot/plot-options.service';
import { ChargesService } from '@services/charges/charges.service';
import { Section, Charge, SymmetryType } from '@shared/domain';
import { Study } from '@shared/domain/models/study.model';
import { ChargeData, LoadType } from '@shared/domain/models/charge.model';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task, PythonErrorCode, TaskError } from '@services/worker_python/tasks/types';
import { ObstacleStateService } from '@services/obstacle-state/obstacle-state.service';
import { CableModificationsService } from './cableModifications.service';

function createSignalMock<T>(initialValue: T) {
  let value = initialValue;
  return Object.assign(
    vi.fn(() => value),
    {
      set: vi.fn((v: T) => {
        value = v;
      })
    }
  );
}

describe('LoadFormsService', () => {
  let service: LoadFormsService;
  let mockPlotService: vi.Mocked<PlotService>;
  let mockSpanService: vi.Mocked<PlotSpanService>;
  let plotOptionsServiceMock: vi.Mocked<PlotOptionsService>;
  let mockChargesService: vi.Mocked<ChargesService>;
  let mockWorkerPythonService: { runTask: ReturnType<typeof vi.fn> };
  let mockObstacleStateService: { syncObstacles: ReturnType<typeof vi.fn>; setDistances: ReturnType<typeof vi.fn> };
  let mockCableModificationsService: Pick<CableModificationsService, 'previewCableModification' | 'clearPreview'>;

  const mockSection: Section = {
    uuid: 'section-uuid-1',
    internal_id: 'INT-001',
    name: 'Test Section',
    short_name: 'TS',
    created_at: '2025-01-01T00:00:00.000Z',
    updated_at: '2025-01-01T00:00:00.000Z',
    internal_catalog_id: 'CAT-001',
    type: 'phase',
    electric_phase_number: 1,
    cable_name: 'Test Cable',
    cable_short_name: 'TC',
    cables_amount: 3,
    optical_fibers_amount: 12,
    spans_amount: 5,
    begin_span_name: 'Span 1',
    last_span_name: 'Span 5',
    first_support_number: 1,
    last_support_number: 6,
    first_attachment_set: 'Set 1',
    last_attachment_set: 'Set 2',
    regional_team_id: 'GMR-001',
    maintenance_team_id: 'EEL-001',
    maintenance_center_id: 'CM-001',
    link_idr: 'Link 1',
    link_adr: 'Link 1',
    lit_idr: 'LIT-001',
    lit_adr: 'LIT-001',
    branch_adr: 'Branch 1',
    branch_idr: 'Branch 1',
    voltage_idr: '400kV',
    voltage_adr: undefined,
    cm_designation: undefined,
    gmr_designation: undefined,
    eel_designation: undefined,
    comment: 'Test comment',
    supports_comment: 'Supports comment',
    supports: [
      {
        uuid: 'support-uuid-1',
        number: '1',
        name: 'Support 1',
        spanLength: 100,
        spanAngle: 0,
        attachmentSet: 1,
        attachmentHeight: 10,
        heightBelowConsole: 5,
        cableType: 'type1',
        armLength: 2,
        chainName: 'chain1',
        chainLength: 1,
        chainWeight: 0.5,
        chainV: true,
        counterWeight: 10,
        supportFootAltitude: 100,
        attachmentPosition: 'top',
        chainSurface: 0.1,
        towerModel: 'Tower Model',
        spanAzimut: null,
        footLongitude: null,
        footLatitude: null
      }
    ],
    obstacles: [],
    initial_conditions: [],
    selected_initial_condition_uuid: undefined,
    charges: [],
    selected_charge_uuid: null,
    field_measures: [],
    selected_field_measure_uuid: undefined,
    vtl_and_guying: undefined,
    cable_modifications: [],
    selected_cable_modification_uuid: null,
    cable_span_manipulations: [],
    selected_cable_span_manipulation_uuid: null,
    start_azimuth: null,
    position_error_meters: null
  };

  const mockChargeData: ChargeData = {
    climate: {
      windPressure: 100,
      cableTemperature: 20,
      symmetryType: SymmetryType.SYMMETRIC,
      iceThickness: null,
      frontierSupportNumber: null,
      iceThicknessBefore: null,
      iceThicknessAfter: null
    },
    spanLoads: [
      {
        supportUuid: 'support-uuid-1',
        loadPosition: 0.5,
        loadWeight: 100,
        type: LoadType.PUNCTUAL,
        referenceSupport: 'LEFT'
      }
    ],
    cableModifParams: [],
    supportManipParams: [],
    spanManipParams: []
  };

  const mockCharge: Charge = {
    uuid: 'charge-uuid-1',
    name: 'Test Charge',
    personnelPresence: false,
    description: 'Test Description',
    data: mockChargeData
  };

  beforeEach(() => {
    mockPlotService = {
      study: createSignalMock(null),
      temporaryLoadData: null,
      loading: createSignalMock(false),
      litData: createSignalMock(null),
      baseLitData: createSignalMock(null),
      error: createSignalMock(null),
      diagnostics: createSignalMock([]),
      pythonErrorCode: createSignalMock(null),
      workerReady: createSignalMock(false),
      engineStudyId: createSignalMock(0),
      engineStudySectionUuid: createSignalMock<string | null>(null),
      isStudioActive: createSignalMock(true),
      refreshProjection: vi.fn().mockResolvedValue(undefined)
    } as unknown as vi.Mocked<PlotService>;
    mockSpanService = {
      section: createSignalMock<Section | null>(null),
      getSupportIndex: vi.fn((supportUuid: string) =>
        mockSection.supports.findIndex((support) => support.uuid === supportUuid)
      )
    } as unknown as vi.Mocked<PlotSpanService>;
    plotOptionsServiceMock = {
      refreshCamera: vi.fn(),
      plotOptions: createSignalMock({ startSupport: 0, endSupport: 1, view: '3d' }),
      frozenSpan: createSignalMock(0)
    } as unknown as vi.Mocked<PlotOptionsService>;

    mockChargesService = {
      getSelectedChargeCase: vi.fn(),
      createOrUpdateCharge: vi.fn(),
      deleteCharge: vi.fn()
    } as unknown as vi.Mocked<ChargesService>;

    mockWorkerPythonService = {
      runTask: vi.fn().mockResolvedValue({ result: null, error: null })
    };

    mockObstacleStateService = {
      syncObstacles: vi.fn().mockResolvedValue(null),
      setDistances: vi.fn()
    };

    mockCableModificationsService = {
      previewCableModification: signal(null),
      clearPreview: vi.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        LoadFormsService,
        { provide: PlotService, useValue: mockPlotService },
        { provide: PlotSpanService, useValue: mockSpanService },
        { provide: PlotOptionsService, useValue: plotOptionsServiceMock },
        { provide: ChargesService, useValue: mockChargesService },
        { provide: WorkerPythonService, useValue: mockWorkerPythonService },
        { provide: ObstacleStateService, useValue: mockObstacleStateService },
        { provide: CableModificationsService, useValue: mockCableModificationsService }
      ]
    });

    service = TestBed.inject(LoadFormsService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('setLoadPosition', () => {
    it('should store the placement abscissa as-is for a LEFT reference support', () => {
      mockPlotService.temporaryLoadData = {
        ...mockChargeData,
        spanLoads: [{ ...mockChargeData.spanLoads[0], referenceSupport: 'LEFT' }]
      };
      mockPlotService.litData.mockReturnValue({
        output_parameters: { span_length: [100] }
      } as unknown as ReturnType<typeof mockPlotService.litData>);

      service.setLoadPosition(30);

      expect(mockPlotService.temporaryLoadData.spanLoads[0].loadPosition).toBe(30);
      expect(service.activeLoadPosition()).toBe(30);
    });

    it('should convert the placement abscissa to a reference-relative position for a RIGHT reference support', () => {
      mockPlotService.temporaryLoadData = {
        ...mockChargeData,
        spanLoads: [{ ...mockChargeData.spanLoads[0], referenceSupport: 'RIGHT' }]
      };
      mockPlotService.litData.mockReturnValue({
        output_parameters: { span_length: [100] }
      } as unknown as ReturnType<typeof mockPlotService.litData>);

      service.setLoadPosition(30);

      expect(mockPlotService.temporaryLoadData.spanLoads[0].loadPosition).toBe(70);
      expect(service.activeLoadPosition()).toBe(70);
      expect(service.pendingLoadAlongSpan()).toBe(30);
    });
  });

  describe('constructor effect gating', () => {
    it('should not call setLoads when worker is not ready even if a charge is selected', () => {
      mockPlotService.workerReady.mockReturnValue(false);
      mockPlotService.engineStudyId.mockReturnValue(0);
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge]
      } as Section);

      TestBed.flushEffects();

      expect(mockWorkerPythonService.runTask).not.toHaveBeenCalled();
    });

    it('should not call setLoads when worker is ready but section studio has not finished initializing', () => {
      mockPlotService.workerReady.mockReturnValue(true);
      // A stale projection may already have set litData
      mockPlotService.litData.mockReturnValue({} as ReturnType<typeof mockPlotService.litData>);
      mockPlotService.engineStudyId.mockReturnValue(0);
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge]
      } as Section);

      TestBed.flushEffects();

      expect(mockWorkerPythonService.runTask).not.toHaveBeenCalled();
    });

    it('should not apply the charge case outside the studio (section preview)', () => {
      mockPlotService.workerReady.mockReturnValue(true);
      mockPlotService.engineStudyId.mockReturnValue(1);
      mockPlotService.isStudioActive.mockReturnValue(false);
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge]
      } as Section);

      TestBed.flushEffects();

      expect(mockWorkerPythonService.runTask).not.toHaveBeenCalled();
    });

    it('should call setLoads once worker is ready and section studio is initialized', async () => {
      mockPlotService.workerReady.mockReturnValue(true);
      mockPlotService.engineStudyId.mockReturnValue(1);
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge]
      } as Section);

      TestBed.flushEffects();

      await vi.waitFor(() =>
        expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(
          Task.setLoads,
          expect.objectContaining({ spanLoads: expect.any(Array) })
        )
      );
    });
  });

  describe('initTemporaryLoadData', () => {
    it('should set temporaryLoadData to null when no currentChargeUuid', () => {
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: null
      } as Section);

      service.initTemporaryLoadData();

      expect(mockPlotService.temporaryLoadData).toBeNull();
    });

    it('should set temporaryLoadData to null when section is null', () => {
      mockSpanService.section.mockReturnValue(null);

      service.initTemporaryLoadData();

      expect(mockPlotService.temporaryLoadData).toBeNull();
    });

    it('should set temporaryLoadData to null when charge not found', () => {
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'non-existent-uuid',
        charges: []
      } as Section);

      service.initTemporaryLoadData();

      expect(mockPlotService.temporaryLoadData).toBeNull();
    });

    it('should initialize temporaryLoadData with charge data', () => {
      const sectionWithCharge = {
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge]
      } as Section;

      mockSpanService.section.mockReturnValue(sectionWithCharge);

      service.initTemporaryLoadData();

      expect(mockPlotService.temporaryLoadData).toBeDefined();
      expect(mockPlotService.temporaryLoadData?.climate).toEqual(mockChargeData.climate);
    });

    describe('support manipulations', () => {
      const buildSupportManip = (uuid: string, chargeUuid: string, shiftingClampLength: number) => ({
        uuid,
        supportUuid: 'support-uuid-1',
        chargeUuid,
        manip1: {
          type: 'shifting' as const,
          vertDisplacement: null,
          anchoring: null,
          lateralDistance: null,
          ropeLength: null,
          shiftingClampLength
        },
        manip2: null
      });
      const initWith = (chargeManips: ReturnType<typeof buildSupportManip>[], sectionManips: typeof chargeManips) => {
        mockSpanService.section.mockReturnValue({
          ...mockSection,
          selected_charge_uuid: 'charge-uuid-1',
          charges: [{ ...mockCharge, data: { ...mockChargeData, supportManipParams: chargeManips } }],
          cable_support_manipulations: sectionManips
        } as unknown as Section);
        return service.initTemporaryLoadData();
      };
      const appliedSupportManips = () => {
        const call = mockWorkerPythonService.runTask.mock.calls.find(([task]) => task === Task.applyManipulations);
        return call?.[1].supportManipParams as { manip1: { shiftingClampLength: number } }[];
      };

      it('should complete the saved parameters with the section manipulations of the selected load case', async () => {
        const sectionOnly = { ...buildSupportManip('section-only', 'charge-uuid-1', 3), supportUuid: 'support-uuid-2' };

        await initWith([buildSupportManip('charge-copy', 'charge-uuid-1', 1)], [sectionOnly]);

        expect(mockPlotService.temporaryLoadData?.supportManipParams.map((m) => m.uuid)).toEqual([
          'charge-copy',
          'section-only'
        ]);
      });

      it('should keep the manipulation saved with the load case over the section one on the same support', async () => {
        await initWith(
          [buildSupportManip('charge-copy', 'charge-uuid-1', 1)],
          [buildSupportManip('section-copy', 'charge-uuid-1', 2)]
        );

        expect(mockPlotService.temporaryLoadData?.supportManipParams.map((m) => m.uuid)).toEqual(['charge-copy']);
        expect(appliedSupportManips()).toHaveLength(1);
        expect(appliedSupportManips()[0].manip1.shiftingClampLength).toBe(1);
      });

      it('should not apply the section manipulations of the other load cases to the engine', async () => {
        await initWith([], [buildSupportManip('other-case', 'charge-uuid-2', 7)]);

        expect(mockPlotService.temporaryLoadData?.supportManipParams).toEqual([]);
        expect(appliedSupportManips()).toEqual([]);
      });
    });

    describe('span manipulations', () => {
      const buildSpanManip = (uuid: string, chargeUuid?: string, spanUuid = 'support-uuid-1') => ({
        uuid,
        spanUuid,
        chargeUuid
      });
      const initWith = async (
        chargeManips: ReturnType<typeof buildSpanManip>[],
        sectionManips: typeof chargeManips
      ) => {
        mockSpanService.section.mockReturnValue({
          ...mockSection,
          selected_charge_uuid: 'charge-uuid-1',
          charges: [{ ...mockCharge, data: { ...mockChargeData, spanManipParams: chargeManips } }],
          cable_span_manipulations: sectionManips
        } as unknown as Section);
        await service.initTemporaryLoadData();
        return mockPlotService.temporaryLoadData?.spanManipParams.map((m) => m.uuid);
      };

      it('should complete the saved parameters with the section manipulations of the selected load case', async () => {
        const uuids = await initWith(
          [buildSpanManip('charge-copy', 'charge-uuid-1')],
          [buildSpanManip('section-only', 'charge-uuid-1', 'support-uuid-2')]
        );

        expect(uuids).toEqual(['charge-copy', 'section-only']);
      });

      it('should not take the section manipulations of the other load cases', async () => {
        expect(await initWith([], [buildSpanManip('other-case', 'charge-uuid-2')])).toEqual([]);
      });

      it('should take a section manipulation saved without a load case', async () => {
        expect(await initWith([], [buildSpanManip('legacy')])).toEqual(['legacy']);
      });

      it.each(['charge-uuid-1', undefined])(
        'should keep the manipulation saved with the load case over the section one of load case %s',
        async (sectionChargeUuid) => {
          const uuids = await initWith(
            [buildSpanManip('charge-copy', 'charge-uuid-1')],
            [buildSpanManip('section-copy', sectionChargeUuid)]
          );

          expect(uuids).toEqual(['charge-copy']);
        }
      );
    });

    it('should use empty array as fallback when charge spanLoads is null', () => {
      const chargeWithNullSpanLoads = {
        ...mockCharge,
        data: { ...mockChargeData, spanLoads: null as unknown as typeof mockChargeData.spanLoads }
      };
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [chargeWithNullSpanLoads]
      } as Section);

      service.initTemporaryLoadData();

      expect(mockPlotService.temporaryLoadData?.spanLoads).toBeDefined();
      expect(Array.isArray(mockPlotService.temporaryLoadData?.spanLoads)).toBe(true);
    });

    it('should use empty supports array when section has no supports', () => {
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge],
        supports: undefined as unknown as typeof mockSection.supports
      } as Section);

      service.initTemporaryLoadData();

      expect(mockPlotService.temporaryLoadData?.spanLoads).toBeDefined();
    });

    it('should initialize cableModifParams with an empty array when charge data omits them', () => {
      const chargeWithoutCableModifications = {
        ...mockCharge,
        data: { ...mockChargeData, cableModifParams: undefined as unknown as ChargeData['cableModifParams'] }
      };
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [chargeWithoutCableModifications]
      } as Section);

      service.initTemporaryLoadData();

      expect(mockPlotService.temporaryLoadData?.cableModifParams).toEqual([]);
    });

    it('should call setLoads with empty array when charge has no span loads', async () => {
      const chargeWithNoLoads = {
        ...mockCharge,
        data: { ...mockChargeData, spanLoads: [] }
      };
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [chargeWithNoLoads]
      } as Section);

      await service.initTemporaryLoadData();

      expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.setLoads, { spanLoads: [] });
    });

    it('should call setLoads with recheckSpanLoads result when charge has span loads', async () => {
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge]
      } as Section);

      await service.initTemporaryLoadData();

      const setLoadsCall = (mockWorkerPythonService.runTask as ReturnType<typeof vi.fn>).mock.calls.find(
        ([task]) => task === Task.setLoads
      );
      expect(setLoadsCall).toBeDefined();
      expect((setLoadsCall![1] as { spanLoads: unknown[] }).spanLoads.length).toBeGreaterThan(0);
    });

    it('should re-apply the saved climate of the same charge once the engine study is rebuilt', async () => {
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        charges: [mockCharge]
      } as Section);
      const changeStateCalls = () =>
        (mockWorkerPythonService.runTask as ReturnType<typeof vi.fn>).mock.calls.filter(
          ([task]) => task === Task.changeState
        );

      mockPlotService.engineStudyId.mockReturnValue(1);
      await service.initTemporaryLoadData();
      await service.initTemporaryLoadData();
      expect(changeStateCalls()).toHaveLength(1);

      // Studio reopened or page reloaded: initSectionStudio built a new study with the base climate
      mockPlotService.engineStudyId.mockReturnValue(2);
      await service.initTemporaryLoadData();
      expect(changeStateCalls()).toHaveLength(2);
      expect(changeStateCalls()[1][1]).toEqual({ climate: mockChargeData.climate });
    });

    describe('isApplyingLoadCase', () => {
      const engineIdle = { result: null, error: null };
      const sectionWithCharge = (chargeUuid: string) =>
        ({
          ...mockSection,
          selected_charge_uuid: chargeUuid,
          charges: [mockCharge, { ...mockCharge, uuid: 'charge-uuid-2' }]
        }) as Section;

      // Keeps every changeState task pending until the test settles it, as a busy engine would
      const holdChangeState = () => {
        const pending: ((outcome: unknown) => void)[] = [];
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.changeState ? new Promise((resolve) => pending.push(resolve)) : Promise.resolve(engineIdle)
        );
        return pending;
      };

      it('should stay true while the engine tasks before the projection are pending', async () => {
        mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
        const pending = holdChangeState();
        expect(service.isApplyingLoadCase()).toBe(false);

        const switching = service.initTemporaryLoadData();
        await vi.waitFor(() => expect(pending).toHaveLength(1));

        // The projection, which sets the plot loading, has not started yet
        expect(mockPlotService.refreshProjection).not.toHaveBeenCalled();
        expect(service.isApplyingLoadCase()).toBe(true);

        pending[0](engineIdle);
        await switching;

        expect(mockPlotService.refreshProjection).toHaveBeenCalled();
        expect(service.isApplyingLoadCase()).toBe(false);
      });

      it('should be false again once applying the load case failed', async () => {
        mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.changeState
            ? Promise.reject(new Error('Task changeState timed out after 30000ms'))
            : Promise.resolve(engineIdle)
        );

        await service.initTemporaryLoadData();

        expect(service.isApplyingLoadCase()).toBe(false);
      });

      it('should stop the plot loading once applying the load case failed, for the error to show', async () => {
        mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
        // A new studio engine study is not projected before its load case is applied
        mockPlotService.loading.set(true);
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.changeState
            ? Promise.reject(new Error('Task changeState timed out after 30000ms'))
            : Promise.resolve(engineIdle)
        );

        await service.initTemporaryLoadData();

        expect(mockPlotService.error()).toBe(TaskError.CALCULATION_ERROR);
        expect(mockPlotService.loading()).toBe(false);
      });

      it('should clear the previous load case distances before the engine tasks, even when they fail', async () => {
        mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.changeState
            ? Promise.reject(new Error('Task changeState timed out after 30000ms'))
            : Promise.resolve(engineIdle)
        );

        await service.initTemporaryLoadData();

        expect(mockObstacleStateService.setDistances).toHaveBeenCalledWith([]);
        expect(mockPlotService.refreshProjection).not.toHaveBeenCalled();
      });

      it('should keep the distances when re-entering for the same load case', async () => {
        mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
        mockWorkerPythonService.runTask.mockResolvedValue(engineIdle);
        await service.initTemporaryLoadData();
        mockObstacleStateService.setDistances.mockClear();

        await service.initTemporaryLoadData();

        expect(mockObstacleStateService.setDistances).not.toHaveBeenCalled();
      });

      it('should stay true until the last of two overlapping switches is projected', async () => {
        mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
        const pending = holdChangeState();
        const first = service.initTemporaryLoadData();
        await vi.waitFor(() => expect(pending).toHaveLength(1));

        // Quick switch to another load case while the first one is still being applied
        mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-2'));
        const second = service.initTemporaryLoadData();
        await vi.waitFor(() => expect(pending).toHaveLength(2));

        pending[0](engineIdle);
        await first;
        expect(service.isApplyingLoadCase()).toBe(true);

        pending[1](engineIdle);
        await second;
        expect(service.isApplyingLoadCase()).toBe(false);
      });
    });
  });

  describe('engine synchronization', () => {
    const sectionWithCharge = (chargeUuid: string | null) =>
      ({ ...mockSection, selected_charge_uuid: chargeUuid, charges: [mockCharge] }) as Section;

    // The mocks are not reactive: set them before the first read of the service computeds
    const setEngineStudy = (studyId: number, sectionUuid: string | null = mockSection.uuid) => {
      mockPlotService.engineStudyId.mockReturnValue(studyId);
      mockPlotService.engineStudySectionUuid.mockReturnValue(sectionUuid);
    };

    it('should not be synchronized while the engine study is not built', () => {
      mockSpanService.section.mockReturnValue(sectionWithCharge(null));
      setEngineStudy(0, null);

      expect(service.isEngineSynchronized()).toBe(false);
    });

    it('should not be synchronized while the engine study belongs to another section', () => {
      mockSpanService.section.mockReturnValue(sectionWithCharge(null));
      setEngineStudy(1, 'previous-section-uuid');

      expect(service.isEngineSynchronized()).toBe(false);
    });

    it('should be synchronized without selected load case once the engine study is built', () => {
      mockSpanService.section.mockReturnValue(sectionWithCharge(null));
      setEngineStudy(1);

      expect(service.isEngineSynchronized()).toBe(true);
    });

    it('should wait for the selected load case to be pushed to the engine study', async () => {
      mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
      setEngineStudy(1);
      let resolveChangeState!: (outcome: unknown) => void;
      mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
        task === Task.changeState
          ? new Promise((resolve) => (resolveChangeState = resolve))
          : Promise.resolve({ result: null, error: null })
      );
      expect(service.isEngineSynchronized()).toBe(false);

      const applying = service.initTemporaryLoadData();
      await vi.waitFor(() => expect(resolveChangeState).toBeDefined());
      expect(service.isEngineSynchronized()).toBe(false);

      resolveChangeState({ result: null, error: null });
      await applying;

      expect(service.isEngineSynchronized()).toBe(true);
    });

    it('should not be synchronized once applying the load case failed', async () => {
      mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
      setEngineStudy(1);
      mockWorkerPythonService.runTask.mockRejectedValue(new Error('Task setLoads timed out'));

      await service.initTemporaryLoadData();

      expect(service.isEngineSynchronized()).toBe(false);
    });

    it('should change the engine revision when a load case is applied, calculated or deleted', async () => {
      mockSpanService.section.mockReturnValue(sectionWithCharge('charge-uuid-1'));
      setEngineStudy(1);
      const revisions = [service.engineRevision()];

      await service.initTemporaryLoadData();
      revisions.push(service.engineRevision());
      await service.calculateLoad();
      revisions.push(service.engineRevision());
      await service.deleteLoad();
      revisions.push(service.engineRevision());

      expect(new Set(revisions).size).toBe(revisions.length);
    });

    const success = { result: { success: true }, error: null, diagnostics: [] };
    const failure = { result: null, error: TaskError.CALCULATION_ERROR, diagnostics: [] };
    const sectionOn = (chargeUuid: string) =>
      ({
        ...mockSection,
        selected_charge_uuid: chargeUuid,
        charges: [mockCharge, { ...mockCharge, uuid: 'charge-uuid-2' }]
      }) as Section;

    describe('after a calculation', () => {
      beforeEach(() => {
        mockSpanService.section.mockReturnValue(sectionOn('charge-uuid-1'));
        setEngineStudy(1);
        mockWorkerPythonService.runTask.mockResolvedValue(success);
      });

      it.each([
        ['the manipulations are rejected', Task.applyManipulations, () => Promise.resolve(failure)],
        ['the loads are rejected', Task.setLoads, () => Promise.resolve(failure)],
        ['the climate is rejected', Task.changeState, () => Promise.resolve(failure)],
        [
          'the state change is unsuccessful',
          Task.changeState,
          () => Promise.resolve({ ...success, result: { success: false } })
        ],
        ['a task times out', Task.changeState, () => Promise.reject(new Error('Task changeState timed out'))]
      ])('should not be synchronized anymore when %s', async (_, failingTask, outcome) => {
        await service.initTemporaryLoadData();
        expect(service.isEngineSynchronized()).toBe(true);
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === failingTask ? outcome() : Promise.resolve(success)
        );

        // A timed out task rejects the calculation itself
        await service.calculateLoad().catch(() => undefined);

        expect(service.isEngineSynchronized()).toBe(false);
      });

      it('should be synchronized again once it succeeds after a failed load case initialization', async () => {
        mockWorkerPythonService.runTask.mockResolvedValueOnce(failure);
        await service.initTemporaryLoadData();
        expect(service.isEngineSynchronized()).toBe(false);

        await service.calculateLoad();

        expect(service.isEngineSynchronized()).toBe(true);
      });

      it.each([
        ['succeeds', success],
        ['fails', failure]
      ])('should leave a load case selected meanwhile synchronized when it %s', async (_, outcome) => {
        await service.initTemporaryLoadData();
        let endCalculation: ((value: unknown) => void) | undefined;
        // Holds the first state change only, which is the one of the calculation
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.changeState && !endCalculation
            ? new Promise((resolve) => (endCalculation = resolve))
            : Promise.resolve(success)
        );
        const calculation = service.calculateLoad();
        await vi.waitFor(() => expect(endCalculation).toBeDefined());

        mockSpanService.section.mockReturnValue(sectionOn('charge-uuid-2'));
        await service.initTemporaryLoadData();
        endCalculation?.(outcome);
        await calculation;

        expect(service.isEngineSynchronized()).toBe(true);
      });
    });

    describe('replaced by a newer request', () => {
      // The manipulations of each request stay pending until the test answers them, in the order they were sent
      const holdManipulations = () => {
        const pending: ((outcome: unknown) => void)[] = [];
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.applyManipulations ? new Promise((resolve) => pending.push(resolve)) : Promise.resolve(success)
        );
        return pending;
      };
      const select = (chargeUuid: string) => mockSpanService.section.mockReturnValue(sectionOn(chargeUuid));

      beforeEach(() => {
        select('charge-uuid-1');
        setEngineStudy(1);
      });

      it.each([
        ['an engine error', () => Promise.resolve(failure)],
        ['a time-out', () => Promise.reject(new Error('Task applyManipulations timed out'))]
      ])('should ignore %s of a load case once another one is being applied', async (_, outcome) => {
        const pending = holdManipulations();
        const first = service.initTemporaryLoadData();
        select('charge-uuid-2');
        const second = service.initTemporaryLoadData();
        mockPlotService.loading.set(true);

        pending[0](outcome());
        await first;

        expect(mockPlotService.error()).toBeNull();
        expect(mockPlotService.loading()).toBe(true);

        pending[1](success);
        await second;

        expect(service.isEngineSynchronized()).toBe(true);
      });

      it.each(['initTemporaryLoadData', 'calculateLoad'] as const)(
        'should ignore a failed %s once its load case was left and selected again',
        async (firstRequest) => {
          mockPlotService.temporaryLoadData = mockChargeData;
          const pending = holdManipulations();
          const requests = [service[firstRequest]()];
          for (const chargeUuid of ['charge-uuid-2', 'charge-uuid-1']) {
            select(chargeUuid);
            requests.push(service.initTemporaryLoadData());
          }

          [failure, success, success].forEach((outcome, index) => pending[index](outcome));
          await Promise.all(requests);

          expect(mockPlotService.error()).toBeNull();
          expect(service.isEngineSynchronized()).toBe(true);
        }
      );

      it.each([
        ['succeeds', success],
        ['fails', failure]
      ])('should drop a calculation that %s while its load case is being deleted', async (_, outcome) => {
        await service.initTemporaryLoadData();
        mockWorkerPythonService.runTask.mockClear();
        const pending = holdManipulations();
        const calculation = service.calculateLoad();
        const deletion = service.deleteLoad();

        pending[0](outcome);
        await Promise.all([calculation, deletion]);

        // Sending the rest of the calculation would put the deleted loads back in the engine
        expect(mockWorkerPythonService.runTask).not.toHaveBeenCalledWith(Task.setLoads, expect.anything());
        expect(mockPlotService.error()).toBeNull();
        expect(mockPlotService.loading()).toBe(false);
        expect(service.isEngineSynchronized()).toBe(false);
      });

      it('should keep the load case selected while another one was being deleted', async () => {
        const deletion = service.deleteLoad();
        select('charge-uuid-2');
        const switching = service.initTemporaryLoadData();

        await Promise.all([deletion, switching]);

        expect(mockPlotService.temporaryLoadData).not.toBeNull();
        expect(service.isEngineSynchronized()).toBe(true);
      });
    });
  });

  describe('saveTemporaryLoadDataInSection', () => {
    it('should return early when temporaryLoadData is null', async () => {
      mockPlotService.temporaryLoadData = null;

      await service.saveTemporaryLoadDataInSection();

      expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
    });

    it('should return early when studyUuid is missing', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockPlotService.study.mockReturnValue(null);
      mockSpanService.section.mockReturnValue(mockSection);

      await service.saveTemporaryLoadDataInSection();

      expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
    });

    it('should return early when sectionUuid is missing', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockPlotService.study.mockReturnValue({ uuid: 'study-uuid' } as Partial<Study> as Study);
      mockSpanService.section.mockReturnValue(null);

      await service.saveTemporaryLoadDataInSection();

      expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
    });

    it('should return early when selected_charge_uuid is null', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockPlotService.study.mockReturnValue({ uuid: 'study-uuid' } as Partial<Study> as Study);
      mockSpanService.section.mockReturnValue(mockSection);
      mockChargesService.getSelectedChargeCase.mockResolvedValue(null);

      await service.saveTemporaryLoadDataInSection();

      expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
    });

    it('should save temporaryLoadData to charge', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockPlotService.study.mockReturnValue({ uuid: 'study-uuid' } as Partial<Study> as Study);
      mockSpanService.section.mockReturnValue(mockSection);
      mockChargesService.getSelectedChargeCase.mockResolvedValue(mockCharge);
      mockChargesService.createOrUpdateCharge.mockResolvedValue(undefined);
      mockWorkerPythonService.runTask.mockResolvedValue({ result: { success: true }, error: null, diagnostics: [] });

      await service.saveTemporaryLoadDataInSection();

      expect(mockChargesService.createOrUpdateCharge).toHaveBeenCalledWith(
        'study-uuid',
        mockSection.uuid,
        expect.objectContaining({ uuid: mockCharge.uuid, data: mockChargeData })
      );
    });

    describe('persisting only after a successful calculation', () => {
      const success = { result: { success: true }, error: null, diagnostics: [] };
      const failure = { result: null, error: TaskError.CALCULATION_ERROR, diagnostics: [] };
      let persistSectionChanges: Mock<() => Promise<void>>;

      beforeEach(() => {
        mockPlotService.temporaryLoadData = cloneDeep(mockChargeData);
        mockPlotService.study.mockReturnValue({ uuid: 'study-uuid' } as Partial<Study> as Study);
        mockSpanService.section.mockReturnValue({
          ...mockSection,
          selected_charge_uuid: mockCharge.uuid,
          charges: [mockCharge]
        });
        mockChargesService.getSelectedChargeCase.mockResolvedValue(mockCharge);
        mockChargesService.createOrUpdateCharge.mockResolvedValue(undefined);
        mockWorkerPythonService.runTask.mockResolvedValue(success);
        persistSectionChanges = vi.fn().mockResolvedValue(undefined);
      });

      it('AC2: should calculate, then write the section changes, then the load case', async () => {
        const saved = await service.saveTemporaryLoadDataInSection({ persistSectionChanges });

        expect(saved).toBe(true);
        const lastCalculationStep = Math.max(
          ...mockWorkerPythonService.runTask.mock.invocationCallOrder,
          ...mockPlotService.refreshProjection.mock.invocationCallOrder
        );
        const [sectionWrite] = persistSectionChanges.mock.invocationCallOrder;
        const [chargeWrite] = mockChargesService.createOrUpdateCharge.mock.invocationCallOrder;
        expect(lastCalculationStep).toBeLessThan(sectionWrite);
        expect(sectionWrite).toBeLessThan(chargeWrite);
      });

      it('AC2: should save the load case data captured before the calculation', async () => {
        const dataBeforeCalculation = mockPlotService.temporaryLoadData;

        await service.saveTemporaryLoadDataInSection();

        expect(mockChargesService.createOrUpdateCharge.mock.calls[0][2].data).toBe(dataBeforeCalculation);
      });

      // The unsaved edit (999) fails; the saved load case (100) must come back
      const editedData = () => {
        const data = cloneDeep(mockChargeData);
        data.spanLoads[0].loadWeight = 999;
        return data;
      };
      const failOnceOn = (failingTask: Task, outcome: () => Promise<unknown>) => {
        let failed = false;
        mockWorkerPythonService.runTask.mockImplementation((task: Task) => {
          if (task !== failingTask || failed) return Promise.resolve(success);
          failed = true;
          return outcome();
        });
      };
      const expectSavedLoadCaseRestored = () => {
        expect(mockPlotService.temporaryLoadData?.spanLoads[0].loadWeight).toBe(100);
        expect(mockPlotService.refreshProjection).toHaveBeenCalled();
        expect(service.restoredLoadCase()).toBe(1);
      };

      it.each([
        ['the manipulations are rejected', Task.applyManipulations],
        ['the loads are rejected', Task.setLoads],
        ['the climate is rejected', Task.changeState]
      ])(
        'AC1: should write nothing, keep the error and restore the saved load case when %s',
        async (_, failingTask) => {
          mockPlotService.temporaryLoadData = editedData();
          failOnceOn(failingTask, () => Promise.resolve(failure));

          const saved = await service.saveTemporaryLoadDataInSection({ persistSectionChanges });

          expect(saved).toBe(false);
          expect(service.calculationError()).toBe(TaskError.CALCULATION_ERROR);
          expect(persistSectionChanges).not.toHaveBeenCalled();
          expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
          expectSavedLoadCaseRestored();
        }
      );

      it('AC1: should write nothing and restore the saved load case when the state change is unsuccessful', async () => {
        mockPlotService.temporaryLoadData = editedData();
        failOnceOn(Task.changeState, () => Promise.resolve({ ...success, result: { success: false } }));

        const saved = await service.saveTemporaryLoadDataInSection({ persistSectionChanges });

        expect(saved).toBe(false);
        expect(persistSectionChanges).not.toHaveBeenCalled();
        expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
        expectSavedLoadCaseRestored();
      });

      it('AC1: should reject, write nothing and restore the saved load case when a task times out', async () => {
        mockPlotService.temporaryLoadData = editedData();
        failOnceOn(Task.changeState, () => Promise.reject(new Error('Task changeState timed out')));

        await expect(service.saveTemporaryLoadDataInSection({ persistSectionChanges })).rejects.toThrow('timed out');

        expect(persistSectionChanges).not.toHaveBeenCalled();
        expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
        expectSavedLoadCaseRestored();
      });

      it('AC1: should neither write nor restore anything when a newer calculation replaced it', async () => {
        const pending: ((outcome: unknown) => void)[] = [];
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.applyManipulations && pending.length === 0
            ? new Promise((resolve) => pending.push(resolve))
            : Promise.resolve(success)
        );
        const first = service.saveTemporaryLoadDataInSection({ persistSectionChanges });
        await vi.waitFor(() => expect(pending).toHaveLength(1));

        await service.calculateLoad();
        pending[0](success);

        expect(await first).toBe(false);
        expect(persistSectionChanges).not.toHaveBeenCalled();
        expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
        expect(service.restoredLoadCase()).toBe(0);
      });

      it('AC2: should clear the error of a previous failure once a calculation succeeds', async () => {
        failOnceOn(Task.changeState, () => Promise.resolve(failure));
        await service.saveTemporaryLoadDataInSection();

        expect(await service.saveTemporaryLoadDataInSection()).toBe(true);
        expect(service.calculationError()).toBeNull();
      });

      it('AC3: should calculate the mutated data and save it on success', async () => {
        const mutate = vi.fn((data: ChargeData) => {
          data.spanLoads = [];
        });

        const saved = await service.saveTemporaryLoadDataInSection({ mutate });

        expect(saved).toBe(true);
        expect(mutate.mock.invocationCallOrder[0]).toBeLessThan(
          mockWorkerPythonService.runTask.mock.invocationCallOrder[0]
        );
        expect(mockChargesService.createOrUpdateCharge.mock.calls[0][2].data.spanLoads).toEqual([]);
      });

      it.each([
        ['an engine error', () => failOnceOn(Task.changeState, () => Promise.resolve(failure))],
        [
          'a time-out',
          () => failOnceOn(Task.changeState, () => Promise.reject(new Error('Task changeState timed out')))
        ],
        ['a rejected section write', () => persistSectionChanges.mockRejectedValue(new Error('write failed'))]
      ])('AC3: should undo the mutation by restoring the saved load case after %s', async (_, arrange) => {
        arrange();

        await service
          .saveTemporaryLoadDataInSection({
            mutate: (data) => {
              data.spanLoads = [];
            },
            persistSectionChanges
          })
          .catch(() => undefined);

        expect(mockChargesService.createOrUpdateCharge).not.toHaveBeenCalled();
        expectSavedLoadCaseRestored();
      });

      it('should not calculate when no load case is selected', async () => {
        mockChargesService.getSelectedChargeCase.mockResolvedValue(null);

        expect(await service.saveTemporaryLoadDataInSection({ persistSectionChanges })).toBe(false);
        expect(mockWorkerPythonService.runTask).not.toHaveBeenCalled();
        expect(persistSectionChanges).not.toHaveBeenCalled();
      });
    });
  });

  describe('calculateLoad', () => {
    describe('outcome', () => {
      const success = { result: { success: true }, error: null, diagnostics: [] };

      beforeEach(() => {
        mockPlotService.temporaryLoadData = cloneDeep(mockChargeData);
        mockSpanService.section.mockReturnValue(mockSection);
        mockWorkerPythonService.runTask.mockResolvedValue(success);
      });

      it('should resolve true once the load case is applied', async () => {
        expect(await service.calculateLoad()).toBe(true);
      });

      it.each([
        ['an engine error', { result: null, error: TaskError.CALCULATION_ERROR, diagnostics: [] }],
        ['an unsuccessful state change', { ...success, result: { success: false } }]
      ])('should resolve false on %s', async (_, outcome) => {
        mockWorkerPythonService.runTask.mockResolvedValue(outcome);

        expect(await service.calculateLoad()).toBe(false);
      });

      it('should resolve false without load case data', async () => {
        mockPlotService.temporaryLoadData = null;

        expect(await service.calculateLoad()).toBe(false);
      });

      it('should resolve false once a newer calculation replaced it', async () => {
        let release: ((outcome: unknown) => void) | undefined;
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          task === Task.applyManipulations && !release
            ? new Promise((resolve) => (release = resolve))
            : Promise.resolve(success)
        );
        const first = service.calculateLoad();

        await service.calculateLoad();
        release?.(success);

        expect(await first).toBe(false);
      });
    });
    it('should return early when temporaryLoadData is null', async () => {
      mockPlotService.temporaryLoadData = null;

      await service.calculateLoad();

      expect(mockWorkerPythonService.runTask).not.toHaveBeenCalled();
      expect(plotOptionsServiceMock.refreshCamera).not.toHaveBeenCalled();
    });

    it('should call refreshCamera and runTask(changeState) when temporaryLoadData is set', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);

      await service.calculateLoad();

      expect(plotOptionsServiceMock.refreshCamera).toHaveBeenCalled();
      expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.changeState, expect.any(Object));
    });

    it('should update temporaryLoadData spanLoads with rechecked values before delegating', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);

      await service.calculateLoad();

      // After recheckSpanLoads, the spanLoads should include an entry for each support
      expect(mockPlotService.temporaryLoadData?.spanLoads).toBeDefined();
      expect(mockPlotService.temporaryLoadData?.spanLoads.some((l) => l.supportUuid === 'support-uuid-1')).toBe(true);
    });

    it('should clear the pending free-positioning load only once the calculation succeeds', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);
      service.pendingLoadAlongSpan.set(30);

      await service.calculateLoad();
      expect(service.pendingLoadAlongSpan()).toBe(30);

      mockWorkerPythonService.runTask.mockResolvedValue({ result: { success: true }, error: null });
      await service.calculateLoad();
      expect(service.pendingLoadAlongSpan()).toBeNull();
    });

    it('should set loading to true then false', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);

      await service.calculateLoad();

      expect(mockPlotService.loading.set).toHaveBeenCalledWith(true);
      expect(mockPlotService.loading.set).toHaveBeenCalledWith(false);
    });

    it('should use empty array for supports when section has no supports', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        supports: undefined as unknown as typeof mockSection.supports
      });

      await service.calculateLoad();

      expect(mockObstacleStateService.syncObstacles).not.toHaveBeenCalled();
      expect(Array.isArray(mockPlotService.temporaryLoadData?.spanLoads)).toBe(true);
    });

    it('should use empty array for supports when section is null', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(null);

      await service.calculateLoad();

      expect(mockObstacleStateService.syncObstacles).not.toHaveBeenCalled();
    });

    it('should reapply saved cable modifications after a successful changeState', async () => {
      mockPlotService.temporaryLoadData = {
        ...mockChargeData,
        cableModifParams: [
          {
            uuid: 'mod-1',
            spanUuid: 'support-uuid-1',
            supportRef: 'LEFT',
            modificationType: 'lengthening',
            modifiedLengthCable: 0.5,
            distanceSupportRef: 100
          }
        ]
      };
      mockSpanService.section.mockReturnValue({
        ...mockSection
      } as Section);
      mockWorkerPythonService.runTask.mockResolvedValueOnce({ result: { success: true }, error: null });

      await service.calculateLoad();

      expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.applyManipulations, expect.any(Object));
      expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.changeState, expect.any(Object));
    });

    it('should set plotService.error and diagnostics when runTask returns an error', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);
      const diagnostics = [
        { code: PythonErrorCode.SolverError, severity: 'error' as const, origin: 'exception' as const, rawText: 'mock' }
      ];
      mockWorkerPythonService.runTask.mockResolvedValue({
        result: null,
        error: 'CALCULATION_FAILED',
        diagnostics
      });

      await service.calculateLoad();

      expect(mockPlotService.error.set).toHaveBeenCalledWith('CALCULATION_FAILED');
      expect(mockPlotService.diagnostics.set).toHaveBeenCalledWith(diagnostics);
    });

    it('should not call refreshProjection when runTask returns an error', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);
      mockWorkerPythonService.runTask.mockResolvedValue({
        result: null,
        error: 'CALCULATION_FAILED',
        diagnostics: []
      });

      await service.calculateLoad();

      expect(mockPlotService.refreshProjection).not.toHaveBeenCalled();
    });

    it('should still set loading to false when runTask returns an error', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);
      mockWorkerPythonService.runTask.mockResolvedValue({
        result: null,
        error: 'CALCULATION_FAILED',
        diagnostics: []
      });

      await service.calculateLoad();

      expect(mockPlotService.loading.set).toHaveBeenCalledWith(true);
      expect(mockPlotService.loading.set).toHaveBeenCalledWith(false);
    });

    it('should show the error and stop before changing the state when the loads are rejected', async () => {
      mockPlotService.temporaryLoadData = mockChargeData;
      mockSpanService.section.mockReturnValue(mockSection);
      mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
        Promise.resolve({
          result: null,
          error: task === Task.setLoads ? TaskError.CALCULATION_ERROR : null,
          diagnostics: []
        })
      );

      await service.calculateLoad();

      expect(mockPlotService.error()).toBe(TaskError.CALCULATION_ERROR);
      expect(mockWorkerPythonService.runTask).not.toHaveBeenCalledWith(Task.changeState, expect.anything());
    });
  });

  describe('manipulations', () => {
    const supports = ['support-uuid-1', 'support-uuid-2', 'support-uuid-3'].map((uuid) => ({
      ...mockSection.supports[0],
      uuid
    }));
    const section = {
      ...mockSection,
      supports,
      selected_charge_uuid: 'charge-uuid-1',
      charges: [mockCharge]
    } as Section;

    beforeEach(() => {
      mockSpanService.section.mockReturnValue(section);
      mockSpanService.getSupportIndex.mockImplementation((uuid: string) => supports.findIndex((s) => s.uuid === uuid));
    });

    describe('rejected by the engine', () => {
      const diagnostics = [
        {
          code: PythonErrorCode.InvalidManipulationRange,
          severity: 'error' as const,
          origin: 'exception' as const,
          rawText: 'mock'
        }
      ];
      const calledTasks = () => mockWorkerPythonService.runTask.mock.calls.map(([task]) => task);

      beforeEach(() => {
        mockWorkerPythonService.runTask.mockImplementation((task: Task) =>
          Promise.resolve(
            task === Task.applyManipulations
              ? { result: null, error: TaskError.CALCULATION_ERROR, diagnostics }
              : { result: { success: true }, error: null, diagnostics: [] }
          )
        );
      });

      it('should show the error and stop the calculation before changing the state or redrawing', async () => {
        mockPlotService.temporaryLoadData = mockChargeData;

        await service.calculateLoad();

        expect(mockPlotService.error()).toBe(TaskError.CALCULATION_ERROR);
        expect(mockPlotService.diagnostics()).toEqual(diagnostics);
        expect(calledTasks()).toEqual([Task.applyManipulations]);
        expect(mockPlotService.refreshProjection).not.toHaveBeenCalled();
        expect(mockPlotService.loading()).toBe(false);
      });

      it('should show the error and stop applying the load case', async () => {
        // A new studio engine study is not projected before its load case is applied
        mockPlotService.loading.set(true);

        await service.initTemporaryLoadData();

        expect(mockPlotService.error()).toBe(TaskError.CALCULATION_ERROR);
        expect(mockPlotService.diagnostics()).toEqual(diagnostics);
        expect(calledTasks()).toEqual([Task.applyManipulations]);
        expect(mockPlotService.refreshProjection).not.toHaveBeenCalled();
        expect(mockPlotService.loading()).toBe(false);
        expect(service.isApplyingLoadCase()).toBe(false);
      });

      it('should apply the load case again after such a failure', async () => {
        await service.initTemporaryLoadData();
        await service.initTemporaryLoadData();

        expect(calledTasks()).toEqual([Task.applyManipulations, Task.applyManipulations]);
      });
    });

    describe('left on a deleted support or span', () => {
      const calculateWith = async (data: Partial<Record<keyof ChargeData, unknown>>) => {
        mockPlotService.temporaryLoadData = { ...mockChargeData, ...data } as ChargeData;
        await service.calculateLoad();
        const call = mockWorkerPythonService.runTask.mock.calls.find(([task]) => task === Task.applyManipulations);
        return call?.[1];
      };
      // The last support is a valid support, but no span starts from it
      const onSupports = (key: 'spanUuid' | 'supportUuid') =>
        ['removed-support', 'support-uuid-2', 'support-uuid-3'].map((uuid) => ({
          uuid,
          [key]: uuid,
          chargeUuid: 'charge-uuid-1'
        }));

      it('should only send the span manipulations and cable modifications of existing spans', async () => {
        const inputs = await calculateWith({
          spanManipParams: onSupports('spanUuid'),
          cableModifParams: onSupports('spanUuid')
        });

        expect(inputs.spanManipParams).toEqual([{ spanIndex: 1 }]);
        expect(inputs.cableModifParams).toEqual([{ chargeUuid: 'charge-uuid-1', spanIndex: 1 }]);
      });

      it('should only send the support manipulations of existing supports', async () => {
        const inputs = await calculateWith({ supportManipParams: onSupports('supportUuid') });

        expect(inputs.supportManipParams).toEqual([{ supportIndex: 1 }, { supportIndex: 2 }]);
      });
    });
  });

  describe('deleteLoad', () => {
    it('should call deleteAllLoads and changeState with base climate', async () => {
      mockSpanService.section.mockReturnValue({
        ...mockSection,
        initial_conditions: [
          {
            uuid: 'ic-1',
            name: 'Base initial condition',
            base_parameters: 10,
            base_temperature: 20,
            cable_pretension: 15,
            min_temperature: -5,
            max_wind_pressure: 100,
            max_frost_width: 2
          }
        ],
        selected_initial_condition_uuid: 'ic-1'
      });
      mockPlotService.temporaryLoadData = mockChargeData;

      await service.deleteLoad();

      expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.deleteAllLoads, undefined);
      expect(mockWorkerPythonService.runTask).toHaveBeenCalledWith(Task.changeState, {
        climate: expect.objectContaining({ windPressure: 0, iceThickness: 0, cableTemperature: 20 })
      });
    });

    it('should clear temporaryLoadData and call refreshProjection', async () => {
      mockSpanService.section.mockReturnValue(mockSection);
      mockPlotService.temporaryLoadData = mockChargeData;

      await service.deleteLoad();

      expect(mockPlotService.temporaryLoadData).toBeNull();
      expect(mockPlotService.refreshProjection).toHaveBeenCalled();
    });

    it('should not call chargesService.deleteCharge', async () => {
      mockSpanService.section.mockReturnValue(mockSection);

      await service.deleteLoad();

      expect(mockChargesService.deleteCharge).not.toHaveBeenCalled();
    });
  });

  describe('deleteSpanLoad', () => {
    it('should return early when temporaryLoadData is null', () => {
      mockPlotService.temporaryLoadData = null;

      service.deleteSpanLoad('support-uuid-1');

      expect(mockPlotService.temporaryLoadData).toBeNull();
    });

    it('should return early when supportUuid is not found in spanLoads', () => {
      mockPlotService.temporaryLoadData = mockChargeData;

      service.deleteSpanLoad('non-existent-uuid');

      expect(mockPlotService.temporaryLoadData?.spanLoads[0].supportUuid).toBe('support-uuid-1');
    });

    it('should reset the SpanLoad to emptySpanLoad values while preserving supportUuid', () => {
      mockPlotService.temporaryLoadData = {
        ...mockChargeData,
        spanLoads: [
          {
            supportUuid: 'support-uuid-1',
            loadPosition: 5,
            loadWeight: 100,
            type: LoadType.MARKING,
            referenceSupport: 'RIGHT'
          }
        ]
      };

      service.deleteSpanLoad('support-uuid-1');

      const spanLoad = mockPlotService.temporaryLoadData?.spanLoads[0];
      expect(spanLoad?.supportUuid).toBe('support-uuid-1');
      expect(spanLoad?.loadPosition).toBe(0);
      expect(spanLoad?.loadWeight).toBe(0);
      expect(spanLoad?.type).toBe(LoadType.PUNCTUAL);
      expect(spanLoad?.referenceSupport).toBe('LEFT');
    });

    it('should not run any engine task: the following load case save recalculates every span load', () => {
      mockPlotService.temporaryLoadData = cloneDeep(mockChargeData);
      mockSpanService.section.mockReturnValue({ supports: [{ uuid: 'support-uuid-1' }] } as unknown as Section);

      service.deleteSpanLoad('support-uuid-1');

      expect(mockWorkerPythonService.runTask).not.toHaveBeenCalled();
    });
  });
});
