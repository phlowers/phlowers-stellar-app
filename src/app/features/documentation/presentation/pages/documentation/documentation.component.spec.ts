import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { InstructionManualService } from '@features/documentation/infrastructure/services/instruction-manual.service';
import { DocumentationContentService } from '@features/documentation/infrastructure/services/documentation-content.service';
import { provideMarkdown } from 'ngx-markdown';
import { environment } from '@src/environments/environment';
import { DocumentationComponent } from './documentation.component';

describe('DocumentationComponent', () => {
  let fixture: ComponentFixture<DocumentationComponent>;
  let element: HTMLElement;
  let contentServiceMock: { getContent: ReturnType<typeof vi.fn>; getLinks: ReturnType<typeof vi.fn> };

  const getByTestId = (id: string): HTMLElement | null => element.querySelector(`[data-testid="${id}"]`);

  beforeEach(async () => {
    contentServiceMock = { getContent: vi.fn(() => of('Content')), getLinks: vi.fn(() => of([])) };
    const serviceMock = {
      getPdfUrl: vi.fn(() => '/docs/en/manual.pdf'),
      getPdfInfo: vi.fn(() => of({ sizeBytes: null, lastModified: null }))
    };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'documentation.intro-title': 'Help and documentation',
              'documentation.intro-text': 'Get started with {{ appName }}.'
            }
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true
        }),
        DocumentationComponent
      ],
      providers: [
        provideMarkdown(),
        { provide: InstructionManualService, useValue: serviceMock },
        { provide: DocumentationContentService, useValue: contentServiceMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentationComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  it('should render the intro card with the application name', () => {
    expect(element.querySelector('h1')?.textContent).toBe('Help and documentation');
    expect(getByTestId('intro-card')?.querySelector('p')?.textContent).toBe(`Get started with ${environment.appName}.`);
  });

  it('should show the three tabs with the user manual selected by default', () => {
    const tabs = ['manual-tab', 'information-notice-tab', 'accessibility-tab'].map((id) => getByTestId(id));

    expect(tabs.every((tab) => tab !== null)).toBe(true);
    expect(tabs.map((tab) => tab?.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
  });

  it('should show the manual component and the markdown documents of the two other tabs', () => {
    expect(getByTestId('manual-panel')?.querySelector('app-instruction-manual')).not.toBeNull();
    expect(
      getByTestId('information-notice-panel')?.querySelector('[data-testid="information-notice-card"]')
    ).not.toBeNull();
    expect(getByTestId('accessibility-panel')?.querySelector('[data-testid="accessibility-card"]')).not.toBeNull();
    expect(contentServiceMock.getContent).toHaveBeenCalledWith('information-notice', 'en');
    expect(contentServiceMock.getContent).toHaveBeenCalledWith('accessibility', 'en');
  });
});
