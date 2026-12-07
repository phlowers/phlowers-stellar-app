/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { TestBed } from '@angular/core/testing';
import { TaskTimeoutError, WorkerPythonService } from './worker-python.service';
import { Task, TaskError } from './tasks/types';
import { CONSOLE_API_NAME, ENGINE_CONFIG_STORAGE_KEY } from './engine-config.constantes';
import { StellarConsoleApi } from './engine-config.interfaces';
import { PythonErrorCode } from './tasks/types';
import { LoggerService } from '@services/logger/logger.service';
import { NotificationService } from '@services/notification/notification.service';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { CatalogCable, InitialCondition, Section, Support } from '@shared/domain';

describe('WorkerService', () => {
  let service: WorkerPythonService;
  let mockWorker: { postMessage: vi.Mock; onmessage: ((event: { data: Record<string, unknown> }) => void) | null };
  let postMessageSpy: vi.SpyInstance;

  // Mock data creation functions
  const createMockSupport = (): Support => ({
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
  });

  const createMockInitialCondition = (): InitialCondition => ({
    uuid: 'ic-uuid-1',
    name: 'Initial Condition 1',
    base_parameters: 1,
    base_temperature: 20,
    cable_pretension: 1000,
    min_temperature: -10,
    max_wind_pressure: 50,
    max_frost_width: 5
  });

  const createMockSection = (): Section => ({
    uuid: 'section-uuid-1',
    internal_id: 'internal-1',
    name: 'Test Section',
    short_name: 'TS',
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
    internal_catalog_id: 'catalog-1',
    type: 'test-type',
    electric_phase_number: 3,
    cable_name: 'Test Cable',
    cable_short_name: 'TC',
    cables_amount: 1,
    optical_fibers_amount: 0,
    spans_amount: 1,
    begin_span_name: 'span1',
    last_span_name: 'span1',
    first_support_number: 1,
    last_support_number: 2,
    first_attachment_set: 'set1',
    last_attachment_set: 'set1',
    regional_team_id: 'gmr1',
    maintenance_team_id: 'eel1',
    maintenance_center_id: 'cm1',
    link_idr: 'link1',
    link_adr: 'link1',
    lit_idr: 'lit1',
    lit_adr: 'lit1',
    branch_adr: 'branch1',
    branch_idr: 'branch1',
    voltage_idr: '400kV',
    voltage_adr: undefined,
    cm_designation: undefined,
    gmr_designation: undefined,
    eel_designation: undefined,
    comment: 'Test comment',
    supports_comment: 'Test supports comment',
    supports: [createMockSupport()],
    obstacles: [],
    initial_conditions: [createMockInitialCondition()],
    selected_initial_condition_uuid: 'ic-uuid-1',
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
  });

  const createMockCable = (): CatalogCable => ({
    name: 'Test Cable',
    data_source: 'test-source',
    section: 100,
    diameter: 10,
    young_modulus: 200000,
    linear_mass: 0.5,
    dilatation_coefficient: 0.000012,
    temperature_reference: 20,
    stress_strain_a0: 0.1,
    stress_strain_a1: 0.2,
    stress_strain_a2: 0.3,
    stress_strain_a3: 0.4,
    stress_strain_a4: 0.5,
    stress_strain_b0: 0.6,
    stress_strain_b1: 0.7,
    stress_strain_b2: 0.8,
    stress_strain_b3: 0.9,
    stress_strain_b4: 1.0,
    is_polynomial: false,
    diameter_heart: undefined,
    section_conductor: undefined,
    section_heart: undefined,
    solar_absorption: undefined,
    emissivity: undefined,
    electric_resistance_20: undefined,
    linear_resistance_temperature_coef: undefined,
    radial_thermal_conductivity: undefined,
    has_magnetic_heart: undefined,
    is_bimetallic: undefined,
    rts_cable: undefined,
    rts_layer_1: undefined,
    nb_strand_layer_1: undefined,
    rts_layer_2: undefined,
    nb_strand_layer_2: undefined,
    rts_layer_3: undefined,
    nb_strand_layer_3: undefined,
    rts_layer_4: undefined,
    nb_strand_layer_4: undefined,
    rts_layer_5: undefined,
    nb_strand_layer_5: undefined,
    rts_layer_6: undefined,
    nb_strand_layer_6: undefined,
    rts_layer_7: undefined,
    nb_strand_layer_7: undefined,
    rts_layer_8: undefined,
    nb_strand_layer_8: undefined,
    safety_coefficient: undefined
  });

  beforeEach(() => {
    // Mock the Worker class
    mockWorker = {
      postMessage: vi.fn(),
      onmessage: null
    };

    // Mock the Worker constructor
    (global as unknown as { Worker: vi.Mock }).Worker = vi.fn().mockImplementation(function () {
      return mockWorker;
    });

    // Mock URL constructor
    (global as unknown as { URL: vi.Mock }).URL = vi.fn().mockImplementation(function () {
      return 'mocked-url';
    });

    TestBed.configureTestingModule({
      providers: [
        { provide: NotificationService, useValue: { warning: vi.fn() } },
        { provide: TranslocoService, useValue: { translate: vi.fn((key: string) => key) } }
      ]
    });
    service = TestBed.inject(WorkerPythonService);

    // Spy on worker's postMessage
    postMessageSpy = vi.spyOn(mockWorker, 'postMessage');
  });

  afterEach(() => {
    // Startup posts requests nobody answers: settle them so their 30s timers are cleared
    Object.values(service.handlerMap).forEach((handler) => handler(undefined as never, null, []));
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize with ready state as false', () => {
    // @ts-expect-error - We are testing the private property
    expect(service._ready.getValue()).toBeFalsy();
  });

  describe('setup', () => {
    it('should create a new worker', () => {
      service.setup();
      expect(global.Worker).toHaveBeenCalled();
      expect(service.worker).toBeDefined();
    });

    it('should not create a second worker when setup is called twice', () => {
      service.setup();
      service.setup();

      expect(global.Worker).toHaveBeenCalledTimes(1);
    });

    it('should set up onmessage handler', () => {
      service.setup();
      expect(mockWorker.onmessage).toBeDefined();
    });

    it('should handle loadTime message', () => {
      service.setup();

      // Simulate worker message with loadTime
      mockWorker.onmessage!({ data: { loadTime: 100 } });

      expect(service.times().loadTime).toBe(100);
      // @ts-expect-error - We are testing the private property
      expect(service._ready.getValue()).toBeFalsy(); // Should not change ready state
    });

    it('should handle importTime message and set ready to true', () => {
      service.setup();

      // Simulate worker message with importTime
      mockWorker.onmessage!({ data: { importTime: 200 } });

      expect(service.times().importTime).toBe(200);
      // @ts-expect-error - We are testing the private property
      expect(service._ready.getValue()).toBeTruthy();
    });

    it('should log an error when the log level cannot be applied after import', async () => {
      const errorSpy = vi.spyOn(TestBed.inject(LoggerService), 'error').mockImplementation(() => undefined);
      const failure = new Error('log level failed');
      vi.spyOn(service, 'runTask').mockRejectedValue(failure);
      service.setup();

      mockWorker.onmessage!({ data: { importTime: 200 } });
      await Promise.resolve();
      await Promise.resolve();

      expect(errorSpy).toHaveBeenCalledWith('Python log level could not be applied', failure);
    });

    it('should handle task result message with id', () => {
      service.setup();

      const mockId = 'test-id-123';
      const mockResult = { test: 'data' };

      // Set up a handler for the test id
      service.handlerMap[mockId] = vi.fn();

      // Simulate worker message with id and result
      mockWorker.onmessage!({ data: { id: mockId, result: mockResult } });

      expect(service.handlerMap[mockId]).toHaveBeenCalledWith(mockResult, null, []);
    });
  });

  describe('engine config', () => {
    const lastPostedMessage = () => postMessageSpy.mock.calls.at(-1)![0] as { id: string; task: Task; inputs: unknown };
    const ENGINE_CONFIG = { 'solver.acceleration.banded_jacobian.active': false };

    beforeEach(() => {
      localStorage.removeItem(ENGINE_CONFIG_STORAGE_KEY);
    });

    afterEach(() => {
      delete (globalThis as unknown as Record<string, unknown>)[CONSOLE_API_NAME];
      localStorage.removeItem(ENGINE_CONFIG_STORAGE_KEY);
    });

    it('should store the config set from the console and apply it now', async () => {
      service.setup();
      mockWorker.onmessage!({ data: { importTime: 200 } });

      const promise = (globalThis as unknown as Record<string, StellarConsoleApi>)[CONSOLE_API_NAME].setEngineConfig(
        ENGINE_CONFIG
      );
      const { id, task, inputs } = lastPostedMessage();
      mockWorker.onmessage!({ data: { id, result: ENGINE_CONFIG } });

      await promise;
      expect(JSON.parse(localStorage.getItem(ENGINE_CONFIG_STORAGE_KEY)!)).toEqual(ENGINE_CONFIG);
      expect(task).toBe(Task.setEngineConfig);
      expect(inputs).toEqual(ENGINE_CONFIG);
    });

    it('should read the live engine config from Python through the console', async () => {
      service.setup();
      mockWorker.onmessage!({ data: { importTime: 200 } });

      const promise = (globalThis as unknown as Record<string, StellarConsoleApi>)[CONSOLE_API_NAME].getEngineConfig();
      await vi.waitFor(() => expect(lastPostedMessage().task).toBe(Task.getEngineConfig));
      const { id, task } = lastPostedMessage();
      mockWorker.onmessage!({ data: { id, result: ENGINE_CONFIG } });

      expect(task).toBe(Task.getEngineConfig);
      await expect(promise).resolves.toEqual(ENGINE_CONFIG);
    });

    it('should reject getEngineConfig when the worker returns an error', async () => {
      service.setup();
      mockWorker.onmessage!({ data: { importTime: 200 } });

      const promise = (globalThis as unknown as Record<string, StellarConsoleApi>)[CONSOLE_API_NAME].getEngineConfig();
      await vi.waitFor(() => expect(lastPostedMessage().task).toBe(Task.getEngineConfig));
      mockWorker.onmessage!({ data: { id: lastPostedMessage().id, error: TaskError.CALCULATION_ERROR } });

      await expect(promise).rejects.toThrow('could not be read');
    });

    it('should not post console commands while the worker is loading', async () => {
      service.setup();
      const api = (globalThis as unknown as Record<string, StellarConsoleApi>)[CONSOLE_API_NAME];
      const setPromise = api.setEngineConfig(ENGINE_CONFIG);
      const getPromise = api.getEngineConfig();
      await Promise.resolve();

      expect(postMessageSpy).not.toHaveBeenCalled();

      mockWorker.onmessage!({ data: { importTime: 200 } });
      await setPromise;
      await vi.waitFor(() => expect(lastPostedMessage().task).toBe(Task.getEngineConfig));
      mockWorker.onmessage!({ data: { id: lastPostedMessage().id, result: ENGINE_CONFIG } });
      await expect(getPromise).resolves.toEqual(ENGINE_CONFIG);
      expect(JSON.parse(localStorage.getItem(ENGINE_CONFIG_STORAGE_KEY)!)).toEqual(ENGINE_CONFIG);
    });

    it('should reject console commands when Pyodide fails to load', async () => {
      service.setup();
      const api = (globalThis as unknown as Record<string, StellarConsoleApi>)[CONSOLE_API_NAME];
      const setPromise = api.setEngineConfig(ENGINE_CONFIG);
      const getPromise = api.getEngineConfig();

      mockWorker.onmessage!({ data: { error: TaskError.PYODIDE_LOAD_ERROR } });

      await expect(setPromise).rejects.toThrow('failed to load');
      await expect(getPromise).rejects.toThrow('failed to load');
      expect(postMessageSpy).not.toHaveBeenCalled();
    });

    it('should send the stored config once the worker is ready', () => {
      localStorage.setItem(ENGINE_CONFIG_STORAGE_KEY, JSON.stringify(ENGINE_CONFIG));
      service.setup();

      mockWorker.onmessage!({ data: { importTime: 200 } });

      expect(lastPostedMessage()).toEqual(
        expect.objectContaining({ task: Task.setEngineConfig, inputs: ENGINE_CONFIG })
      );
    });

    it('should send an empty config when nothing is stored', () => {
      service.setup();

      mockWorker.onmessage!({ data: { importTime: 200 } });

      expect(lastPostedMessage()).toEqual(expect.objectContaining({ task: Task.setEngineConfig, inputs: {} }));
    });

    it('should log a warning and send an empty config when the stored config is unreadable', () => {
      const warnSpy = vi.spyOn(TestBed.inject(LoggerService), 'warn').mockImplementation(() => undefined);
      localStorage.setItem(ENGINE_CONFIG_STORAGE_KEY, '{not json');
      service.setup();

      mockWorker.onmessage!({ data: { importTime: 200 } });

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Wrong engine configuration'));
      expect(lastPostedMessage().inputs).toEqual({});
    });

    it('should show the overload warning to the user', async () => {
      const notification = TestBed.inject(NotificationService);
      service.setup();

      mockWorker.onmessage!({ data: { importTime: 200 } });
      mockWorker.onmessage!({
        data: {
          id: lastPostedMessage().id,
          result: ENGINE_CONFIG,
          diagnostics: [
            { code: PythonErrorCode.EngineConfigWarning, severity: 'warning', origin: 'warning', rawText: 'overloaded' }
          ]
        }
      });

      await vi.waitFor(() =>
        expect(notification.warning).toHaveBeenCalledWith('shared.python-errors.engine-config-warning')
      );
    });

    it('should log an error and show nothing when the config cannot be applied', async () => {
      const errorSpy = vi.spyOn(TestBed.inject(LoggerService), 'error').mockImplementation(() => undefined);
      const notification = TestBed.inject(NotificationService);
      service.setup();

      mockWorker.onmessage!({ data: { importTime: 200 } });
      mockWorker.onmessage!({ data: { id: lastPostedMessage().id, error: TaskError.CALCULATION_ERROR } });

      await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('could not be applied')));
      expect(notification.warning).not.toHaveBeenCalled();
    });
  });

  describe('runTask', () => {
    it('should post message to worker with task, inputs and id', async () => {
      service.setup();

      const task = Task.initLit;
      const inputs = undefined;

      const promise = service.runTask(task, inputs);

      // Verify the message was posted with the expected structure
      expect(postMessageSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          task,
          inputs,
          id: expect.any(String)
        })
      );

      // Simulate the response to resolve the promise
      const messageCall = postMessageSpy.mock.calls[0][0] as { id: string; task: string; inputs: unknown };
      const id = messageCall.id;
      mockWorker.onmessage!({ data: { id, result: undefined } });

      const response = await promise;
      expect(response.result).toBeUndefined();
      expect(response.error).toBeNull();
    });

    it('should post message to worker with initLit task', async () => {
      service.setup();

      const task = Task.initLit;
      const inputs = {
        section: createMockSection(),
        cable: createMockCable()
      };

      const promise = service.runTask(task, inputs);

      expect(postMessageSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          task,
          inputs,
          id: expect.any(String)
        })
      );

      // Simulate the response to resolve the promise
      const messageCall = postMessageSpy.mock.calls[0][0] as { id: string; task: string; inputs: unknown };
      const id = messageCall.id;
      const mockResult = {
        x: {},
        y: {},
        z: {},
        support: {},
        type: {},
        section: {},
        color_select: {}
      };
      mockWorker.onmessage!({ data: { id, result: mockResult } });

      const response = await promise;
      expect(response.result).toEqual(mockResult);
      expect(response.error).toBeNull();
    });

    it('should generate unique id for each task', async () => {
      service.setup();

      const task = Task.initLit;
      const promise1 = service.runTask(task, undefined);
      const promise2 = service.runTask(task, undefined);

      const call1 = postMessageSpy.mock.calls[0][0] as { id: string };
      const call2 = postMessageSpy.mock.calls[1][0] as { id: string };

      expect(call1.id).not.toBe(call2.id);

      // Resolve both promises
      mockWorker.onmessage!({ data: { id: call1.id, result: undefined } });
      mockWorker.onmessage!({ data: { id: call2.id, result: undefined } });

      const [response1, response2] = await Promise.all([promise1, promise2]);
      expect(response1.result).toBeUndefined();
      expect(response1.error).toBeNull();
      expect(response2.result).toBeUndefined();
      expect(response2.error).toBeNull();
    });
  });

  describe('runTaskWithTimeout', () => {
    it('should resolve successfully when task completes before timeout', async () => {
      service.setup();

      const mockSection = createMockSection();
      const mockCable = createMockCable();

      const promise = service.runTaskWithTimeout(Task.initLit, {
        section: mockSection,
        cable: mockCable
      });

      // Get the message ID from the postMessage call
      expect(postMessageSpy).toHaveBeenCalledOnce();
      const messageId = (postMessageSpy.mock.calls[0][0] as { id: string }).id;

      // Simulate worker response before timeout
      mockWorker.onmessage!({ data: { id: messageId, result: { lit: [] } } });

      const response = await promise;
      expect(response.result).toEqual({ lit: [] });
      expect(response.error).toBeNull();
    });

    it('should reject with timeout error when task exceeds timeout', async () => {
      service.setup();
      vi.useFakeTimers();

      const mockSection = createMockSection();
      const mockCable = createMockCable();

      try {
        const promise = service.runTaskWithTimeout(
          Task.initLit,
          {
            section: mockSection,
            cable: mockCable
          },
          1000
        );

        await vi.advanceTimersByTimeAsync(1000);

        await expect(promise).rejects.toThrow('Task initLit timed out after 1000ms');
        await expect(promise).rejects.toBeInstanceOf(TaskTimeoutError);
        await expect(promise).rejects.toMatchObject({ task: Task.initLit, timeoutMs: 1000 });
      } finally {
        vi.useRealTimers();
      }
    });

    it('should use default timeout of 30000ms when not specified', async () => {
      service.setup();

      const mockSection = createMockSection();
      const mockCable = createMockCable();

      const promise = service.runTaskWithTimeout(Task.initLit, {
        section: mockSection,
        cable: mockCable
      });

      // Get the message ID from the postMessage call
      expect(postMessageSpy).toHaveBeenCalledOnce();
      const messageId = (postMessageSpy.mock.calls[0][0] as { id: string }).id;

      // Simulate worker response (well before 30s timeout)
      mockWorker.onmessage!({ data: { id: messageId, result: { lit: [] } } });

      const response = await promise;
      expect(response.result).toEqual({ lit: [] });
      expect(response.error).toBeNull();
    });
  });

  describe('ready$', () => {
    it('should emit current ready state', async () => {
      const readyState = await firstValueFrom(service.ready$);
      expect(readyState).toBeFalsy();

      // @ts-expect-error - We are testing the private property
      service._ready.next(true);

      const updatedReadyState = await firstValueFrom(service.ready$);
      expect(updatedReadyState).toBeTruthy();
    });
  });

  describe('ready getter', () => {
    it('should return current ready state', () => {
      expect(service.ready).toBeFalsy();

      // @ts-expect-error - We are testing the private property
      service._ready.next(true);

      expect(service.ready).toBeTruthy();
    });
  });
});
