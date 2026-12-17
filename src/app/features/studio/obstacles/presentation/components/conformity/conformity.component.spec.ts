import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { ConformityComponent } from './conformity.component';
import { ObstacleFormService } from '@services/obstacles-form/obstaclesForm.service';
import { ObstaclesService } from '@services/obstacles/obstacles.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { StorageService } from '@services/storage/storage.service';
import { NotificationService } from '@services/notification/notification.service';
import { PlotService } from '@services/plot/plot.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { Obstacle, ReferenceSupport, LateralDistanceType } from '@shared/domain/models/obstacle.model';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { Task } from '@services/worker_python/tasks/types';
import { ConformityReportService } from '@features/studio/obstacles/presentation/services/conformity-report/conformity-report.service';
import { createConformityPlot, purgeConformityPlot, resizeConformityPlot } from './helpers/createConformityPlot';
import { CONFORMITY_PLOT_MOCK } from './conformity-plot.mock';
import { CONFORMITY_TASK_TIMEOUT_MS } from './conformity.constantes';

import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
vi.mock('./helpers/createConformityPlot');

const mockCreateConformityPlot = vi.mocked(createConformityPlot);
const mockPurgeConformityPlot = vi.mocked(purgeConformityPlot);
const mockResizeConformityPlot = vi.mocked(resizeConformityPlot);

/** Shape of the in-memory data backing the mock Dexie database. */
interface DbData {
  configurations: { obstacle_type: string; red_zone: boolean; conformity: string | null }[];
  windZones: { label: string; normal: number; red_zone: number }[];
  conformityConfig: {
    wind_zone_default: string | null;
    repartition_temperature_default: number | null;
    lateral_temperature_default: number | null;
    lateral_temperature_rule_type: string | null;
    lateral_temperature_message: string | null;
  } | null;
  ruleDefinitions: {
    rule_type: string;
    rule_name: string;
    lateral_point: { temperature: number | null };
    overhang_point: { temperature: number | null };
  }[];
  distances: { obstacle_type: string; rule_type: string; active: boolean; lateral: unknown; overhang: unknown }[];
}

const defaultDbData = (): DbData => ({
  configurations: [{ obstacle_type: 'House', red_zone: true, conformity: 'cable_track' }],
  windZones: [
    { label: 'Z1', normal: 200, red_zone: 500 },
    { label: 'Z2', normal: 300, red_zone: 600 }
  ],
  conformityConfig: {
    wind_zone_default: 'Z1',
    repartition_temperature_default: 15,
    lateral_temperature_default: 65,
    lateral_temperature_rule_type: 'rule_lat',
    lateral_temperature_message: 'Temperature from lateral rule'
  },
  ruleDefinitions: [
    {
      rule_type: 'rule_a',
      rule_name: 'Rule A',
      lateral_point: { temperature: -5 },
      overhang_point: { temperature: 40 }
    },
    {
      rule_type: 'rule_b',
      rule_name: 'Rule B',
      lateral_point: { temperature: -10 },
      overhang_point: { temperature: 35 }
    },
    { rule_type: 'rule_lat', rule_name: 'Lat', lateral_point: { temperature: 5 }, overhang_point: { temperature: 20 } }
  ],
  distances: [
    { obstacle_type: 'House', rule_type: 'rule_a', active: true, lateral: {}, overhang: {} },
    { obstacle_type: 'House', rule_type: 'rule_b', active: false, lateral: {}, overhang: {} }
  ]
});

/** Builds a chainable Dexie-like mock from plain in-memory arrays. */
function buildDb(data: DbData) {
  return {
    catObstacleConfigurations: {
      where: (field: string) => ({
        equals: (val: unknown) => ({
          first: () =>
            Promise.resolve(data.configurations.find((c) => (c as Record<string, unknown>)[field] === val) ?? null)
        })
      })
    },
    catObstacleWindZones: {
      toArray: () => Promise.resolve(data.windZones)
    },
    catObstacleConformityConfig: {
      get: () => Promise.resolve(data.conformityConfig)
    },
    catObstacleRuleDefinitions: {
      get: (ruleType: string) => Promise.resolve(data.ruleDefinitions.find((r) => r.rule_type === ruleType) ?? null),
      where: (field: string) => ({
        anyOf: (vals: string[]) => ({
          toArray: () =>
            Promise.resolve(
              data.ruleDefinitions.filter((r) => vals.includes((r as Record<string, unknown>)[field] as string))
            )
        })
      })
    },
    catObstacleDistances: {
      where: (field: string) => ({
        equals: (val: unknown) => {
          const base = data.distances.filter((d) => (d as Record<string, unknown>)[field] === val);
          return {
            toArray: () => Promise.resolve(base),
            filter: (fn: (d: unknown) => boolean) => ({ toArray: () => Promise.resolve(base.filter(fn)) }),
            count: () => Promise.resolve(base.length)
          };
        }
      })
    }
  };
}

const defaultObstacle = (): Obstacle => ({
  uuid: 'o1',
  supportUuid: 'support-1',
  supportIndex: 0,
  name: 'My obstacle',
  type: 'House',
  altitudeType: 'absolute',
  lateralDistanceType: LateralDistanceType.SPAN_AXIS,
  referenceSupport: ReferenceSupport.LEFT,
  positions: [{ x: 1, y: 2, z: 3 }]
});

