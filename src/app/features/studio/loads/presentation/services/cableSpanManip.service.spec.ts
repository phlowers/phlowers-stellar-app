/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CableSpanManipService } from './cableSpanManip.service';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { StudiesService } from '@services/studies/studies.service';
import { CableSpanManipulation, Section } from '@shared/domain';
import { Study } from '@shared/domain/models/study.model';
import { StudyEntity } from '@infrastructure/database';

function createSignalMock<T>(initialValue: T) {
  let value = initialValue;
  const fn = vi.fn(() => value) as vi.Mock & { set: vi.Mock };
  fn.set = vi.fn((v: T) => {
    value = v;
  });
  return fn;
}

const mockManip: CableSpanManipulation = {
  uuid: 'manip-uuid-1',
  spanUuid: 'support-uuid-1',
  chargeUuid: 'charge-uuid-1',
  referenceSupport: 'LEFT',
  distanceToRefSupport: 5,
  cableManipType: 'with_a_crane',
  cableManipMethod: 'clamp',
  longitudinalDistance: 10,
  lateralDistance: 0,
  altitude: 100,
  anchoring: 'with_sling',
  chainName: null,
  chainLength: null,
  chainWeight: null,
  chainSurface: null,
  counterWeight: null,
  slingLength: 5
};

