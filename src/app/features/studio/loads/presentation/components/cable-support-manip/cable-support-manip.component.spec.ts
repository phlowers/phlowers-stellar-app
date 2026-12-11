/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { vi } from 'vitest';
import { signal } from '@angular/core';
import { CableSupportManipComponent } from './cable-support-manip.component';
import { CABLE_SUPPORT_MANIP_BOUNDS } from './cable-support-manip.constantes';
import { PlotService } from '@services/plot/plot.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { CableSupportManipService } from '../../services/cableSupportManip.service';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { NotificationService } from '@services/notification/notification.service';
import { Section } from '@shared/domain';
import { ChargeData } from '@shared/domain/models/charge.model';
import { LoadFormsService } from '../../services/loadForms.service';
import { fakeFailedSaveLoadCase, fakeSaveLoadCase } from '@features/studio/loads/presentation/services/load-forms.mock';
import { SaveLoadCaseOptions } from '@features/studio/loads/presentation/services/load-forms.interfaces';
import { CABLE_SUPPORT_MANIP_DEFAULTS } from './cable-support-manip.interfaces';

const mockSection: Partial<Section> = {
  uuid: 'section-uuid-1',
  supports: [
    { uuid: 'support-uuid-1', number: 'PA1' } as Section['supports'][0],
    { uuid: 'support-uuid-2', number: 'PA2' } as Section['supports'][0]
  ],
  cable_support_manipulations: [],
  selected_cable_support_manipulation_uuid: null,
  selected_charge_uuid: 'charge-uuid-1',
  start_azimuth: null
};

