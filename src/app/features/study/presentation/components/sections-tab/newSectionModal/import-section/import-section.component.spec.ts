/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ImportSectionComponent } from './import-section.component';
import { SectionImportService } from '@features/study/application/services/section-import.service';
import { IMPORT_ADAPTER_TOKEN } from '@shared/import/domain/import-contracts';
import { GenericImportEngineService } from '@shared/import/application/services/generic-import-engine.service';
import { SECTION_IMPORT_ADAPTERS, SectionImportAdapter } from '@shared/import/section-adapter/section-import-adapter';
import { SECTION_IMPORT_ADAPTER_PROVIDERS } from '@shared/import/section-adapter/section-import-adapters.providers';
import { Study } from '@shared/domain';

import { TranslocoTestingModule } from '@jsverse/transloco';
// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const getByTestId = (fixture: ComponentFixture<ImportSectionComponent>, id: string): HTMLElement | null =>
  fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

const buildMockStudy = (): Study => ({
  uuid: 'study-uuid-1',
  author_email: 'test@test.com',
  title: 'Test Study',
  shareable: false,
  created_at_offline: new Date().toISOString(),
  updated_at_offline: new Date().toISOString(),
  saved: true,
  sections: []
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ImportSectionComponent', () => {
  let component: ImportSectionComponent;
  let fixture: ComponentFixture<ImportSectionComponent>;
  let sectionImportServiceMock: vi.Mocked<SectionImportService>;
  let engineMock: vi.Mocked<GenericImportEngineService>;
  const fakeAdapter: SectionImportAdapter = {
    id: 'fake',
    formatLabel: 'Fake format',
    extensions: ['.fake'],
    mimeTypes: ['application/fake'],
    canHandle: () => true,
    extractUuid: () => null,
    import: () => Promise.reject(new Error('not used'))
  };

  beforeEach(async () => {
    sectionImportServiceMock = {
      setStudyContext: vi.fn(),
      accepts: vi.fn().mockReturnValue(true),
      checkCollision: vi.fn().mockResolvedValue(null),
      processFile: vi.fn().mockResolvedValue(null),
      studyContext: vi.fn().mockReturnValue(null)
    } as unknown as vi.Mocked<SectionImportService>;

    engineMock = {
      processFiles: vi.fn().mockResolvedValue([])
    } as unknown as vi.Mocked<GenericImportEngineService>;

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'common.edit': 'Edit',
              'common.import.action.consult': 'Consult',
              'section-import.from-file.file-format': 'Formats: {{ formats }}'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        ImportSectionComponent
      ],
      providers: [
        provideRouter([]),
        { provide: SectionImportService, useValue: sectionImportServiceMock },
        { provide: IMPORT_ADAPTER_TOKEN, useValue: sectionImportServiceMock },
        { provide: GenericImportEngineService, useValue: engineMock },
        { provide: ConfirmationService, useValue: { confirm: vi.fn() } },
        MessageService
      ]
    })
      .overrideComponent(ImportSectionComponent, {
        remove: {
          providers: [
            ...SECTION_IMPORT_ADAPTER_PROVIDERS,
            SectionImportService,
            { provide: IMPORT_ADAPTER_TOKEN, useExisting: SectionImportService }
          ]
        },
        add: {
          providers: [
            { provide: SECTION_IMPORT_ADAPTERS, useValue: [fakeAdapter] },
            { provide: SectionImportService, useValue: sectionImportServiceMock },
            { provide: IMPORT_ADAPTER_TOKEN, useValue: sectionImportServiceMock }
          ]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(ImportSectionComponent);
    fixture.componentRef.setInput('study', buildMockStudy());
    fixture.detectChanges();
    component = fixture.componentInstance;
  });

  // -------------------------------------------------------------------------
  // HTML rendering — structure
  // -------------------------------------------------------------------------

  describe('HTML rendering — structure', () => {
    it('should render the section-import container', () => {
      const container = getByTestId(fixture, 'section-import');
      expect(container).toBeTruthy();
    });

    it('should render the generic file-upload input inside app-import', () => {
      const input = fixture.nativeElement.querySelector('[data-testid="file-upload-input"]');
      expect(input).toBeTruthy();
    });
  });

  // -------------------------------------------------------------------------
  // study context propagation (effect)
  // -------------------------------------------------------------------------

  describe('study context propagation', () => {
    it('should call setStudyContext when study input is set to a non-null value', () => {
      const study = buildMockStudy();
      fixture.componentRef.setInput('study', study);
      fixture.detectChanges();
      expect(sectionImportServiceMock.setStudyContext).toHaveBeenCalledWith(study);
    });

    it('should not call setStudyContext when study input is null', () => {
      sectionImportServiceMock.setStudyContext.mockClear();
      fixture.componentRef.setInput('study', null);
      fixture.detectChanges();
      expect(sectionImportServiceMock.setStudyContext).not.toHaveBeenCalled();
    });

    it('should call setStudyContext again when study input changes', () => {
      const study1 = buildMockStudy();
      const study2 = { ...buildMockStudy(), uuid: 'study-uuid-2' };
      fixture.componentRef.setInput('study', study1);
      fixture.detectChanges();
      fixture.componentRef.setInput('study', study2);
      fixture.detectChanges();
      expect(sectionImportServiceMock.setStudyContext).toHaveBeenCalledWith(study2);
    });
  });

  // -------------------------------------------------------------------------
  // importCompleted output
  // -------------------------------------------------------------------------

  describe('importCompleted output', () => {
    it('should forward importCompleted events from the inner app-import', () => {
      const emitted: unknown[] = [];
      component.importCompleted.subscribe((o) => emitted.push(o));

      const outcomes = [{ fileName: 'ok.json', status: 'success' as const, entityId: 'id-1' }];
      component.onImportCompleted(outcomes);

      expect(emitted).toHaveLength(1);
      expect(emitted[0]).toEqual(outcomes);
    });
  });

  // -------------------------------------------------------------------------
  // config
  // -------------------------------------------------------------------------

  describe('config', () => {
    it('should accept the extensions, mime types and format labels declared by the adapters', () => {
      const { acceptedFiles } = component.config();
      expect(acceptedFiles.extensions).toEqual(['.fake']);
      expect(acceptedFiles.mimeTypes).toEqual(['application/fake']);
      expect(acceptedFiles.hint).toContain('Fake format');
    });

    it('should not override the generic upload prompt (common.import.upload-prompt)', () => {
      expect(component.config().texts?.uploadPrompt).toBeUndefined();
    });

    it('should not have a navigationRoute (sections do not navigate on import)', () => {
      expect(component.config().navigationRoute).toBeUndefined();
    });

    it('should have success actions defined', () => {
      expect(component.config().successActions).toBeDefined();
      expect(component.config().successActions).toHaveLength(2);
    });

    it('should expose "Edit" and "Consult" as success action labels', () => {
      expect(component.config().successActions?.map((a) => a.label)).toEqual(['Edit', 'Consult']);
    });
  });

  // -------------------------------------------------------------------------
  // success action callbacks
  // -------------------------------------------------------------------------

  describe('success action callbacks', () => {
    it('should emit editRequested with the entityId when the Edit action runs', () => {
      const emitted: string[] = [];
      component.editRequested.subscribe((id) => emitted.push(id));

      const editAction = component.config().successActions?.find((a) => a.label === 'Edit');
      editAction?.action({ fileName: 'ok.json', status: 'success', entityId: 'section-uuid-1' });

      expect(emitted).toEqual(['section-uuid-1']);
    });

    it('should emit viewRequested with the entityId when the View action runs', () => {
      const emitted: string[] = [];
      component.viewRequested.subscribe((id) => emitted.push(id));

      const viewAction = component.config().successActions?.find((a) => a.label === 'Consult');
      viewAction?.action({ fileName: 'ok.json', status: 'success', entityId: 'section-uuid-2' });

      expect(emitted).toEqual(['section-uuid-2']);
    });
  });

  // -------------------------------------------------------------------------
  // importResetToken input
  // -------------------------------------------------------------------------

  describe('importResetToken input', () => {
    it('should default to 0', () => {
      expect(component.importResetToken()).toBe(0);
    });

    it('should reflect updated value when set from outside', () => {
      fixture.componentRef.setInput('importResetToken', 3);
      fixture.detectChanges();
      expect(component.importResetToken()).toBe(3);
    });
  });
});