const mockSectionBase: Section = {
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
  cables_amount: 1,
  optical_fibers_amount: 0,
  spans_amount: 1,
  begin_span_name: 'S1',
  last_span_name: 'S2',
  first_support_number: 1,
  last_support_number: 2,
  first_attachment_set: 'Set1',
  last_attachment_set: 'Set2',
  regional_team_id: undefined,
  maintenance_team_id: undefined,
  maintenance_center_id: undefined,
  link_idr: undefined,
  link_adr: undefined,
  lit_idr: undefined,
  lit_adr: undefined,
  branch_adr: undefined,
  branch_idr: undefined,
  voltage_idr: undefined,
  voltage_adr: undefined,
  cm_designation: undefined,
  gmr_designation: undefined,
  eel_designation: undefined,
  comment: undefined,
  supports_comment: undefined,
  supports: [{ uuid: 'support-uuid-1' } as Section['supports'][0]],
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

const mockStudy: StudyEntity = {
  uuid: 'study-uuid-1',
  author_email: 'test@test.com',
  title: 'Test Study',
  description: '',
  shareable: false,
  created_at_offline: '2025-01-01T00:00:00.000Z',
  updated_at_offline: '2025-01-01T00:00:00.000Z',
  saved: true,
  sections: [mockSectionBase]
};

describe('CableSpanManipService', () => {
  let service: CableSpanManipService;
  let mockPlotService: vi.Mocked<PlotService>;
  let mockPlotSpanService: vi.Mocked<PlotSpanService>;
  let mockStudiesService: vi.Mocked<StudiesService>;

  beforeEach(() => {
    mockPlotService = {
      study: createSignalMock<Study | null>({ uuid: 'study-uuid-1' } as Study),
      loading: createSignalMock(false),
      litData: createSignalMock(null),
      baseLitData: createSignalMock(null),
      error: createSignalMock(null)
    } as unknown as vi.Mocked<PlotService>;

    mockPlotSpanService = {
      section: createSignalMock<Section | null>(mockSectionBase)
    } as unknown as vi.Mocked<PlotSpanService>;

    mockStudiesService = {
      getStudy: vi.fn().mockResolvedValue(mockStudy),
      updateStudy: vi.fn().mockResolvedValue(undefined)
    } as unknown as vi.Mocked<StudiesService>;

    TestBed.configureTestingModule({
      providers: [
        CableSpanManipService,
        { provide: PlotService, useValue: mockPlotService },
        { provide: PlotSpanService, useValue: mockPlotSpanService },
        { provide: StudiesService, useValue: mockStudiesService }
      ]
    });

    service = TestBed.inject(CableSpanManipService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ---------------------------------------------------------------------------
  // span pre-selection
  // ---------------------------------------------------------------------------
  describe('span pre-selection', () => {
    it('should have no span selected initially', () => {
      expect(service.selectedSpanUuid()).toBeNull();
    });

    it('should clear the selection so the same span can be selected again', () => {
      service.selectSpan('support-uuid-1');
      expect(service.selectedSpanUuid()).toBe('support-uuid-1');

      service.clearSelectedSpan();
      expect(service.selectedSpanUuid()).toBeNull();

      service.selectSpan('support-uuid-1');
      expect(service.selectedSpanUuid()).toBe('support-uuid-1');
    });
  });

  // ---------------------------------------------------------------------------
  // clearPersistedFormData()
  // ---------------------------------------------------------------------------
  describe('clearPersistedFormData()', () => {
    it('should not throw for any span uuid', () => {
      expect(() => service.clearPersistedFormData('any-uuid')).not.toThrow();
    });
  });

  // ---------------------------------------------------------------------------
  // save()
  // ---------------------------------------------------------------------------
  describe('save()', () => {
    it('should return early when studyUuid is missing', async () => {
      mockPlotService.study.mockReturnValue(null);

      await service.save({ ...mockManip });

      expect(mockStudiesService.getStudy).not.toHaveBeenCalled();
    });

    it('should return early when sectionUuid is missing', async () => {
      mockPlotSpanService.section.mockReturnValue(null);

      await service.save({ ...mockManip });

      expect(mockStudiesService.getStudy).not.toHaveBeenCalled();
    });

    it('should return early when study is not found', async () => {
      mockStudiesService.getStudy.mockResolvedValue(undefined);

      await service.save({ ...mockManip });

      expect(mockStudiesService.updateStudy).not.toHaveBeenCalled();
    });

    it('should add a new manipulation and call updateStudy', async () => {
      const { uuid: _uuid, ...manip } = mockManip;

      await service.save(manip);

      expect(mockStudiesService.updateStudy).toHaveBeenCalled();
      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations).toHaveLength(1);
      expect(section?.cable_span_manipulations[0].spanUuid).toBe('support-uuid-1');
    });

    it('should generate a uuid when none is provided', async () => {
      const { uuid: _uuid, ...manip } = mockManip;

      await service.save(manip);

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations[0].uuid).toBeTruthy();
    });

    it('should set selected_cable_span_manipulation_uuid after save', async () => {
      const { uuid: _uuid, ...manip } = mockManip;

      await service.save(manip);

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.selected_cable_span_manipulation_uuid).toBeTruthy();
    });

    it('should update an existing manipulation when (spanUuid, chargeUuid) pair already exists', async () => {
      const existingUuid = 'existing-manip-uuid';
      const studyWithManip: StudyEntity = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [{ ...mockManip, uuid: existingUuid }]
          }
        ]
      };
      mockStudiesService.getStudy.mockResolvedValue(studyWithManip);

      await service.save({ ...mockManip, slingLength: 42 });

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations).toHaveLength(1);
      expect(section?.cable_span_manipulations[0].uuid).toBe(existingUuid);
      expect(section?.cable_span_manipulations[0].slingLength).toBe(42);
    });

    it('should keep each (spanUuid, chargeUuid) pair independent', async () => {
      const existingUuid = 'existing-manip-uuid';
      const studyWithManip: StudyEntity = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [{ ...mockManip, uuid: existingUuid }]
          }
        ]
      };
      mockStudiesService.getStudy.mockResolvedValue(studyWithManip);

      // Save for a different charge case — must not overwrite the existing one.
      await service.save({ ...mockManip, chargeUuid: 'charge-uuid-2' });

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations).toHaveLength(2);
    });

    it('should preserve the uuid when provided and no existing manipulation exists for the span', async () => {
      const providedUuid = 'provided-uuid';

      await service.save({ ...mockManip, uuid: providedUuid, spanUuid: 'new-span-uuid' });

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations[0].uuid).toBe(providedUuid);
    });

    it('should prepend the new manipulation to the existing list', async () => {
      const existingManip: CableSpanManipulation = { ...mockManip, uuid: 'other-uuid', spanUuid: 'other-span' };
      const studyWithManip: StudyEntity = {
        ...mockStudy,
        sections: [{ ...mockSectionBase, cable_span_manipulations: [existingManip] }]
      };
      mockStudiesService.getStudy.mockResolvedValue(studyWithManip);

      await service.save({ ...mockManip, spanUuid: 'new-span', uuid: 'new-uuid' });

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations).toHaveLength(2);
      expect(section?.cable_span_manipulations[0].spanUuid).toBe('new-span');
    });
  });

  // ---------------------------------------------------------------------------
  // delete()
  // ---------------------------------------------------------------------------
  describe('delete()', () => {
    it('should return early when studyUuid is missing', async () => {
      mockPlotService.study.mockReturnValue(null);

      await service.delete('some-uuid');

      expect(mockStudiesService.getStudy).not.toHaveBeenCalled();
    });

    it('should return early when sectionUuid is missing', async () => {
      mockPlotSpanService.section.mockReturnValue(null);

      await service.delete('some-uuid');

      expect(mockStudiesService.getStudy).not.toHaveBeenCalled();
    });

    it('should return early when study is not found', async () => {
      mockStudiesService.getStudy.mockResolvedValue(undefined);

      await service.delete('some-uuid');

      expect(mockStudiesService.updateStudy).not.toHaveBeenCalled();
    });

    it('should remove the manipulation from section and call updateStudy', async () => {
      const uuid = 'manip-to-delete';
      const studyWithManip: StudyEntity = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [{ ...mockManip, uuid }],
            selected_cable_span_manipulation_uuid: uuid
          }
        ]
      };
      mockStudiesService.getStudy.mockResolvedValue(studyWithManip);

      await service.delete(uuid);

      expect(mockStudiesService.updateStudy).toHaveBeenCalled();
      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations).toHaveLength(0);
    });

    it('should clear selected_cable_span_manipulation_uuid when the deleted one was selected', async () => {
      const uuid = 'manip-to-delete';
      const studyWithManip: StudyEntity = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [{ ...mockManip, uuid }],
            selected_cable_span_manipulation_uuid: uuid
          }
        ]
      };
      mockStudiesService.getStudy.mockResolvedValue(studyWithManip);

      await service.delete(uuid);

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.selected_cable_span_manipulation_uuid).toBeNull();
    });

    it('should select the first remaining manipulation when the deleted one was selected', async () => {
      const uuid = 'manip-to-delete';
      const otherId = 'other-manip';
      const studyWithManip: StudyEntity = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [
              { ...mockManip, uuid },
              { ...mockManip, uuid: otherId, spanUuid: 'other-span' }
            ],
            selected_cable_span_manipulation_uuid: uuid
          }
        ]
      };
      mockStudiesService.getStudy.mockResolvedValue(studyWithManip);

      await service.delete(uuid);

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.selected_cable_span_manipulation_uuid).toBe(otherId);
    });

    it('should not change selection when deleted uuid was not selected', async () => {
      const uuid = 'manip-to-delete';
      const selectedId = 'selected-manip';
      const studyWithManip: StudyEntity = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [
              { ...mockManip, uuid, spanUuid: 'span-to-delete' },
              { ...mockManip, uuid: selectedId, spanUuid: 'selected-span' }
            ],
            selected_cable_span_manipulation_uuid: selectedId
          }
        ]
      };
      mockStudiesService.getStudy.mockResolvedValue(studyWithManip);

      await service.delete(uuid);

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.selected_cable_span_manipulation_uuid).toBe(selectedId);
    });

    it('AC3: should also remove the copy saved with its load case, keeping other spans and load cases', async () => {
      const removed = { ...mockManip, uuid: 'manip-to-delete', spanUuid: 'span-a', chargeUuid: 'charge-a' };
      const studyWithCharges = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [removed],
            charges: [
              {
                uuid: 'charge-a',
                data: {
                  spanManipParams: [
                    { ...removed, uuid: 'copy-with-other-uuid' },
                    { ...removed, uuid: 'other-span', spanUuid: 'span-b' }
                  ]
                }
              },
              {
                uuid: 'charge-b',
                data: { spanManipParams: [{ ...removed, uuid: 'other-charge', chargeUuid: 'charge-b' }] }
              }
            ]
          }
        ]
      } as unknown as StudyEntity;
      mockStudiesService.getStudy.mockResolvedValue(studyWithCharges);

      await service.delete('manip-to-delete');

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations).toEqual([]);
      expect(section?.charges[0].data.spanManipParams.map((m) => m.uuid)).toEqual(['other-span']);
      expect(section?.charges[1].data.spanManipParams.map((m) => m.uuid)).toEqual(['other-charge']);
    });

    it('should still delete the manipulation when its load case is missing or saved no spanManipParams', async () => {
      const removed = { ...mockManip, uuid: 'manip-to-delete', spanUuid: 'span-a', chargeUuid: 'charge-a' };
      const studyWithCharges = {
        ...mockStudy,
        sections: [
          {
            ...mockSectionBase,
            cable_span_manipulations: [removed],
            charges: [{ uuid: 'charge-a', data: {} }]
          }
        ]
      } as unknown as StudyEntity;
      mockStudiesService.getStudy.mockResolvedValue(studyWithCharges);

      await service.delete('manip-to-delete');

      const updatedStudy = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      const section = updatedStudy.sections.find((s) => s?.uuid === 'section-uuid-1');
      expect(section?.cable_span_manipulations).toEqual([]);
      expect(section?.charges[0].data.spanManipParams).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // saved load case parameters
  // ---------------------------------------------------------------------------
  describe('manipulations saved with the load case', () => {
    const buildManip = (uuid: string, spanUuid: string, chargeUuid: string): CableSpanManipulation => ({
      ...mockManip,
      uuid,
      spanUuid,
      chargeUuid
    });
    const buildCharge = (uuid: string, spanManipParams: CableSpanManipulation[]) =>
      ({ uuid, data: { spanManipParams } }) as unknown as Section['charges'][0];
    const storeSection = (section: Partial<Section>) =>
      mockStudiesService.getStudy.mockResolvedValue({ ...mockStudy, sections: [{ ...mockSectionBase, ...section }] });
    const updatedSection = () => {
      const updated = mockStudiesService.updateStudy.mock.calls[0][0] as StudyEntity;
      return updated.sections.find((s) => s?.uuid === 'section-uuid-1');
    };

    describe('delete()', () => {
      it('should also remove the copy saved with the load case, even under another uuid', async () => {
        storeSection({
          charges: [buildCharge('charge-uuid-1', [buildManip('charge-copy', 'support-uuid-1', 'charge-uuid-1')])],
          cable_span_manipulations: [buildManip('section-copy', 'support-uuid-1', 'charge-uuid-1')]
        });

        await service.delete('section-copy');

        expect(updatedSection()?.cable_span_manipulations).toEqual([]);
        expect(updatedSection()?.charges[0].data.spanManipParams).toEqual([]);
      });

      it('should keep the other spans and the other load cases saved parameters', async () => {
        const otherSpan = buildManip('other-span', 'support-uuid-2', 'charge-uuid-1');
        const otherCharge = buildManip('other-charge', 'support-uuid-1', 'charge-uuid-2');
        storeSection({
          charges: [
            buildCharge('charge-uuid-1', [buildManip('charge-copy', 'support-uuid-1', 'charge-uuid-1'), otherSpan]),
            buildCharge('charge-uuid-2', [otherCharge])
          ],
          cable_span_manipulations: [buildManip('section-copy', 'support-uuid-1', 'charge-uuid-1')]
        });

        await service.delete('section-copy');

        expect(updatedSection()?.charges[0].data.spanManipParams).toEqual([otherSpan]);
        expect(updatedSection()?.charges[1].data.spanManipParams).toEqual([otherCharge]);
      });

      it('should remove the selected load case copy of a manipulation saved without a load case', async () => {
        const legacy = { ...mockManip, uuid: 'legacy', chargeUuid: undefined } as unknown as CableSpanManipulation;
        storeSection({
          selected_charge_uuid: 'charge-uuid-1',
          charges: [buildCharge('charge-uuid-1', [buildManip('charge-copy', 'support-uuid-1', 'charge-uuid-1')])],
          cable_span_manipulations: [legacy]
        });

        await service.delete('legacy');

        expect(updatedSection()?.charges[0].data.spanManipParams).toEqual([]);
      });
    });

    describe('save()', () => {
      it('should drop the copy saved with the load case, which would win over the saved manipulation', async () => {
        const otherSpan = buildManip('other-span', 'support-uuid-2', 'charge-uuid-1');
        const otherCharge = buildManip('other-charge', 'support-uuid-1', 'charge-uuid-2');
        storeSection({
          charges: [
            buildCharge('charge-uuid-1', [buildManip('charge-copy', 'support-uuid-1', 'charge-uuid-1'), otherSpan]),
            buildCharge('charge-uuid-2', [otherCharge])
          ]
        });

        await service.save({ ...mockManip, altitude: 195 });

        expect(updatedSection()?.cable_span_manipulations[0].altitude).toBe(195);
        expect(updatedSection()?.charges[0].data.spanManipParams).toEqual([otherSpan]);
        expect(updatedSection()?.charges[1].data.spanManipParams).toEqual([otherCharge]);
      });
    });

    describe('deleteFromCharge()', () => {
      it('should remove the manipulation of the pair from the load case and save the study', async () => {
        const otherSpan = buildManip('other-span', 'support-uuid-2', 'charge-uuid-1');
        storeSection({
          charges: [
            buildCharge('charge-uuid-1', [buildManip('charge-copy', 'support-uuid-1', 'charge-uuid-1'), otherSpan])
          ]
        });

        const removed = await service.deleteFromCharge('support-uuid-1', 'charge-uuid-1');

        expect(removed).toBe(true);
        expect(updatedSection()?.charges[0].data.spanManipParams).toEqual([otherSpan]);
      });

      it('should not save the study when the load case has no manipulation for the pair', async () => {
        storeSection({ charges: [buildCharge('charge-uuid-1', [])] });

        const removed = await service.deleteFromCharge('support-uuid-1', 'charge-uuid-1');

        expect(removed).toBe(false);
        expect(mockStudiesService.updateStudy).not.toHaveBeenCalled();
      });
    });
  });

  // ---------------------------------------------------------------------------
  // reloadSection()
  // ---------------------------------------------------------------------------
  describe('reloadSection()', () => {
    it('should return early when studyUuid is missing', async () => {
      mockPlotService.study.mockReturnValue(null);

      await service.reloadSection();

      expect(mockStudiesService.getStudy).not.toHaveBeenCalled();
    });

    it('should return early when sectionUuid is missing', async () => {
      mockPlotSpanService.section.mockReturnValue(null);

      await service.reloadSection();

      expect(mockStudiesService.getStudy).not.toHaveBeenCalled();
    });

    it('should update spanService.section with the reloaded section', async () => {
      await service.reloadSection();

      expect(mockPlotSpanService.section.set).toHaveBeenCalledWith(mockSectionBase);
    });

    it('should not update section when study is not found', async () => {
      mockStudiesService.getStudy.mockResolvedValue(undefined);

      await service.reloadSection();

      expect(mockPlotSpanService.section.set).not.toHaveBeenCalled();
    });
  });
});
