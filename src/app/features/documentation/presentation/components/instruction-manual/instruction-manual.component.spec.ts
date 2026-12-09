import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { InstructionManualComponent } from './instruction-manual.component';
import { InstructionManualService } from '@features/instruction-manual/infrastructure/services/instruction-manual.service';
import {
  MANUAL_PDF_DOWNLOAD_FILE_NAME,
  MANUAL_PDF_URL_FILE_NAME
} from '@features/instruction-manual/infrastructure/services/instruction-manual.constantes';
import { ManualPdfInfo } from '@features/instruction-manual/infrastructure/services/instruction-manual.model';
import { environment } from '@src/environments/environment';

describe('InstructionManualComponent', () => {
  let fixture: ComponentFixture<InstructionManualComponent>;
  let serviceMock: { getPdfUrl: ReturnType<typeof vi.fn>; getPdfInfo: ReturnType<typeof vi.fn> };

  const render = async (info: ManualPdfInfo): Promise<HTMLElement> => {
    serviceMock.getPdfInfo.mockReturnValue(of(info));
    fixture = TestBed.createComponent(InstructionManualComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  beforeEach(async () => {
    serviceMock = {
      getPdfUrl: vi.fn((lang: string) => `/docs/${lang}/${MANUAL_PDF_URL_FILE_NAME}`),
      getPdfInfo: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'instruction-manual.intro-title': 'Welcome',
              'instruction-manual.intro-text': 'Get started with {{ appName }}.',
              'instruction-manual.pdf-title': 'Download the PDF manual'
            },
            fr: { 'instruction-manual.intro-title': 'Bienvenue' }
          },
          translocoConfig: { availableLangs: ['en', 'fr'], defaultLang: 'en' },
          preloadLangs: true
        }),
        InstructionManualComponent
      ],
      providers: [{ provide: InstructionManualService, useValue: serviceMock }]
    }).compileComponents();
  });

  it('should render the intro card and the three cards of the user manual tab', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });

    expect(element.querySelectorAll('app-card')).toHaveLength(4);
    expect(element.querySelector('h1')?.textContent).toContain('Welcome');
  });

  it('should inject the application name into the intro text', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });
    expect(element.querySelector('.instruction-manual__card--intro p')?.textContent).toBe(
      `Get started with ${environment.appName}.`
    );
  });

  it('should link the download button to the PDF of the active language', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });
    const button = element.querySelector<HTMLAnchorElement>('[data-testid="pdf-download-btn"]');

    expect(button?.getAttribute('href')).toBe(`/docs/en/${MANUAL_PDF_URL_FILE_NAME}`);
    expect(button?.getAttribute('download')).toBe(MANUAL_PDF_DOWNLOAD_FILE_NAME);
  });

  it('should display the file name, size and update date of the PDF', async () => {
    const element = await render({ sizeBytes: 2.5 * 1024 * 1024, lastModified: new Date(2026, 9, 14) });

    expect(element.querySelector('[data-testid="pdf-file-name"]')?.textContent).toBe(MANUAL_PDF_DOWNLOAD_FILE_NAME);
    expect(element.querySelector('[data-testid="pdf-size"]')?.textContent).toMatch(/2[.,]5/);
    expect(element.querySelector('[data-testid="pdf-update-date"]')?.textContent).toBe('14/10/2026');
  });

  it('should display a dash when size and date are unknown', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });

    expect(element.querySelector('[data-testid="pdf-size"]')?.textContent).toBe('—');
    expect(element.querySelector('[data-testid="pdf-update-date"]')?.textContent).toBe('—');
  });

  it('should open the online manual in a new tab', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });
    const button = element.querySelector<HTMLAnchorElement>('[data-testid="online-manual-btn"]');

    expect(button?.getAttribute('href')).toBe('/docs/index.html');
    expect(button?.getAttribute('target')).toBe('_blank');
  });

  it('should open the Celeste SharePoint home page in a new window', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });
    const button = element.querySelector<HTMLAnchorElement>('[data-testid="sharepoint-btn"]');

    expect(button?.getAttribute('href')).toBe('https://sharepoint-interne.rte-france.com/sites/Celeste');
    expect(button?.getAttribute('target')).toBe('_blank');
    expect(button?.getAttribute('rel')).toContain('noopener');
    expect(button?.hasAttribute('disabled')).toBe(false);
  });

  it('should list the five kinds of information available on the SharePoint', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });

    expect(element.querySelectorAll('[data-testid="sharepoint-items"] li')).toHaveLength(5);
  });

  it('should show the three tabs with the user manual selected by default', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });
    const tabs = ['manual-tab', 'information-notice-tab', 'accessibility-tab'].map((id) =>
      element.querySelector<HTMLElement>(`[data-testid="${id}"]`)
    );

    expect(tabs.every((tab) => tab !== null)).toBe(true);
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(tabs[1]?.getAttribute('aria-selected')).toBe('false');
    expect(tabs[2]?.getAttribute('aria-selected')).toBe('false');
  });

  it('should show the accessibility placeholder message when opening the accessibility tab', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });

    element.querySelector<HTMLElement>('[data-testid="accessibility-tab"]')?.click();
    fixture.detectChanges();

    expect(element.querySelector('[data-testid="accessibility-panel"]')?.textContent).toContain(
      'instruction-manual.accessibility-placeholder'
    );
  });
});