describe('ConformityComponent', () => {
  let component: ConformityComponent;
  let fixture: ComponentFixture<ConformityComponent>;

  let dbData: DbData;
  let obstacle: Obstacle;
  let sectionSignal: ReturnType<typeof signal<Record<string, unknown> | null>>;
  let formValueSignal: ReturnType<typeof signal<{ uuid: string | null }>>;
  let mockFormService: {
    formValue: typeof formValueSignal;
    form: { value: { uuid: string | null } };
    supportsOptions: ReturnType<typeof signal<{ label: string; value: 'LEFT' | 'RIGHT' }[]>>;
    saveConformityData: ReturnType<typeof vi.fn>;
  };
  let mockSpanService: { section: typeof sectionSignal; getSpanOptions: ReturnType<typeof vi.fn> };
  let mockNotification: { error: ReturnType<typeof vi.fn> };
  let mockLogger: { error: ReturnType<typeof vi.fn> };
  let mockWorkerPython: { runTaskWithTimeout: ReturnType<typeof vi.fn> };
  let mockReportService: { generateReport: ReturnType<typeof vi.fn> };
  /**
   * Configures the TestBed and creates the component, then flushes the async Dexie-backed
   * signals (wind zones, conformity config, options) so derived state is fully resolved.
   * Mutate `dbData` / `obstacle` before calling to vary the scenario.
   */
  async function createComponent(): Promise<void> {
    sectionSignal = signal<Record<string, unknown> | null>({
      obstacles: [obstacle],
      voltage_idr: '400 kV',
      name: 'Section A',
      initial_conditions: [],
      charges: [],
      supports: []
    });
    formValueSignal = signal<{ uuid: string | null }>({ uuid: obstacle.uuid });

    mockFormService = {
      formValue: formValueSignal,
      form: { value: { uuid: obstacle.uuid } },
      supportsOptions: signal<{ label: string; value: 'LEFT' | 'RIGHT' }[]>([
        { label: 'Support 1', value: ReferenceSupport.LEFT }
      ]),
      saveConformityData: vi.fn().mockResolvedValue(undefined)
    };
    mockSpanService = {
      section: sectionSignal,
      getSpanOptions: vi.fn().mockReturnValue([{ label: 'Span 1', value: 'support-1' }])
    };
    mockNotification = { error: vi.fn() };
    mockLogger = { error: vi.fn() };
    mockReportService = { generateReport: vi.fn().mockResolvedValue(undefined) };

    mockWorkerPython = {
      runTaskWithTimeout: vi
        .fn()
        .mockImplementation((_task: Task, inputs: { form: { selectedConformityRules?: string[] } }) => {
          const rules = inputs.form.selectedConformityRules ?? [];
          const results = Object.fromEntries(
            rules.map((ruleType) => [
              ruleType,
              {
                overhangCableAltitude: 42,
                lateralCableAltitude: 38,
                overhangCableLineAxisDistance: 150,
                lateralCableLineAxisDistance: 120,
                overhangDistanceToComply: 5,
                lateralDistanceToComply: 3,
                overhangComplianceAltitude: 7,
                lateralComplianceLineAxisDistance: 4,
                conformityCompliance: true
              }
            ])
          );
          return Promise.resolve({
            result: {
              obstacle: CONFORMITY_PLOT_MOCK.obstacle,
              conformity: CONFORMITY_PLOT_MOCK.conformity,
              results
            },
            error: null
          });
        })
    };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'studio.shared.altitude-type-absolute': 'Absolute (NGF)',
              'studio.shared.altitude-type-relative': 'Relative to support',
              'studio.shared.altitude-type-relative-cable': 'Relative to cable attachment',
              'studio.shared.span-axis-option': 'Span axis',
              'studio.conformity.cable-altitude-label': 'Cable altitude',
              'studio.conformity.cable-line-axis-distance-label': 'Cable line axis distance',
              'studio.conformity.distance-to-comply-label': 'Distance to comply',
              'studio.conformity.compliance-altitude-label': 'Compliance altitude',
              'studio.conformity.compliance-line-axis-distance-label': 'Compliance line axis distance',
              'common.temperature-label': 'Temperature',
              'studio.conformity.wind-pressure-label': 'Wind pressure',
              'studio.conformity.minimal-distance-label': 'Minimal distance',
              'studio.conformity.altitude-point-label': 'Altitude point',
              'studio.conformity.altitude-type-label': 'Altitude type',
              'common.calculate': 'Calculate',
              'studio.conformity.calculating-text': 'Calculating conformity\u2026',
              'studio.conformity.calculation-failed-error': 'Calculation failed: {{ errorMessage }}',
              'studio.conformity.compliance-column-label': 'Conformity compliance',
              'common.no': 'No',
              'common.yes': 'Yes',
              'studio.conformity.distance-to-line-axis-label': 'Distance to line axis',
              'studio.conformity.export-invalid-data-error': 'Export failed',
              'common.meter': 'm',
              'common.celsius': '°C',
              'common.pascal-unit': 'Pa',
              'common.electric-tension-label': 'Electric tension',
              'common.enlarge-graphic-view-btn': 'Enlarge graphic view',
              'common.form-label': 'Form',
              'studio.conformity.lateral-column-suffix': 'lateral',
              'common.lateral-distance-temperature-label': 'Lateral distance temperature',
              'common.max-value-error': 'Max. value: {{ max }}',
              'common.min-value-error': 'Min. value: {{ min }}',
              'studio.conformity.minimum-distance-case-label': 'Minimum distance case',
              'studio.conformity.name-label': 'Name',
              'studio.conformity.no-conformity-config-error':
                'Cannot calculate conformity: obstacle type has no conformity configuration',
              'studio.conformity.obstacle-legend': 'Obstacle',
              'studio.conformity.obstacle-point-label': "Obstacle's point",
              'studio.conformity.overhang-column-suffix': 'overhang',
              'common.point-index-label': 'Point {{ index }}',
              'common.red-zone-presence-label': 'Red zone presence',
              'common.reduce-graphic-view-btn': 'Reduce graphic view',
              'studio.conformity.reference-support-distance-label': 'Reference support distance',
              'common.repartition-temperature-label': 'Repartition temperature',
              'studio.conformity.results-updated-text': 'Conformity results updated.',
              'studio.conformity.type-label': 'Type',
              'studio.conformity.unknown-compliance-label': 'Unknown',
              'studio.conformity.visualisation-graph-caption': 'Conformity visualisation graph',
              'studio.conformity.help-open-aria-label': 'open conformity distances help',
              'studio.conformity.help-title': 'Distances of conformity to an obstacle',
              'studio.conformity.help-image-alt': 'Conformity distances diagram',
              'common.close': 'Close',
              'common.wind-minus-label': 'Wind -',
              'common.wind-zone-label': 'Wind zone',
              'studio.shared.conformity-label': 'Conformity',
              'studio.shared.lateral-distance-type-label': 'Lateral distance type',
              'common.reference-support-label': 'Reference support',
              'common.results': 'Results:',
              'common.span-label': 'Span'
            },
            fr: {}
          },
          translocoConfig: { availableLangs: ['en', 'fr'], defaultLang: 'en' },
          preloadLangs: true
        }),
        ConformityComponent
      ],
      providers: [
        { provide: ObstacleFormService, useValue: mockFormService },
        {
          provide: ObstaclesService,
          useValue: {
            activePointIndex: signal<number | null>(null),
            selectedMeasureUuid: signal<string | null>(null),
            getObstacleType: vi.fn().mockResolvedValue({ obstacle_type: 'House', obstacle_type_name: 'Dwelling house' })
          }
        },
        { provide: ConformityReportService, useValue: mockReportService },
        { provide: PlotSpanService, useValue: mockSpanService },
        { provide: StorageService, useValue: { db: buildDb(dbData) } },
        { provide: NotificationService, useValue: mockNotification },
        { provide: PlotService, useValue: { study: signal(null) } },
        { provide: LoggerService, useValue: mockLogger },
        { provide: WorkerPythonService, useValue: mockWorkerPython }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ConformityComponent);
    component = fixture.componentInstance;

    // Pump change detection + microtasks a few times so toObservable -> Dexie -> toSignal chains resolve.
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
    fixture.detectChanges();
  }

  beforeEach(() => {
    dbData = defaultDbData();
    obstacle = defaultObstacle();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', async () => {
    await createComponent();
    expect(component).toBeTruthy();
  });

  describe('obstacle-derived signals', () => {
    it('should resolve the obstacle from the section by form uuid', async () => {
      await createComponent();
      expect(component.obstacleData()?.uuid).toBe('o1');
    });

    it('should return null obstacle data when no obstacle matches the uuid', async () => {
      formValueSignal = signal<{ uuid: string | null }>({ uuid: 'missing' });
      obstacle = { ...defaultObstacle(), uuid: 'missing-not-in-section' };
      await createComponent();
      formValueSignal.set({ uuid: 'unknown' });
      fixture.detectChanges();
      expect(component.obstacleData()).toBeNull();
    });

    it('should expose positions and point options', async () => {
      obstacle = {
        ...defaultObstacle(),
        positions: [
          { x: 1, y: 1, z: 1 },
          { x: 2, y: 2, z: 2 }
        ]
      };
      await createComponent();
      expect(component.positions()).toHaveLength(2);
      expect(component.hasMultiplePoints()).toBe(true);
      expect(component.pointOptions()).toEqual([
        { label: 'Point 1', value: 0 },
        { label: 'Point 2', value: 1 }
      ]);
    });

    it('should auto-select the single point when only one position exists', async () => {
      await createComponent();
      expect(component.hasMultiplePoints()).toBe(false);
      expect(component.activePoint()).toEqual({ x: 1, y: 2, z: 3 });
    });

    it('should return null active point until a point is selected when multiple points exist', async () => {
      obstacle = {
        ...defaultObstacle(),
        positions: [
          { x: 1, y: 1, z: 1 },
          { x: 2, y: 2, z: 2 }
        ]
      };
      await createComponent();
      expect(component.activePoint()).toBeNull();

      component.form.controls.selectedPoint.setValue(1);
      fixture.detectChanges();
      expect(component.activePoint()).toEqual({ x: 2, y: 2, z: 2 });
    });
  });

  describe('display labels', () => {
    it('should resolve span label from span options', async () => {
      obstacle = { ...defaultObstacle(), supportUuid: 'support-1' };
      await createComponent();
      expect(component.spanLabel()).toBe('Span 1');
    });

    it('should fall back to "-" when there is no support uuid', async () => {
      obstacle = { ...defaultObstacle(), supportUuid: '' };
      await createComponent();
      expect(component.spanLabel()).toBe('-');
    });

    it('should expose the electric tension from the section', async () => {
      await createComponent();
      expect(component.electricTensionLabel()).toBe('400 kV');
    });

    it('should fall back to "-" for electric tension when section has no voltage', async () => {
      await createComponent();
      sectionSignal.set({ obstacles: [obstacle], supports: [] });
      fixture.detectChanges();
      expect(component.electricTensionLabel()).toBe('-');
    });

    it('should map known altitude and lateral distance types to their labels', async () => {
      await createComponent();
      expect(component.altitudeTypeLabel()).toBe('Absolute (NGF)');
      expect(component.lateralDistanceTypeLabel()).toBe('Span axis');
    });

    it('should resolve the reference support label from the form service options', async () => {
      obstacle = { ...defaultObstacle(), referenceSupport: ReferenceSupport.LEFT };
      await createComponent();
      expect(component.referenceSupportLabel()).toBe('Support 1');
    });
  });

  describe('lateral temperature config', () => {
    it('should expose the rule name for the configured lateral temperature rule type', async () => {
      await createComponent();
      expect(component.lateralTemperatureRuleName()).toBe('Lat');
    });

    it('should expose null rule name when no lateral_temperature_rule_type is configured', async () => {
      dbData.conformityConfig = { ...dbData.conformityConfig!, lateral_temperature_rule_type: null };
      await createComponent();
      expect(component.lateralTemperatureRuleName()).toBeNull();
    });

    it('should expose null rule name when no db is available', async () => {
      dbData.conformityConfig = null;
      await createComponent();
      expect(component.lateralTemperatureRuleName()).toBeNull();
    });

    it('should expose the hint message from the conformity config', async () => {
      await createComponent();
      expect(component.lateralTemperatureHint()).toBe('Temperature from lateral rule');
    });

    it('should expose null hint when the config has no message', async () => {
      dbData.conformityConfig = { ...dbData.conformityConfig!, lateral_temperature_message: null };
      await createComponent();
      expect(component.lateralTemperatureHint()).toBeNull();
    });

    it('should render the hint element with the config message', async () => {
      await createComponent();
      const hint = fixture.nativeElement.querySelector('#lateral-distance-hint') as HTMLElement | null;
      expect(hint).toBeTruthy();
      expect(hint!.textContent?.trim()).toBe('Temperature from lateral rule');
    });

    it('should not render the hint element when there is no message', async () => {
      dbData.conformityConfig = { ...dbData.conformityConfig!, lateral_temperature_message: null };
      await createComponent();
      expect(fixture.nativeElement.querySelector('#lateral-distance-hint')).toBeNull();
    });

    it('should prefix the lateral temperature label with the rule name', async () => {
      await createComponent();
      const label = fixture.nativeElement.querySelector('label[for="lateralDistanceTemperature"]') as HTMLElement;
      expect(label.textContent?.trim()).toContain('Lat');
    });

    it('should not add a prefix when no rule name is available', async () => {
      dbData.conformityConfig = { ...dbData.conformityConfig!, lateral_temperature_rule_type: null };
      await createComponent();
      const label = fixture.nativeElement.querySelector('label[for="lateralDistanceTemperature"]') as HTMLElement;
      expect(label.textContent?.trim()).not.toContain(' —');
    });
  });

  describe('column layout', () => {
    it('should show the lateral column for non-overhang conformity types', async () => {
      // default conformity is 'cable_track'
      await createComponent();
      expect(component.showLateralColumn()).toBe(true);
    });

    it('should hide the lateral column for the overhang conformity type', async () => {
      dbData.configurations = [{ obstacle_type: 'House', red_zone: false, conformity: 'overhang' }];
      await createComponent();
      expect(component.showLateralColumn()).toBe(false);
    });

    it('should compute total colspan from selected columns and lateral visibility', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(['rule_a', 'rule_b']);
      fixture.detectChanges();
      // 1 label column + 2 rules * 2 (overhang + lateral)
      expect(component.totalColSpan()).toBe(5);
    });
  });

  describe('wind pressure', () => {
    it('should build wind zone options from the catalog', async () => {
      await createComponent();
      expect(component.windZoneOptions()).toEqual([
        { label: 'Z1', value: 'Z1' },
        { label: 'Z2', value: 'Z2' }
      ]);
    });

    it('should use the normal pressure when red zone is not present', async () => {
      await createComponent();
      component.form.controls.windZone.setValue('Z2');
      component.form.controls.redZonePresence.setValue(false);
      fixture.detectChanges();
      expect(component.effectiveWindPressure()).toBe(300);
    });

    it('should use the red zone pressure when red zone is present', async () => {
      await createComponent();
      component.form.controls.windZone.setValue('Z2');
      component.form.controls.redZonePresence.setValue(true);
      fixture.detectChanges();
      expect(component.effectiveWindPressure()).toBe(600);
    });

    it('should return null pressure for an unknown wind zone', async () => {
      await createComponent();
      component.form.controls.windZone.setValue('UNKNOWN');
      fixture.detectChanges();
      expect(component.effectiveWindPressure()).toBeNull();
    });
  });

  describe('conformity options', () => {
    it('should build options from distances joined with rule names', async () => {
      await createComponent();
      expect(component.conformityOptions()).toEqual([
        { label: 'Rule A', value: 'rule_a', active: true },
        { label: 'Rule B', value: 'rule_b', active: false }
      ]);
    });

    it('should select only active rules as the initial conformity', async () => {
      await createComponent();
      expect(component.form.controls.conformity.value).toEqual(['rule_a']);
    });

    it('should map selected values to their full option objects', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(['rule_b']);
      fixture.detectChanges();
      expect(component.selectedConformityColumns()).toEqual([{ label: 'Rule B', value: 'rule_b', active: false }]);
    });
  });

  describe('form population from defaults', () => {
    it('should populate editable fields from the async catalog defaults', async () => {
      await createComponent();
      expect(component.form.controls.windZone.value).toBe('Z1');
      expect(component.form.controls.repartitionTemperature.value).toBe(15);
      expect(component.form.controls.lateralDistanceTemperature.value).toBe(65);
    });

    it('should populate fields from saved conformity data over defaults', async () => {
      obstacle = {
        ...defaultObstacle(),
        conformityData: {
          selectedPoint: null,
          windZone: 'Z2',
          windMinus: true,
          redZonePresence: true,
          repartitionTemperature: 99,
          lateralDistanceTemperature: 88,
          conformity: ['rule_b']
        }
      };
      await createComponent();
      expect(component.form.controls.windZone.value).toBe('Z2');
      expect(component.form.controls.repartitionTemperature.value).toBe(99);
      expect(component.form.controls.lateralDistanceTemperature.value).toBe(88);
      expect(component.form.controls.windMinus.value).toBe(true);
      expect(component.form.controls.redZonePresence.value).toBe(true);
      expect(component.form.controls.conformity.value).toEqual(['rule_b']);
    });
  });

  describe('validation', () => {
    it('should expose a min error id for repartition temperature below the minimum', async () => {
      await createComponent();
      component.form.controls.repartitionTemperature.setValue(-1);
      fixture.detectChanges();
      expect(component.repartitionTemperatureErrorId()).toBe('repartition-temperature-min-error');
    });

    it('should expose a max error id for repartition temperature above the maximum', async () => {
      await createComponent();
      component.form.controls.repartitionTemperature.setValue(9999);
      fixture.detectChanges();
      expect(component.repartitionTemperatureErrorId()).toBe('repartition-temperature-max-error');
    });

    it('should expose a min error id for lateral distance temperature below the minimum', async () => {
      await createComponent();
      component.form.controls.lateralDistanceTemperature.setValue(-1);
      fixture.detectChanges();
      expect(component.lateralDistanceTemperatureErrorId()).toBe('lateral-distance-temperature-min-error');
    });

    it('should expose a maxDecimals error id for repartition temperature with more than two decimals', async () => {
      await createComponent();
      component.form.controls.repartitionTemperature.setValue(1.234);
      fixture.detectChanges();
      expect(component.repartitionTemperatureErrorId()).toBe('repartition-temperature-maxDecimals-error');
    });

    it('should expose a maxDecimals error id for lateral distance temperature with more than two decimals', async () => {
      await createComponent();
      component.form.controls.lateralDistanceTemperature.setValue(1.234);
      fixture.detectChanges();
      expect(component.lateralDistanceTemperatureErrorId()).toBe('lateral-distance-temperature-maxDecimals-error');
    });

    it('should return null error id when the value is valid', async () => {
      await createComponent();
      component.form.controls.repartitionTemperature.setValue(20);
      fixture.detectChanges();
      expect(component.repartitionTemperatureErrorId()).toBeNull();
    });
  });

  describe('canCalculate', () => {
    it('should be true when the form is valid and the obstacle has a single point', async () => {
      await createComponent();
      expect(component.canCalculate()).toBe(true);
    });

    it('should be false when a required field is invalid', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(null);
      fixture.detectChanges();
      expect(component.canCalculate()).toBe(false);
    });

    it('should be false when multiple points exist but none is selected', async () => {
      obstacle = {
        ...defaultObstacle(),
        positions: [
          { x: 1, y: 1, z: 1 },
          { x: 2, y: 2, z: 2 }
        ]
      };
      await createComponent();
      component.form.controls.selectedPoint.setValue(null);
      fixture.detectChanges();
      expect(component.canCalculate()).toBe(false);
    });
  });

  describe('calculate', () => {
    it('should populate a result entry for each selected rule', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(['rule_a', 'rule_b']);
      fixture.detectChanges();

      await component.calculate();

      // Assert on the shape (one entry per selected rule), not the placeholder values,
      // so these tests survive the switch to the real conformity calculation.
      const results = component.conformityResults();
      expect(results).not.toBeNull();
      expect(Object.keys(results ?? {})).toEqual(['rule_a', 'rule_b']);
    });

    it('should send the selected point index to the worker', async () => {
      obstacle = {
        ...defaultObstacle(),
        positions: [
          { x: 1, y: 1, z: 1 },
          { x: 2, y: 2, z: 2 }
        ]
      };
      await createComponent();
      component.form.controls.selectedPoint.setValue(1);
      fixture.detectChanges();
      mockWorkerPython.runTaskWithTimeout.mockClear();

      await component.calculate();

      expect(mockWorkerPython.runTaskWithTimeout).toHaveBeenCalledWith(
        Task.getConformity,
        expect.objectContaining({ pointIndex: 1 }),
        CONFORMITY_TASK_TIMEOUT_MS
      );
    });

    it('should send point index 0 for a single-point obstacle', async () => {
      await createComponent();
      mockWorkerPython.runTaskWithTimeout.mockClear();

      await component.calculate();

      expect(mockWorkerPython.runTaskWithTimeout).toHaveBeenCalledWith(
        Task.getConformity,
        expect.objectContaining({ pointIndex: 0 }),
        CONFORMITY_TASK_TIMEOUT_MS
      );
    });

    it('should not run when canCalculate is false', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(null);
      fixture.detectChanges();

      await component.calculate();
      expect(component.conformityResults()).toBeNull();
    });

    it('should surface a notification and error message when calculation throws', async () => {
      await createComponent();
      const failingDb = TestBed.inject(StorageService) as unknown as { db: { catObstacleDistances: unknown } };
      failingDb.db.catObstacleDistances = {
        where: () => {
          throw new Error('boom');
        }
      };

      await component.calculate();

      expect(component.calculationError()).toBe('boom');
      expect(mockNotification.error).toHaveBeenCalled();
      expect(component.isCalculating()).toBe(false);
    });
  });

  describe('export', () => {
    type PickerFn = NonNullable<typeof globalThis.showSaveFilePicker>;
    const originalPicker = globalThis.showSaveFilePicker;

    afterEach(() => {
      globalThis.showSaveFilePicker = originalPicker;
    });

    const mockPicker = () => {
      const write = vi.fn().mockResolvedValue(undefined);
      const close = vi.fn().mockResolvedValue(undefined);
      const picker = vi.fn().mockResolvedValue({ createWritable: () => Promise.resolve({ write, close }) });
      globalThis.showSaveFilePicker = picker as unknown as PickerFn;
      return { picker, write, close };
    };

    it('should not be exportable before a calculation, then become exportable', async () => {
      await createComponent();
      expect(component.canExport()).toBe(false);

      await component.calculate();

      expect(component.canExport()).toBe(true);
    });

    it('should export only the rules still selected and displayed', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(['rule_a', 'rule_b']);
      await component.calculate();
      component.form.controls.conformity.setValue(['rule_a']);
      const { write } = mockPicker();

      await component.exportConformity();

      const exported = JSON.parse(write.mock.calls[0][0]).distancesConformityCheck[0];
      expect(exported.conformityChecks).toHaveLength(1);
      expect(exported.conformityInput.rules).toHaveLength(1);
    });

    it('should not be exportable once every calculated rule is deselected', async () => {
      await createComponent();
      await component.calculate();
      component.form.controls.conformity.setValue([]);

      expect(component.canExport()).toBe(false);
    });

    it('should notify an error and not open the picker when there are no results', async () => {
      await createComponent();
      const { picker } = mockPicker();

      await component.exportConformity();

      expect(mockNotification.error).toHaveBeenCalledWith('Export failed');
      expect(picker).not.toHaveBeenCalled();
    });

    it('should write the JSON through the file picker using the calculated inputs, not the edited form', async () => {
      await createComponent();
      await component.calculate();
      component.form.controls.windZone.setValue('Z2');
      const { picker, write, close } = mockPicker();

      await component.exportConformity();

      expect(picker).toHaveBeenCalledWith(
        expect.objectContaining({
          suggestedName: expect.stringMatching(
            /^Export Distances de conformité_My obstacle_Section A_\d{4}-\d{2}-\d{2}\.json$/
          )
        })
      );
      const exported = JSON.parse(write.mock.calls[0][0]).distancesConformityCheck[0];
      expect(exported.conformityInput.rules).toEqual(['Rule A']);
      expect(exported.conformityInput.wind.direction).toBe('Z1');
      expect(exported.obstacleData.spot).toBe('Point 1');
      expect(exported.conformityChecks[0].minimumCase).toBeDefined();
      expect(close).toHaveBeenCalled();
    });

    it('should write the same labels and wind options to the PDF report as to the JSON file', async () => {
      await createComponent();
      component.form.controls.windMinus.setValue(true);
      component.form.controls.redZonePresence.setValue(true);
      await component.calculate();
      const { write } = mockPicker();

      await component.exportConformity();
      await component.generateReport();

      const { obstacleData, conformityInput } = JSON.parse(write.mock.calls[0][0]).distancesConformityCheck[0];
      const { obstacle: reported, assumptions } = mockReportService.generateReport.mock.calls[0][0];
      expect([reported.pointLabel, reported.spanLabel, reported.referenceSupportLabel]).toEqual([
        obstacleData.spot,
        obstacleData.span,
        obstacleData.support
      ]);
      expect(conformityInput.wind).toEqual({ direction: 'Z1', inverted: true, redzone: true });
      expect(assumptions).toEqual(expect.objectContaining({ windZone: 'Z1', windMinus: true, redZonePresence: true }));
    });

    it('should export the unit symbols from the common translations', async () => {
      await createComponent();
      await component.calculate();
      const { write } = mockPicker();

      await component.exportConformity();

      const exported = JSON.parse(write.mock.calls[0][0]).distancesConformityCheck[0];
      expect(exported.obstacleData.height.unit).toBe('m');
      const [minimumCase] = exported.conformityChecks[0].minimumCase;
      expect(minimumCase.overhang.temperature.unit).toBe('°C');
      expect(minimumCase.overhang.pressure.unit).toBe('Pa');
    });

    it('should flag the export in progress and ignore a second export until the first one ends', async () => {
      await createComponent();
      await component.calculate();
      const { picker, write } = mockPicker();
      let releaseWrite: () => void = () => undefined;
      write.mockImplementationOnce(() => new Promise<void>((resolve) => (releaseWrite = resolve)));

      const first = component.exportConformity();
      await vi.waitFor(() => expect(write).toHaveBeenCalled());
      expect(component.isExporting()).toBe(true);
      await component.exportConformity();
      expect(picker).toHaveBeenCalledTimes(1);

      releaseWrite();
      await first;

      expect(component.isExporting()).toBe(false);
    });

    it('should release the export flag when saving the file fails', async () => {
      await createComponent();
      await component.calculate();
      globalThis.showSaveFilePicker = undefined;
      const createUrl = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
        throw new Error('boom');
      });

      await expect(component.exportConformity()).rejects.toThrow('boom');
      createUrl.mockRestore();

      expect(component.isExporting()).toBe(false);
    });

    it('should stay silent when the user cancels the picker', async () => {
      await createComponent();
      await component.calculate();
      globalThis.showSaveFilePicker = vi
        .fn()
        .mockRejectedValue(new DOMException('cancelled', 'AbortError')) as unknown as PickerFn;
      const createUrl = vi.spyOn(URL, 'createObjectURL');

      await component.exportConformity();

      expect(mockLogger.error).not.toHaveBeenCalled();
      expect(createUrl).not.toHaveBeenCalled();
    });

    it.each([
      ['the picker is unavailable', false],
      ['the picker fails', true]
    ])('should download a Blob when %s', async (_label, pickerFails) => {
      await createComponent();
      await component.calculate();
      globalThis.showSaveFilePicker = pickerFails
        ? (vi.fn().mockRejectedValue(new Error('boom')) as unknown as PickerFn)
        : undefined;
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

      await component.exportConformity();

      expect(click).toHaveBeenCalled();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
      expect(mockLogger.error).toHaveBeenCalledTimes(pickerFails ? 1 : 0);
    });
  });

  describe('conformity plot rendering', () => {
    it('should render the mock plot data with the selected rules and their colors once the plot div exists', async () => {
      await createComponent();
      vi.spyOn(document, 'getElementById').mockReturnValue(document.createElement('div'));
      component.form.controls.conformity.setValue(['rule_a']);
      fixture.detectChanges();

      await component.calculate();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(mockCreateConformityPlot).toHaveBeenCalledWith(
        document,
        CONFORMITY_PLOT_MOCK,
        expect.objectContaining({ selectedRuleTypes: ['rule_a'], conformityType: 'cable_track' })
      );
    });

    it('should show the plot legend only when the graph is enlarged', async () => {
      await createComponent();
      vi.spyOn(document, 'getElementById').mockReturnValue(document.createElement('div'));
      component.form.controls.conformity.setValue(['rule_a']);
      fixture.detectChanges();
      await component.calculate();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(mockCreateConformityPlot).toHaveBeenLastCalledWith(
        document,
        CONFORMITY_PLOT_MOCK,
        expect.objectContaining({ showLegend: false })
      );

      component.toggleGraphSize();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(mockCreateConformityPlot).toHaveBeenLastCalledWith(
        document,
        CONFORMITY_PLOT_MOCK,
        expect.objectContaining({ showLegend: true })
      );
    });

    it('should not render the plot when the #conformity-plot div is not present in the DOM', async () => {
      await createComponent();
      mockCreateConformityPlot.mockClear();
      vi.spyOn(document, 'getElementById').mockReturnValue(null);

      await component.calculate();
      fixture.detectChanges();
      await fixture.whenStable();

      expect(mockCreateConformityPlot).not.toHaveBeenCalled();
    });

    it('should purge the plot when results are cleared because the modal closes', async () => {
      await createComponent();
      vi.spyOn(document, 'getElementById').mockReturnValue(document.createElement('div'));
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      await component.calculate();
      fixture.detectChanges();
      await fixture.whenStable();
      mockPurgeConformityPlot.mockClear();

      fixture.componentRef.setInput('isOpen', false);
      fixture.detectChanges();

      expect(mockPurgeConformityPlot).toHaveBeenCalledWith(document);
    });

    it('should purge the plot when the component is destroyed', async () => {
      await createComponent();
      mockPurgeConformityPlot.mockClear();

      fixture.destroy();

      expect(mockPurgeConformityPlot).toHaveBeenCalledWith(document);
    });
  });

  describe('graph enlarge toggle', () => {
    it('should toggle the enlarged state and resize the plot on each click', async () => {
      await createComponent();
      mockResizeConformityPlot.mockClear();
      expect(component.isGraphEnlarged()).toBe(false);

      component.toggleGraphSize();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(component.isGraphEnlarged()).toBe(true);
      expect(mockResizeConformityPlot).toHaveBeenCalledWith(document);

      component.toggleGraphSize();
      fixture.detectChanges();
      await fixture.whenStable();
      expect(component.isGraphEnlarged()).toBe(false);
      expect(mockResizeConformityPlot).toHaveBeenCalledTimes(2);
    });

    it('should reset the enlarged state when the modal closes', async () => {
      await createComponent();
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      component.isGraphEnlarged.set(true);

      fixture.componentRef.setInput('isOpen', false);
      fixture.detectChanges();

      expect(component.isGraphEnlarged()).toBe(false);
    });
  });

  describe('getConformityCompliance', () => {
    it('should return null when there are no results for the rule', async () => {
      await createComponent();
      expect(component.getConformityCompliance('rule_a')).toBeNull();
    });
  });

  describe('getValue', () => {
    it('should expose worker border coordinates unchanged and preserve its compliance verdict', async () => {
      await createComponent();
      mockWorkerPython.runTaskWithTimeout.mockResolvedValueOnce({
        result: {
          obstacle: CONFORMITY_PLOT_MOCK.obstacle,
          conformity: CONFORMITY_PLOT_MOCK.conformity,
          results: {
            rule_a: {
              overhangCableAltitude: 27,
              lateralCableAltitude: 30,
              overhangCableLineAxisDistance: 0,
              lateralCableLineAxisDistance: 5,
              overhangDistanceToComply: 3,
              lateralDistanceToComply: 2,
              overhangComplianceAltitude: 24,
              lateralComplianceLineAxisDistance: -7,
              conformityCompliance: false
            }
          }
        },
        error: null
      });

      await component.calculate();

      expect(component.getValue('rule_a', 'overhangComplianceAltitude')).toBe(24);
      expect(component.getValue('rule_a', 'lateralComplianceLineAxisDistance')).toBe(-7);
      expect(component.getConformityCompliance('rule_a')).toBe(false);
    });

    it('should return null for a null key', async () => {
      await createComponent();
      await component.calculate();
      expect(component.getValue('rule_a', null)).toBeNull();
    });

    it('should return null when the rule has no result', async () => {
      await createComponent();
      expect(component.getValue('unknown', 'overhangCableAltitude')).toBeNull();
    });
  });

  describe('saveConformityData', () => {
    it('should forward the current form values to the form service', async () => {
      await createComponent();
      component.form.controls.windZone.setValue('Z2');
      component.form.controls.conformity.setValue(['rule_b']);
      fixture.detectChanges();

      await component.saveConformityData();

      expect(mockFormService.saveConformityData).toHaveBeenCalledWith(
        'o1',
        expect.objectContaining({ windZone: 'Z2', conformity: ['rule_b'], windMinus: false, redZonePresence: false })
      );
    });

    it('should not save when canCalculate is false', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(null);
      fixture.detectChanges();

      await component.saveConformityData();
      expect(mockFormService.saveConformityData).not.toHaveBeenCalled();
    });

    it('should not save when there is no obstacle uuid', async () => {
      await createComponent();
      mockFormService.form.value.uuid = null;

      await component.saveConformityData();
      expect(mockFormService.saveConformityData).not.toHaveBeenCalled();
    });
  });

  describe('results rendering', () => {
    it('should not render the results section before calculation', async () => {
      await createComponent();
      expect(fixture.nativeElement.querySelector('.results')).toBeNull();
    });

    it('should render the results table with a compliance cell after calculation', async () => {
      await createComponent();
      await component.calculate();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.results')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.results__table')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.compliance')).toBeTruthy();
    });

    it('should hide compliance border rows for the cable-track conformity type', async () => {
      await createComponent();
      await component.calculate();
      fixture.detectChanges();

      const tableText = fixture.nativeElement.querySelector('.results__table')?.textContent ?? '';
      expect(component.commonRows.map((row) => row.label)).toEqual([
        'Cable altitude',
        'Cable line axis distance',
        'Distance to comply'
      ]);
      expect(tableText).not.toContain('Compliance altitude');
      expect(tableText).not.toContain('Compliance line axis distance');
    });

    it('should keep compliance border rows for the vegetation conformity type', async () => {
      dbData.configurations = [{ obstacle_type: 'House', red_zone: false, conformity: 'vegetation' }];
      await createComponent();
      await component.calculate();
      fixture.detectChanges();

      const tableText = fixture.nativeElement.querySelector('.results__table')?.textContent ?? '';
      expect(tableText).toContain('Compliance altitude');
      expect(tableText).toContain('Compliance line axis distance');
    });

    it('should only hide the compliance line axis distance row for the overhang conformity type', async () => {
      dbData.configurations = [{ obstacle_type: 'House', red_zone: false, conformity: 'overhang' }];
      await createComponent();
      await component.calculate();
      fixture.detectChanges();

      const tableText = fixture.nativeElement.querySelector('.results__table')?.textContent ?? '';
      expect(tableText).toContain('Compliance altitude');
      expect(tableText).not.toContain('Compliance line axis distance');
    });
  });

  describe('help dialog', () => {
    const getHelpButton = () =>
      fixture.nativeElement.querySelector('[data-testid="conformity-help-open-btn"]') as HTMLButtonElement | null;
    const getHelpImage = () =>
      document.body.querySelector('[data-testid="conformity-help-image"]') as HTMLImageElement | null;

    async function calculateWithType(conformity: string | null): Promise<void> {
      dbData.configurations = [{ obstacle_type: 'House', red_zone: false, conformity }];
      await createComponent();
      await component.calculate();
      fixture.detectChanges();
    }

    async function openHelp(): Promise<void> {
      getHelpButton()!.click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }

    it.each(['cable_track', 'vegetation'])('should show the translated "?" button for %s', async (conformity) => {
      await calculateWithType(conformity);

      expect(getHelpButton()).toBeTruthy();
      expect(getHelpButton()?.getAttribute('aria-label')).toBe('open conformity distances help');
    });

    it('should show the diagram title in a tooltip when hovering the "?" button', async () => {
      await calculateWithType('vegetation');

      getHelpButton()!.dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();

      expect(document.body.querySelector('.p-tooltip')?.textContent).toContain(
        'Distances of conformity to an obstacle'
      );
    });

    it('should not show the "?" button for overhang', async () => {
      await calculateWithType('overhang');

      expect(fixture.nativeElement.querySelector('.results')).toBeTruthy();
      expect(getHelpButton()).toBeNull();
    });

    // A missing type blocks the calculation, so no results frame (hence no button) is rendered.
    it('should not offer the help when the conformity type is absent', async () => {
      await calculateWithType(null);

      expect(component.showHelp()).toBe(false);
      expect(getHelpButton()).toBeNull();
    });

    it('should keep the dialog closed until the "?" button is clicked, then open it with the diagram', async () => {
      await calculateWithType('vegetation');
      expect(component.isHelpOpen()).toBe(false);
      expect(getHelpImage()).toBeNull();

      await openHelp();

      expect(component.isHelpOpen()).toBe(true);
      expect(getHelpImage()?.alt).toBe('Conformity distances diagram');
    });

    it('should name the dialog after its visible title', async () => {
      await calculateWithType('vegetation');
      await openHelp();

      const labelledBy = getHelpImage()?.closest('[role="dialog"]')?.getAttribute('aria-labelledby');

      expect(labelledBy).toBeTruthy();
      expect(document.getElementById(labelledBy!)?.textContent).toContain('Distances of conformity to an obstacle');
    });

    it('should show the English diagram, then the French one when the language becomes fr', async () => {
      await calculateWithType('cable_track');
      await openHelp();
      expect(getHelpImage()?.getAttribute('src')).toBe('img/conformity-distances-help-en.svg');

      TestBed.inject(TranslocoService).setActiveLang('fr');
      fixture.detectChanges();

      expect(getHelpImage()?.getAttribute('src')).toBe('img/conformity-distances-help-fr.svg');
    });

    it('should close the help when the conformity modal closes', async () => {
      await createComponent();
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      component.isHelpOpen.set(true);

      fixture.componentRef.setInput('isOpen', false);
      fixture.detectChanges();

      expect(component.isHelpOpen()).toBe(false);
    });
  });

  describe('default obstacle point', () => {
    const twoPoints = [
      { x: 1, y: 1, z: 1 },
      { x: 2, y: 2, z: 2 }
    ];

    async function openWithActivePoint(
      activeIndex: number | null,
      selectedMeasureUuid: string | null = obstacle.uuid
    ): Promise<void> {
      await createComponent();
      const obstaclesService = TestBed.inject(ObstaclesService);
      obstaclesService.selectedMeasureUuid.set(selectedMeasureUuid);
      obstaclesService.activePointIndex.set(activeIndex);
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      await fixture.whenStable();
    }

    async function reopenWithActivePoint(activeIndex: number | null): Promise<void> {
      TestBed.inject(ObstaclesService).activePointIndex.set(activeIndex);
      fixture.componentRef.setInput('isOpen', false);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      await fixture.whenStable();
    }

    it('should preselect the point selected in the obstacle tab when opening', async () => {
      obstacle = { ...defaultObstacle(), positions: twoPoints };
      await openWithActivePoint(1);

      expect(component.form.controls.selectedPoint.value).toBe(1);
    });

    it('should keep the saved point over the obstacle tab selection', async () => {
      obstacle = {
        ...defaultObstacle(),
        positions: twoPoints,
        conformityData: {
          selectedPoint: 0,
          windZone: 'Z1',
          windMinus: false,
          redZonePresence: false,
          repartitionTemperature: 15,
          lateralDistanceTemperature: 5,
          conformity: ['rule_a']
        }
      };
      await openWithActivePoint(1);

      expect(component.form.controls.selectedPoint.value).toBe(0);
    });

    it.each([null, 5])('should leave the point empty for the obstacle tab selection %s', async (activeIndex) => {
      obstacle = { ...defaultObstacle(), positions: twoPoints };
      await openWithActivePoint(activeIndex);

      expect(component.form.controls.selectedPoint.value).toBeNull();
    });

    it('should ignore the active index when the selected measure is another obstacle or a floor', async () => {
      obstacle = { ...defaultObstacle(), positions: twoPoints };
      await openWithActivePoint(1, 'floor-1');

      expect(component.form.controls.selectedPoint.value).toBeNull();
    });

    it.each([null, 5])('should clear a stale point when reopening with the active index %s', async (activeIndex) => {
      obstacle = { ...defaultObstacle(), positions: twoPoints };
      await openWithActivePoint(1);
      expect(component.form.controls.selectedPoint.value).toBe(1);

      await reopenWithActivePoint(activeIndex);

      expect(component.form.controls.selectedPoint.value).toBeNull();
      expect(component.canCalculate()).toBe(false);
    });

    it('should not preselect a point for a single-point obstacle', async () => {
      await openWithActivePoint(0);

      expect(component.form.controls.selectedPoint.value).toBeNull();
    });
  });

  describe('report', () => {
    it('should report the calculated inputs and the rules still selected, not the edited form', async () => {
      await createComponent();
      component.form.controls.conformity.setValue(['rule_a', 'rule_b']);
      await component.calculate();
      component.form.controls.windZone.setValue('Z2');
      component.form.controls.repartitionTemperature.setValue(99);
      component.form.controls.conformity.setValue(['rule_a']);

      await component.generateReport();

      expect(mockReportService.generateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          conformityType: 'cable_track',
          rules: [{ value: 'rule_a', label: 'Rule A' }],
          plot: { obstacle: CONFORMITY_PLOT_MOCK.obstacle, conformity: CONFORMITY_PLOT_MOCK.conformity },
          obstacle: expect.objectContaining({
            name: 'My obstacle',
            typeName: 'Dwelling house',
            pointLabel: 'Point 1',
            spanLabel: 'Span 1',
            distanceToRefSupport: 1,
            distanceToLineAxis: CONFORMITY_PLOT_MOCK.obstacle.points[0].x,
            altitude: CONFORMITY_PLOT_MOCK.obstacle.points[0].y
          }),
          assumptions: expect.objectContaining({
            voltage: '400 kV',
            windZone: 'Z1',
            repartitionTemperature: 15,
            lateralDistanceTemperature: 65
          })
        })
      );
    });

    it('should report the calculated altitude, not the entered one, for a relative altitude type', async () => {
      obstacle = { ...defaultObstacle(), altitudeType: 'relative' };
      await createComponent();
      await component.calculate();

      await component.generateReport();

      const reported = mockReportService.generateReport.mock.calls[0][0].obstacle;
      expect(reported.altitude).toBe(CONFORMITY_PLOT_MOCK.obstacle.points[0].y);
      expect(reported.altitude).not.toBe(obstacle.positions[0].z);
    });

    it('should notify an error and generate nothing when there are no results', async () => {
      await createComponent();

      await component.generateReport();

      expect(mockNotification.error).toHaveBeenCalled();
      expect(mockReportService.generateReport).not.toHaveBeenCalled();
    });

    it('should flag the generation in progress and ignore a second one until the first ends', async () => {
      await createComponent();
      await component.calculate();
      let release: () => void = () => undefined;
      mockReportService.generateReport.mockImplementationOnce(
        () => new Promise<void>((resolve) => (release = resolve))
      );

      const first = component.generateReport();
      await component.generateReport();
      expect(component.isGeneratingReport()).toBe(true);
      await vi.waitFor(() => expect(mockReportService.generateReport).toHaveBeenCalled());
      release();
      await first;

      expect(mockReportService.generateReport).toHaveBeenCalledTimes(1);
      expect(component.isGeneratingReport()).toBe(false);
    });
  });

  describe('isOpen auto-calculate and reset', () => {
    it('should auto-calculate saved conformity when the modal opens', async () => {
      obstacle = {
        ...defaultObstacle(),
        conformityData: {
          selectedPoint: null,
          windZone: 'Z1',
          windMinus: false,
          redZonePresence: false,
          repartitionTemperature: 15,
          lateralDistanceTemperature: 5,
          conformity: ['rule_a']
        }
      };
      await createComponent();
      expect(component.conformityResults()).toBeNull();

      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      await fixture.whenStable();

      // The auto-calculate effect kicks off calculate(), whose async db/worker chain resolves
      // over several microtask + change-detection cycles.
      for (let i = 0; i < 3; i++) {
        fixture.detectChanges();
        await fixture.whenStable();
      }

      expect(component.conformityResults()).not.toBeNull();
    });

    it('should clear results when the modal closes', async () => {
      await createComponent();
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      await component.calculate();
      expect(component.conformityResults()).not.toBeNull();

      fixture.componentRef.setInput('isOpen', false);
      fixture.detectChanges();
      expect(component.conformityResults()).toBeNull();
    });

    it('should drop a calculation that resolves after the modal closed', async () => {
      await createComponent();
      fixture.componentRef.setInput('isOpen', true);
      fixture.detectChanges();
      const original = mockWorkerPython.runTaskWithTimeout.getMockImplementation() as
        ((...args: unknown[]) => unknown) | undefined;
      let release: (() => void) | null = null;
      mockWorkerPython.runTaskWithTimeout.mockImplementationOnce(
        (...args: unknown[]) =>
          new Promise((resolve) => {
            release = () => resolve(original?.(...args));
          })
      );

      const pending = component.calculate();
      await vi.waitFor(() => expect(release).not.toBeNull());
      expect(component.isCalculating()).toBe(true);
      fixture.componentRef.setInput('isOpen', false);
      fixture.detectChanges();
      expect(component.isCalculating()).toBe(false);
      (release as unknown as () => void)();
      await pending;

      expect(component.conformityResults()).toBeNull();
      expect(component.canExport()).toBe(false);
    });
  });
});