describe('CableSupportManipComponent', () => {
  let component: CableSupportManipComponent;
  let fixture: ComponentFixture<CableSupportManipComponent>;
  let mockPlotService: vi.Mocked<PlotService>;
  let mockPlotSpanService: vi.Mocked<PlotSpanService>;
  let mockCableSupportManipService: vi.Mocked<CableSupportManipService>;
  let mockNotificationService: { success: vi.Mock; error: vi.Mock };
  let mockLoadFormsService: vi.Mocked<LoadFormsService>;

  const getByTestId = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    mockPlotService = {
      loading: signal(false),
      plotOptionsChange: vi.fn()
    } as unknown as vi.Mocked<PlotService>;

    mockPlotSpanService = {
      section: signal<Partial<Section> | null>(mockSection)
    } as unknown as vi.Mocked<PlotSpanService>;

    const selectedSupportUuid = signal<string | null>(null);
    mockCableSupportManipService = {
      save: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
      deleteFromCharge: vi.fn().mockResolvedValue(false),
      reloadSection: vi.fn().mockResolvedValue(undefined),
      selectedSupportUuid,
      clearSelectedSupport: vi.fn(() => selectedSupportUuid.set(null))
    } as unknown as vi.Mocked<CableSupportManipService>;

    mockNotificationService = {
      success: vi.fn(),
      error: vi.fn()
    };

    mockLoadFormsService = {
      calculateLoad: vi.fn().mockResolvedValue(undefined),
      restoredLoadCase: signal(0),
      calculationError: signal(null),
      saveTemporaryLoadDataInSection: vi.fn(fakeSaveLoadCase(mockPlotService))
    } as unknown as vi.Mocked<LoadFormsService>;

    await TestBed.configureTestingModule({
      imports: [
        CableSupportManipComponent,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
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
        { provide: CableSupportManipService, useValue: mockCableSupportManipService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: LoadFormsService, useValue: mockLoadFormsService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CableSupportManipComponent);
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
  // supportsOptions computed
  // ---------------------------------------------------------------------------
  describe('supportsOptions computed', () => {
    it('should return select options from current section supports', () => {
      const options = component.supportsOptions();
      expect(options).toHaveLength(2);
      expect(options[0]).toEqual({ label: 'PA1', value: 'support-uuid-1' });
      expect(options[1]).toEqual({ label: 'PA2', value: 'support-uuid-2' });
    });

    it('should return empty array when section has no supports', () => {
      mockPlotSpanService.section.set({ ...mockSection, supports: [] } as unknown as Section);
      expect(component.supportsOptions()).toHaveLength(0);
    });

    it('should return empty array when section is null', () => {
      mockPlotSpanService.section.set(null);
      expect(component.supportsOptions()).toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — button states
  // ---------------------------------------------------------------------------
  describe('HTML rendering - button states', () => {
    it('should disable zoom button when no support is selected', () => {
      component.form.controls.support.setValue(null);
      fixture.detectChanges();
      const btn = getByTestId('cable-support-manip-zoom') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('should enable zoom button when a support is selected and not loading', () => {
      component.form.controls.support.setValue('support-uuid-1');
      component.isLoading.set(false);
      fixture.detectChanges();
      const btn = getByTestId('cable-support-manip-zoom') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    it('AC1: should not render the save button', () => {
      expect(getByTestId('cable-support-manip-save')).toBeNull();
    });

    it('should disable calculate button when form is invalid', () => {
      const btn = getByTestId('cable-support-manip-calculate') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('should disable erase button when no saved manipulation', () => {
      const btn = getByTestId('cable-support-manip-erase') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('should enable erase button when a manipulation is saved', () => {
      component.canDelete.set(true);
      fixture.detectChanges();
      const btn = getByTestId('cable-support-manip-erase') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    it('should disable calculate when isLoading is true even with valid form', () => {
      component.form.controls.support.setValue('support-uuid-1');
      component.form.controls.manip1Type.setValue('shifting');
      component.isLoading.set(true);
      fixture.detectChanges();

      const calculate = getByTestId('cable-support-manip-calculate') as HTMLButtonElement;
      expect(calculate.disabled).toBe(true);
    });

    it('should disable add-manip2 button when manip1 type is shifting', () => {
      component.form.controls.manip1Type.setValue('shifting');
      fixture.detectChanges();
      const btn = getByTestId('cable-support-manip-add-manip2') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('should enable add-manip2 button when manip1 type is crane', () => {
      component.form.controls.manip1Type.setValue('crane');
      fixture.detectChanges();
      const btn = getByTestId('cable-support-manip-add-manip2') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });

    it('should enable add-manip2 button when manip1 type is rope', () => {
      component.form.controls.manip1Type.setValue('rope');
      fixture.detectChanges();
      const btn = getByTestId('cable-support-manip-add-manip2') as HTMLButtonElement;
      expect(btn.disabled).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — accessibility
  // ---------------------------------------------------------------------------
  describe('HTML rendering - accessibility', () => {
    it('should set aria-busy to false when not loading', () => {
      const form = getByTestId('cable-support-manip-form');
      expect(form?.getAttribute('aria-busy')).toBe('false');
    });

    it('should set aria-busy to true when loading', () => {
      component.isLoading.set(true);
      fixture.detectChanges();
      const form = getByTestId('cable-support-manip-form');
      expect(form?.getAttribute('aria-busy')).toBe('true');
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — conditional crane fields
  // ---------------------------------------------------------------------------
  describe('HTML rendering - crane fields', () => {
    it('should show vert displacement and lateral distance inputs when manip1 is crane', () => {
      component.form.controls.manip1Type.setValue('crane');
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-vert-displacement')).toBeTruthy();
      expect(getByTestId('cable-support-manip-lateral-distance')).toBeTruthy();
    });

    it('should hide crane fields when manip1 is rope', () => {
      component.form.controls.manip1Type.setValue('rope');
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-vert-displacement')).toBeNull();
      expect(getByTestId('cable-support-manip-lateral-distance')).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — conditional rope fields
  // ---------------------------------------------------------------------------
  describe('HTML rendering - rope fields', () => {
    it('should show rope length input when manip1 is rope', () => {
      component.form.controls.manip1Type.setValue('rope');
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-rope-length')).toBeTruthy();
    });

    it('should hide rope length input when manip1 is shifting', () => {
      component.form.controls.manip1Type.setValue('shifting');
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-rope-length')).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — conditional shifting fields
  // ---------------------------------------------------------------------------
  describe('HTML rendering - shifting fields', () => {
    it('should show shifting clamp length input when manip1 is shifting', () => {
      component.form.controls.manip1Type.setValue('shifting');
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-shifting-clamp-length')).toBeTruthy();
    });

    it('should hide shifting clamp length input when manip1 is crane', () => {
      component.form.controls.manip1Type.setValue('crane');
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-shifting-clamp-length')).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // HTML rendering — manip2 conditional section
  // ---------------------------------------------------------------------------
  describe('HTML rendering - manip2 section', () => {
    it('should not render manip2 controls by default', () => {
      expect(getByTestId('cable-support-manip-remove-manip2')).toBeNull();
      expect(getByTestId('cable-support-manip-manip2-type')).toBeNull();
    });

    it('should show manip2 section after addManip2 is called', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-remove-manip2')).toBeTruthy();
      expect(getByTestId('cable-support-manip-manip2-type')).toBeTruthy();
    });

    it('should hide manip2 section after removeManip2 is called', fakeAsync(() => {
      // Disable manip2 animations so the @if leave transition does not delay
      // DOM removal in the test environment. The afterRender() hook re-enables
      // it after each render cycle, so it must be set again right before remove.
      component.disableManip2Anim.set(true);
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      tick();
      fixture.detectChanges();
      component.disableManip2Anim.set(true);
      component.removeManip2();
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-remove-manip2')).toBeNull();
    }));

    it('should show manip2 shifting clamp length input when manip2 is shown', () => {
      component.form.controls.manip1Type.setValue('rope');
      component.addManip2();
      fixture.detectChanges();
      expect(getByTestId('cable-support-manip-manip2-shifting-clamp-length')).toBeTruthy();
    });
  });

  // ---------------------------------------------------------------------------
  // isCrane / isRope / isShifting computed
  // ---------------------------------------------------------------------------
  describe('type computed signals', () => {
    it('should set isCrane to true when manip1Type is crane', () => {
      component.form.controls.manip1Type.setValue('crane');
      expect(component.isCrane()).toBe(true);
      expect(component.isRope()).toBe(false);
      expect(component.isShifting()).toBe(false);
    });

    it('should set isRope to true when manip1Type is rope', () => {
      component.form.controls.manip1Type.setValue('rope');
      expect(component.isCrane()).toBe(false);
      expect(component.isRope()).toBe(true);
      expect(component.isShifting()).toBe(false);
    });

    it('should set isShifting to true when manip1Type is shifting', () => {
      component.form.controls.manip1Type.setValue('shifting');
      expect(component.isCrane()).toBe(false);
      expect(component.isRope()).toBe(false);
      expect(component.isShifting()).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // isManip2Available computed
  // ---------------------------------------------------------------------------
  describe('isManip2Available computed', () => {
    it('should be true when manip1 is crane', () => {
      component.form.controls.manip1Type.setValue('crane');
      expect(component.isManip2Available()).toBe(true);
    });

    it('should be true when manip1 is rope', () => {
      component.form.controls.manip1Type.setValue('rope');
      expect(component.isManip2Available()).toBe(true);
    });

    it('should be false when manip1 is shifting', () => {
      component.form.controls.manip1Type.setValue('shifting');
      expect(component.isManip2Available()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // addManip2 / removeManip2
  // ---------------------------------------------------------------------------
  describe('addManip2() / removeManip2()', () => {
    it('should set showManip2 to true', () => {
      component.addManip2();
      expect(component.showManip2()).toBe(true);
    });

    it('should set showManip2 to false after removeManip2', () => {
      component.addManip2();
      component.removeManip2();
      expect(component.showManip2()).toBe(false);
    });

    it('should reset manip2 controls to defaults after removeManip2', () => {
      component.addManip2();
      component.form.controls.manip2ShiftingClampLength.setValue(5);
      component.removeManip2();
      expect(component.form.controls.manip2ShiftingClampLength.value).toBe(0);
      expect(component.form.controls.manip2Type.value).toBe('shifting');
    });

    it('should clear manip2 when manip1 type changes to shifting', fakeAsync(() => {
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      tick();
      fixture.detectChanges();
      expect(component.showManip2()).toBe(true);
      component.form.controls.manip1Type.setValue('shifting');
      tick();
      fixture.detectChanges();
      expect(component.showManip2()).toBe(false);
    }));
  });

  // ---------------------------------------------------------------------------
  // onSupportChange()
  // ---------------------------------------------------------------------------
  describe('onSupportChange()', () => {
    it('should set canDelete to false when uuid is null', () => {
      component.canDelete.set(true);
      component.onSupportChange(null);
      expect(component.canDelete()).toBe(false);
    });

    it('should hide manip2 and reset form to defaults when uuid is null', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      component.form.controls.vertDisplacement.setValue(42);
      component.onSupportChange(null);
      expect(component.showManip2()).toBe(false);
      expect(component.form.controls.vertDisplacement.value).toBe(0);
      expect(component.form.controls.support.value).toBeNull();
    });

    it('should lock the displacement type on "without chain" (RG.MAN-SUP.DEP.3)', () => {
      expect(component.form.controls.anchoring.value).toBe('without_chain');
      expect(component.form.controls.anchoring.disabled).toBe(true);
      component.form.reset({ ...CABLE_SUPPORT_MANIP_DEFAULTS });
      expect(component.form.controls.anchoring.disabled).toBe(true);
      expect(component.form.getRawValue().anchoring).toBe('without_chain');
    });

    it('should set canDelete to false when no saved manipulation exists', () => {
      component.onSupportChange('support-uuid-1');
      expect(component.canDelete()).toBe(false);
    });

    it('should load saved manipulation values when one exists for the support and charge', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: 'manip-uuid-1',
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'crane',
              vertDisplacement: 10,
              anchoring: 'with_chain',
              lateralDistance: 2,
              ropeLength: null,
              shiftingClampLength: null
            },
            manip2: null
          }
        ]
      } as unknown as Section);

      component.onSupportChange('support-uuid-1');

      expect(component.canDelete()).toBe(true);
      expect(component.form.controls.manip1Type.value).toBe('crane');
      expect(component.form.controls.vertDisplacement.value).toBe(10);
      expect(component.form.controls.anchoring.value).toBe('without_chain');
      expect(component.form.controls.anchoring.disabled).toBe(true);
      expect(component.form.controls.lateralDistance.value).toBe(2);
    });

    it('should load manip2 when saved manipulation has manip2', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: 'manip-uuid-1',
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'rope',
              vertDisplacement: null,
              anchoring: null,
              lateralDistance: null,
              ropeLength: 15,
              shiftingClampLength: null
            },
            manip2: {
              type: 'shifting',
              vertDisplacement: null,
              anchoring: null,
              lateralDistance: null,
              ropeLength: null,
              shiftingClampLength: 3
            }
          }
        ]
      } as unknown as Section);

      component.onSupportChange('support-uuid-1');

      expect(component.showManip2()).toBe(true);
      expect(component.form.controls.manip2ShiftingClampLength.value).toBe(3);
    });

    it('should not load a saved manipulation that belongs to a different charge case', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: 'manip-uuid-1',
            supportUuid: 'support-uuid-1',
            chargeUuid: 'OTHER-charge-uuid',
            manip1: {
              type: 'crane',
              vertDisplacement: 5,
              anchoring: 'without_chain',
              lateralDistance: 0,
              ropeLength: null,
              shiftingClampLength: null
            },
            manip2: null
          }
        ]
      } as unknown as Section);

      component.onSupportChange('support-uuid-1');

      expect(component.canDelete()).toBe(false);
      expect(component.form.controls.manip1Type.value).toBeNull();
    });

    it('should clear manip2 when no saved manipulation for the support', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      component.onSupportChange('support-uuid-1');
      expect(component.showManip2()).toBe(false);
    });

    it('should reset isCrane/isRope/isShifting to false when uuid is null', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.onSupportChange(null);
      expect(component.isCrane()).toBe(false);
      expect(component.isRope()).toBe(false);
      expect(component.isShifting()).toBe(false);
    });

    it('should update isCrane after loading a saved crane manipulation', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: 'manip-uuid-1',
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'crane',
              vertDisplacement: 5,
              anchoring: 'without_chain',
              lateralDistance: 0,
              ropeLength: null,
              shiftingClampLength: null
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      component.onSupportChange('support-uuid-1');
      expect(component.isCrane()).toBe(true);
      expect(component.isRope()).toBe(false);
      expect(component.isShifting()).toBe(false);
    });

    it('should update isRope after loading a saved rope manipulation', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: 'manip-uuid-1',
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'rope',
              vertDisplacement: null,
              anchoring: null,
              lateralDistance: null,
              ropeLength: 8,
              shiftingClampLength: null
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      component.onSupportChange('support-uuid-1');
      expect(component.isRope()).toBe(true);
      expect(component.isCrane()).toBe(false);
      expect(component.isShifting()).toBe(false);
    });

    it('should update isShifting after loading a saved shifting manipulation', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: 'manip-uuid-1',
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'shifting',
              vertDisplacement: null,
              anchoring: null,
              lateralDistance: null,
              ropeLength: null,
              shiftingClampLength: 2
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      component.onSupportChange('support-uuid-1');
      expect(component.isShifting()).toBe(true);
      expect(component.isCrane()).toBe(false);
      expect(component.isRope()).toBe(false);
    });

    it('should reset isCrane/isRope/isShifting to false when no saved manipulation for the support', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.onSupportChange('support-uuid-1'); // no matching manip in mockSection
      expect(component.isCrane()).toBe(false);
      expect(component.isRope()).toBe(false);
      expect(component.isShifting()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // support pre-selected from the section plot
  // ---------------------------------------------------------------------------
  describe('support pre-selected from the section plot', () => {
    const savedManipulation = {
      uuid: 'manip-uuid-2',
      supportUuid: 'support-uuid-2',
      chargeUuid: 'charge-uuid-1',
      manip1: {
        type: 'rope',
        vertDisplacement: null,
        anchoring: null,
        lateralDistance: null,
        ropeLength: 7,
        shiftingClampLength: null
      },
      manip2: null
    };

    it('should select the support and load its saved manipulation', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [savedManipulation]
      } as unknown as Section);

      mockCableSupportManipService.selectedSupportUuid.set('support-uuid-2');
      fixture.detectChanges();

      expect(component.form.controls.support.value).toBe('support-uuid-2');
      expect(component.canDelete()).toBe(true);
      expect(component.form.controls.manip1Type.value).toBe('rope');
      expect(component.form.controls.ropeLength.value).toBe(7);
    });

    it('should clear the pre-selection once consumed', () => {
      mockCableSupportManipService.selectedSupportUuid.set('support-uuid-2');
      fixture.detectChanges();

      expect(mockCableSupportManipService.clearSelectedSupport).toHaveBeenCalledOnce();
      expect(mockCableSupportManipService.selectedSupportUuid()).toBeNull();
    });

    it('should select the same support again after a clear', () => {
      mockCableSupportManipService.selectedSupportUuid.set('support-uuid-2');
      fixture.detectChanges();
      component.onSupportChange('support-uuid-1');
      expect(component.form.controls.support.value).toBe('support-uuid-1');

      mockCableSupportManipService.selectedSupportUuid.set('support-uuid-2');
      fixture.detectChanges();

      expect(component.form.controls.support.value).toBe('support-uuid-2');
    });

    it('should leave the form untouched without a pre-selection', () => {
      component.form.controls.support.setValue('support-uuid-1');
      fixture.detectChanges();

      expect(component.form.controls.support.value).toBe('support-uuid-1');
      expect(mockCableSupportManipService.clearSelectedSupport).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // resetForm()
  // ---------------------------------------------------------------------------
  describe('resetForm()', () => {
    it('should reset content fields to defaults', () => {
      component.form.controls.vertDisplacement.setValue(50);
      component.form.controls.lateralDistance.setValue(20);
      component.resetForm();
      expect(component.form.controls.vertDisplacement.value).toBe(0);
      expect(component.form.controls.lateralDistance.value).toBe(0);
    });

    it('should preserve the currently selected support', () => {
      component.form.controls.support.setValue('support-uuid-1', { emitEvent: false });
      component.resetForm();
      expect(component.form.controls.support.value).toBe('support-uuid-1');
    });

    it('should clear manip2 on reset', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      component.resetForm();
      expect(component.showManip2()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // Temporary load data sync
  // ---------------------------------------------------------------------------
  describe('temporary load data sync', () => {
    const selectSupport = (uuid: string | null): void => {
      component.form.controls.support.setValue(uuid);
      component.onSupportChange(uuid);
      fixture.detectChanges();
    };

    const tempParams = () => mockPlotService.temporaryLoadData!.supportManipParams;

    beforeEach(() => {
      mockPlotService.temporaryLoadData = { supportManipParams: [] } as unknown as PlotService['temporaryLoadData'];
    });

    it('should restore manip1 type and manip2 visibility per support when switching back and forth', () => {
      selectSupport('support-uuid-1');
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      fixture.detectChanges();

      selectSupport('support-uuid-2');
      expect(component.showManip2()).toBe(false);
      component.form.controls.manip1Type.setValue('rope');
      fixture.detectChanges();

      selectSupport('support-uuid-1');
      expect(component.form.controls.manip1Type.value).toBe('crane');
      expect(component.showManip2()).toBe(true);

      selectSupport('support-uuid-2');
      expect(component.form.controls.manip1Type.value).toBe('rope');
      expect(component.showManip2()).toBe(false);
    });

    it('should keep manip1 type unselected when coming back to an untouched support', () => {
      selectSupport('support-uuid-1');
      selectSupport('support-uuid-2');
      component.form.controls.manip1Type.setValue('crane');
      fixture.detectChanges();

      selectSupport('support-uuid-1');

      expect(component.form.controls.manip1Type.value).toBeNull();
      expect(tempParams().some((m) => m.supportUuid === 'support-uuid-1')).toBe(false);
    });

    it('should store manip2 as null while manip2 is hidden', () => {
      selectSupport('support-uuid-1');
      component.form.controls.manip1Type.setValue('crane');
      fixture.detectChanges();

      expect(tempParams()).toHaveLength(1);
      expect(tempParams()[0].manip2).toBeNull();
    });

    it('should store manip2 when shown and drop it when removed', () => {
      selectSupport('support-uuid-1');
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      component.form.controls.manip2ShiftingClampLength.setValue(4);
      fixture.detectChanges();
      expect(tempParams()[0].manip2?.shiftingClampLength).toBe(4);

      component.removeManip2();
      fixture.detectChanges();
      expect(tempParams()[0].manip2).toBeNull();
    });

    it('should remove the temporary entry when the form is reset', () => {
      selectSupport('support-uuid-1');
      component.form.controls.manip1Type.setValue('rope');
      fixture.detectChanges();
      expect(tempParams()).toHaveLength(1);

      component.resetForm();
      fixture.detectChanges();

      expect(tempParams()).toHaveLength(0);
    });

    it('should reuse the persisted manipulation uuid for the current charge', () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        cable_support_manipulations: [
          {
            uuid: 'persisted-manip-uuid',
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'shifting',
              vertDisplacement: null,
              anchoring: null,
              lateralDistance: null,
              ropeLength: null,
              shiftingClampLength: 2
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      fixture.detectChanges();

      selectSupport('support-uuid-1');

      expect(tempParams()).toHaveLength(1);
      expect(tempParams()[0].uuid).toBe('persisted-manip-uuid');
      expect(tempParams()[0].manip1.shiftingClampLength).toBe(2);
    });

    it('should not write anything when no support is selected', () => {
      selectSupport(null);
      expect(tempParams()).toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------------------
  // zoomToSupport()
  // ---------------------------------------------------------------------------
  describe('zoomToSupport()', () => {
    it('should not call plotOptionsChange when no support is selected', () => {
      component.form.controls.support.setValue(null);
      vi.clearAllMocks();
      component.zoomToSupport();
      expect(mockPlotService.plotOptionsChange).not.toHaveBeenCalled();
    });

    it('should call plotOptionsChange with support index when a support is selected', () => {
      component.form.controls.support.setValue('support-uuid-1');
      component.zoomToSupport();
      // support-uuid-1 is at index 0 → startSupport=0, endSupport=1
      expect(mockPlotService.plotOptionsChange).toHaveBeenCalledWith({ startSupport: 0, endSupport: 1 });
    });

    it('should not call plotOptionsChange when uuid is not found in supports list', () => {
      component.form.controls.support.setValue('unknown-uuid');
      vi.clearAllMocks();
      component.zoomToSupport();
      expect(mockPlotService.plotOptionsChange).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // calculateSupportManip()
  // ---------------------------------------------------------------------------
  describe('calculateSupportManip()', () => {
    beforeEach(() => {
      component.form.controls.support.setValue('support-uuid-1');
      component.form.controls.manip1Type.setValue('shifting');
    });

    it('should not call save service when form is invalid', async () => {
      component.form.controls.support.setValue(null);
      await component.calculateSupportManip();
      expect(mockCableSupportManipService.save).not.toHaveBeenCalled();
    });

    it('should not call save service when no charge uuid is available', async () => {
      mockPlotSpanService.section.set({ ...mockSection, selected_charge_uuid: null } as unknown as Section);
      await component.calculateSupportManip();
      expect(mockCableSupportManipService.save).not.toHaveBeenCalled();
    });

    it('should call save service with form values', async () => {
      await component.calculateSupportManip();
      expect(mockCableSupportManipService.save).toHaveBeenCalledWith(
        expect.objectContaining({
          supportUuid: 'support-uuid-1',
          chargeUuid: 'charge-uuid-1',
          manip1: expect.objectContaining({ type: 'shifting' })
        })
      );
    });

    it('should null out non-crane fields when manip1Type is crane', async () => {
      component.form.controls.manip1Type.setValue('crane');
      component.form.controls.vertDisplacement.setValue(10);
      component.form.controls.lateralDistance.setValue(2);
      component.form.controls.ropeLength.setValue(5);
      component.form.controls.shiftingClampLength.setValue(3);
      await component.calculateSupportManip();
      const call = mockCableSupportManipService.save.mock.calls[0][0];
      expect(call.manip1.type).toBe('crane');
      expect(call.manip1.vertDisplacement).toBe(10);
      expect(call.manip1.lateralDistance).toBe(2);
      expect(call.manip1.ropeLength).toBeNull();
      expect(call.manip1.shiftingClampLength).toBeNull();
    });

    it('should null out non-rope fields when manip1Type is rope', async () => {
      component.form.controls.manip1Type.setValue('rope');
      component.form.controls.ropeLength.setValue(8);
      component.form.controls.vertDisplacement.setValue(10);
      component.form.controls.shiftingClampLength.setValue(3);
      await component.calculateSupportManip();
      const call = mockCableSupportManipService.save.mock.calls[0][0];
      expect(call.manip1.type).toBe('rope');
      expect(call.manip1.ropeLength).toBe(8);
      expect(call.manip1.vertDisplacement).toBeNull();
      expect(call.manip1.anchoring).toBeNull();
      expect(call.manip1.lateralDistance).toBeNull();
      expect(call.manip1.shiftingClampLength).toBeNull();
    });

    it('should null out non-shifting fields when manip1Type is shifting', async () => {
      component.form.controls.manip1Type.setValue('shifting');
      component.form.controls.shiftingClampLength.setValue(2);
      component.form.controls.vertDisplacement.setValue(10);
      component.form.controls.ropeLength.setValue(5);
      await component.calculateSupportManip();
      const call = mockCableSupportManipService.save.mock.calls[0][0];
      expect(call.manip1.type).toBe('shifting');
      expect(call.manip1.shiftingClampLength).toBe(2);
      expect(call.manip1.vertDisplacement).toBeNull();
      expect(call.manip1.anchoring).toBeNull();
      expect(call.manip1.lateralDistance).toBeNull();
      expect(call.manip1.ropeLength).toBeNull();
    });

    it('should pass manip2 as null when showManip2 is false', async () => {
      await component.calculateSupportManip();
      expect(mockCableSupportManipService.save).toHaveBeenCalledWith(expect.objectContaining({ manip2: null }));
    });

    it('should pass manip2 data when showManip2 is true', async () => {
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      component.form.controls.manip2ShiftingClampLength.setValue(4);
      await component.calculateSupportManip();
      const call = mockCableSupportManipService.save.mock.calls[0][0];
      expect(call.manip2).not.toBeNull();
      expect(call.manip2?.shiftingClampLength).toBe(4);
    });

    it('should set canDelete to true after successful save', async () => {
      component.canDelete.set(false);
      await component.calculateSupportManip();
      expect(component.canDelete()).toBe(true);
    });

    it('should clear isLoading after save', async () => {
      await component.calculateSupportManip();
      expect(component.isLoading()).toBe(false);
    });

    it('should call notificationService.success after save', async () => {
      await component.calculateSupportManip();
      expect(mockNotificationService.success).toHaveBeenCalled();
    });

    it('AC2: should calculate, then save the manipulation and reload the section, then save the load case', async () => {
      const callOrder: string[] = [];
      mockCableSupportManipService.save.mockImplementation(async () => {
        callOrder.push('manip-save');
      });
      mockCableSupportManipService.reloadSection.mockImplementation(async () => {
        callOrder.push('reload');
      });
      mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(async (options?: SaveLoadCaseOptions) => {
        callOrder.push('calculate');
        await options?.persistSectionChanges?.();
        callOrder.push('load-case-save');
        return true;
      });

      await component.calculateSupportManip();

      expect(callOrder).toEqual(['calculate', 'manip-save', 'reload', 'load-case-save']);
      expect(mockLoadFormsService.calculateLoad).not.toHaveBeenCalled();
    });

    it('AC2: submitting the form runs the sequence once', async () => {
      fixture.detectChanges();
      (getByTestId('cable-support-manip-calculate') as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(mockCableSupportManipService.save).toHaveBeenCalledOnce();
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalledOnce();
    });

    it('AC1: should save nothing, not notify and go back to the saved values when the calculation fails', async () => {
      component.form.controls.shiftingClampLength.setValue(2);
      mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(
        fakeFailedSaveLoadCase(mockPlotService, mockLoadFormsService, {
          supportManipParams: [
            {
              uuid: 'manip-uuid-1',
              supportUuid: 'support-uuid-1',
              chargeUuid: 'charge-uuid-1',
              manip1: { type: 'crane', vertDisplacement: 5, anchoring: 'without_chain', lateralDistance: 0 },
              manip2: null
            }
          ]
        } as unknown as ChargeData)
      );

      await component.calculateSupportManip();
      TestBed.flushEffects();

      expect(mockCableSupportManipService.save).not.toHaveBeenCalled();
      expect(mockCableSupportManipService.reloadSection).not.toHaveBeenCalled();
      expect(mockNotificationService.success).not.toHaveBeenCalled();
      expect(component.form.controls.manip1Type.value).toBe('crane');
      expect(component.form.controls.vertDisplacement.value).toBe(5);
      expect(component.canDelete()).toBe(true);
      expect(component.isLoading()).toBe(false);
    });

    it('AC3: should notify the error, skip the reload and clear isLoading when save rejects', async () => {
      mockCableSupportManipService.save.mockRejectedValue(new Error('fail'));
      await component.calculateSupportManip();
      expect(mockNotificationService.error).toHaveBeenCalled();
      expect(mockNotificationService.success).not.toHaveBeenCalled();
      expect(mockCableSupportManipService.reloadSection).not.toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });

    it('should not set canDelete to true when save rejects', async () => {
      mockCableSupportManipService.save.mockRejectedValue(new Error('fail'));
      component.canDelete.set(false);
      await component.calculateSupportManip();
      expect(component.canDelete()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // deleteForm()
  // ---------------------------------------------------------------------------
  describe('deleteForm()', () => {
    it('AC2: should drop the manipulation from the load case, calculate, then delete the record', async () => {
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          { uuid: 'manip-uuid-1', supportUuid: 'support-uuid-1', chargeUuid: 'charge-uuid-1' }
        ]
      } as unknown as Section);
      component.form.controls.support.setValue('support-uuid-1');
      mockPlotService.temporaryLoadData = {
        supportManipParams: [
          { uuid: 'manip-uuid-1', supportUuid: 'support-uuid-1', chargeUuid: 'charge-uuid-1' },
          { uuid: 'other', supportUuid: 'other-support', chargeUuid: 'charge-uuid-1' }
        ]
      } as unknown as PlotService['temporaryLoadData'];

      await component.deleteForm();

      expect(mockPlotService.temporaryLoadData!.supportManipParams.map((m) => m.uuid)).toEqual(['other']);
      expect(mockCableSupportManipService.delete).toHaveBeenCalledWith('manip-uuid-1');
      expect(mockLoadFormsService.saveTemporaryLoadDataInSection.mock.invocationCallOrder[0]).toBeLessThan(
        mockCableSupportManipService.delete.mock.invocationCallOrder[0]
      );
      expect(mockNotificationService.success).toHaveBeenCalled();
    });

    it.each([
      ['a section record', [{ uuid: 'manip-uuid-1', supportUuid: 'support-uuid-1', chargeUuid: 'charge-uuid-1' }]],
      ['a copy saved with the load case only', []]
    ])(
      'AC3: should delete nothing and go back to the saved values when the recalculation fails, for %s',
      async (_, records) => {
        mockPlotSpanService.section.set({ ...mockSection, cable_support_manipulations: records } as unknown as Section);
        component.form.controls.support.setValue('support-uuid-1');
        component.form.controls.manip1Type.setValue('crane');
        component.form.controls.vertDisplacement.setValue(50);
        mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(
          fakeFailedSaveLoadCase(mockPlotService, mockLoadFormsService, {
            supportManipParams: [
              {
                uuid: 'manip-uuid-1',
                supportUuid: 'support-uuid-1',
                chargeUuid: 'charge-uuid-1',
                manip1: { type: 'crane', vertDisplacement: 5, anchoring: 'without_chain', lateralDistance: 0 },
                manip2: null
              }
            ]
          } as unknown as ChargeData)
        );

        await component.deleteForm();
        TestBed.flushEffects();

        const [options] = mockLoadFormsService.saveTemporaryLoadDataInSection.mock.calls[0] as [SaveLoadCaseOptions];
        expect(options.mutate).toEqual(expect.any(Function));
        expect(options.persistSectionChanges).toEqual(expect.any(Function));
        expect(mockCableSupportManipService.delete).not.toHaveBeenCalled();
        expect(mockCableSupportManipService.deleteFromCharge).not.toHaveBeenCalled();
        expect(mockNotificationService.success).not.toHaveBeenCalled();
        expect(component.form.controls.vertDisplacement.value).toBe(5);
        expect(component.canDelete()).toBe(true);
        expect(component.isLoading()).toBe(false);
      }
    );

    it('should call delete service with the uuid of the saved manipulation', async () => {
      const manipUuid = 'manip-uuid-1';
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: manipUuid,
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'crane',
              vertDisplacement: 5,
              anchoring: 'without_chain',
              lateralDistance: 0,
              ropeLength: null,
              shiftingClampLength: null
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      component.form.controls.support.setValue('support-uuid-1');

      await component.deleteForm();

      expect(mockCableSupportManipService.delete).toHaveBeenCalledWith(manipUuid);
    });

    it('should not call delete service when no manipulation exists for the support', async () => {
      component.form.controls.support.setValue('support-uuid-1');
      await component.deleteForm();
      expect(mockCableSupportManipService.delete).not.toHaveBeenCalled();
    });

    it('should remove a manipulation saved only with the load case, then reload and notify', async () => {
      mockCableSupportManipService.deleteFromCharge.mockResolvedValue(true);
      component.form.controls.support.setValue('support-uuid-1');

      await component.deleteForm();

      expect(mockCableSupportManipService.delete).not.toHaveBeenCalled();
      expect(mockCableSupportManipService.deleteFromCharge).toHaveBeenCalledWith('support-uuid-1', 'charge-uuid-1');
      expect(mockCableSupportManipService.reloadSection).toHaveBeenCalled();
      expect(mockNotificationService.success).toHaveBeenCalled();
    });

    it('should neither reload nor notify when the load case holds no manipulation either', async () => {
      mockCableSupportManipService.deleteFromCharge.mockResolvedValue(false);
      component.form.controls.support.setValue('support-uuid-1');

      await component.deleteForm();

      expect(mockCableSupportManipService.reloadSection).not.toHaveBeenCalled();
      expect(mockNotificationService.success).not.toHaveBeenCalled();
    });

    it('should not look into the load case without a selected support', async () => {
      component.form.controls.support.setValue(null);

      await component.deleteForm();

      expect(mockCableSupportManipService.deleteFromCharge).not.toHaveBeenCalled();
    });

    it('should call notificationService.error when removing from the load case rejects', async () => {
      mockCableSupportManipService.deleteFromCharge.mockRejectedValue(new Error('fail'));
      component.form.controls.support.setValue('support-uuid-1');

      await component.deleteForm();

      expect(mockNotificationService.error).toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });

    it('should save the load case without the deleted manipulation', async () => {
      const otherSupport = { uuid: 'other', supportUuid: 'support-uuid-2' };
      mockPlotService.temporaryLoadData = {
        supportManipParams: [{ uuid: 'deleted', supportUuid: 'support-uuid-1' }, otherSupport]
      } as unknown as PlotService['temporaryLoadData'];
      // Read at the time of the call: what saving the load case would send to the engine
      let calculatedWith: unknown;
      mockLoadFormsService.saveTemporaryLoadDataInSection.mockImplementation(async (options?: SaveLoadCaseOptions) => {
        options?.mutate?.(mockPlotService.temporaryLoadData!);
        calculatedWith = mockPlotService.temporaryLoadData?.supportManipParams;
        return true;
      });
      component.form.controls.support.setValue('support-uuid-1');

      await component.deleteForm();

      expect(calculatedWith).toEqual([otherSupport]);
    });

    it('should set canDelete to false after deletion', async () => {
      component.canDelete.set(true);
      await component.deleteForm();
      expect(component.canDelete()).toBe(false);
    });

    it('should reset form fields to defaults after deletion', async () => {
      component.form.controls.vertDisplacement.setValue(50);
      await component.deleteForm();
      expect(component.form.controls.vertDisplacement.value).toBe(0);
    });

    it('should clear manip2 after deletion', async () => {
      component.form.controls.manip1Type.setValue('crane');
      component.addManip2();
      await component.deleteForm();
      expect(component.showManip2()).toBe(false);
    });

    it('should call reloadSection when a uuid was found and deleted', async () => {
      const manipUuid = 'manip-uuid-1';
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: manipUuid,
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'shifting',
              vertDisplacement: null,
              anchoring: null,
              lateralDistance: null,
              ropeLength: null,
              shiftingClampLength: 1
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      component.form.controls.support.setValue('support-uuid-1');

      await component.deleteForm();

      expect(mockCableSupportManipService.reloadSection).toHaveBeenCalled();
    });

    it('should call notificationService.success when a manipulation is actually deleted', async () => {
      const manipUuid = 'manip-uuid-1';
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: manipUuid,
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'crane',
              vertDisplacement: 5,
              anchoring: 'without_chain',
              lateralDistance: 0,
              ropeLength: null,
              shiftingClampLength: null
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      component.form.controls.support.setValue('support-uuid-1');

      await component.deleteForm();

      expect(mockNotificationService.success).toHaveBeenCalled();
    });

    it('should NOT call notificationService.success when no manipulation exists for the selected support', async () => {
      component.form.controls.support.setValue('support-uuid-1');
      // mockSection has empty cable_support_manipulations — no uuid will be found
      await component.deleteForm();
      expect(mockNotificationService.success).not.toHaveBeenCalled();
    });

    it('should call notificationService.error and clear isLoading when delete rejects', async () => {
      const manipUuid = 'manip-uuid-1';
      mockPlotSpanService.section.set({
        ...mockSection,
        selected_charge_uuid: 'charge-uuid-1',
        cable_support_manipulations: [
          {
            uuid: manipUuid,
            supportUuid: 'support-uuid-1',
            chargeUuid: 'charge-uuid-1',
            manip1: {
              type: 'shifting',
              vertDisplacement: null,
              anchoring: null,
              lateralDistance: null,
              ropeLength: null,
              shiftingClampLength: 1
            },
            manip2: null
          }
        ]
      } as unknown as Section);
      component.form.controls.support.setValue('support-uuid-1');
      mockCableSupportManipService.delete.mockRejectedValue(new Error('fail'));

      await component.deleteForm();

      expect(mockNotificationService.error).toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });

    describe('with another selection made while it was running', () => {
      const buildManip = (supportUuid: string, chargeUuid = 'charge-uuid-1') => ({
        uuid: `${supportUuid}-${chargeUuid}`,
        supportUuid,
        chargeUuid,
        manip1: { type: 'rope' as const, ropeLength: 7 },
        manip2: null
      });
      const inputUuids = () => mockPlotService.temporaryLoadData?.supportManipParams.map((m) => m.uuid);
      let finishDeletion!: (deleted: boolean) => void;

      beforeEach(() => {
        mockCableSupportManipService.deleteFromCharge.mockReturnValue(
          new Promise<boolean>((resolve) => (finishDeletion = resolve))
        );
        component.form.controls.support.setValue('support-uuid-1');
      });

      it('should only remove the deleted manipulation, and leave the form of the other support', async () => {
        const kept = buildManip('support-uuid-2');
        mockPlotService.temporaryLoadData = {
          supportManipParams: [buildManip('support-uuid-1'), kept]
        } as unknown as PlotService['temporaryLoadData'];

        const deletion = component.deleteForm();
        component.form.controls.support.setValue('support-uuid-2');
        component.onSupportChange('support-uuid-2');
        finishDeletion(true);
        await deletion;

        expect(component.form.controls.ropeLength.value).toBe(7);
        expect(component.canDelete()).toBe(true);
        expect(inputUuids()).toEqual([kept.uuid]);
        expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalled();
      });

      it('should leave the form and the calculation inputs of the other load case', async () => {
        const otherCase = buildManip('support-uuid-1', 'charge-uuid-2');

        const deletion = component.deleteForm();
        mockPlotSpanService.section.set({ ...mockSection, selected_charge_uuid: 'charge-uuid-2' } as Section);
        mockPlotService.temporaryLoadData = {
          supportManipParams: [otherCase]
        } as unknown as PlotService['temporaryLoadData'];
        component.onSupportChange('support-uuid-1');
        finishDeletion(true);
        await deletion;

        expect(component.form.controls.ropeLength.value).toBe(7);
        expect(component.canDelete()).toBe(true);
        expect(inputUuids()).toEqual([otherCase.uuid]);
        expect(component.isLoading()).toBe(false);
      });
    });
  });

  // ---------------------------------------------------------------------------
  // calculateSupportManip()
  // ---------------------------------------------------------------------------
  describe('calculateSupportManip() deletion availability', () => {
    const deleteButton = () => getByTestId('cable-support-manip-erase') as HTMLButtonElement;

    beforeEach(() => {
      component.form.controls.support.setValue('support-uuid-1');
      component.form.controls.manip1Type.setValue('shifting');
    });

    it('should enable deletion once the manipulation is calculated', async () => {
      await component.calculateSupportManip();
      fixture.detectChanges();

      expect(deleteButton().disabled).toBe(false);
    });

    it('should not enable deletion for a support selected while the calculation was running', async () => {
      const calculation = component.calculateSupportManip();
      component.form.controls.support.setValue('support-uuid-2');
      await calculation;
      fixture.detectChanges();

      expect(mockLoadFormsService.saveTemporaryLoadDataInSection).toHaveBeenCalled();
      expect(deleteButton().disabled).toBe(true);
    });

    it('should not enable deletion for a load case selected while the calculation was running', async () => {
      const calculation = component.calculateSupportManip();
      mockPlotSpanService.section.set({ ...mockSection, selected_charge_uuid: 'charge-uuid-2' } as Section);
      // Reloads the form for the other load case before the calculation ends
      fixture.detectChanges();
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
    it('should return true when support is null', () => {
      expect(component.isFormInvalid()).toBe(true);
    });

    it('should return true when manip1Type is null', () => {
      component.form.controls.support.setValue('support-uuid-1');
      expect(component.isFormInvalid()).toBe(true);
    });

    it('should return false when both required fields are filled', () => {
      component.form.controls.support.setValue('support-uuid-1');
      component.form.controls.manip1Type.setValue('shifting');
      expect(component.isFormInvalid()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // getErrorIds()
  // ---------------------------------------------------------------------------
  describe('getErrorIds()', () => {
    it('should return null when control has no errors', () => {
      component.form.controls.vertDisplacement.setValue(0);
      expect(component.getErrorIds('vertDisplacement', ['min', 'max'])).toBeNull();
    });

    it('should return the aria error id when control has a matching error', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.form.controls.vertDisplacement.setValue(CABLE_SUPPORT_MANIP_BOUNDS.vertDisplacement.min - 1);
      component.form.controls.vertDisplacement.updateValueAndValidity();
      const result = component.getErrorIds('vertDisplacement', ['min', 'max']);
      expect(result).toContain('vertDisplacement-error-min');
    });

    it('should return null when error type does not match any present error', () => {
      component.form.controls.manip1Type.setValue('crane');
      component.form.controls.vertDisplacement.setValue(CABLE_SUPPORT_MANIP_BOUNDS.vertDisplacement.min - 1);
      component.form.controls.vertDisplacement.updateValueAndValidity();
      expect(component.getErrorIds('vertDisplacement', ['max'])).toBeNull();
    });
  });
});
