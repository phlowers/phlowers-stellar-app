import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideMarkdown } from 'ngx-markdown';
import { of, throwError } from 'rxjs';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { InstructionManualComponent } from './instruction-manual.component';
import { DocumentationContentService } from '@features/documentation/infrastructure/services/documentation-content.service';
import { ExternalLink } from '@features/documentation/infrastructure/services/documentation-content.interfaces';
import { InstructionManualService } from '@features/documentation/infrastructure/services/instruction-manual.service';
import {
  MANUAL_PDF_DOWNLOAD_FILE_NAME,
  MANUAL_PDF_URL_FILE_NAME
} from '@features/documentation/infrastructure/services/instruction-manual.constantes';
import { ManualPdfInfo } from '@features/documentation/infrastructure/services/instruction-manual.model';
import { LoggerService } from '@services/logger/logger.service';

describe('InstructionManualComponent', () => {
  let fixture: ComponentFixture<InstructionManualComponent>;
  let serviceMock: { getPdfUrl: ReturnType<typeof vi.fn>; getPdfInfo: ReturnType<typeof vi.fn> };
  let contentServiceMock: { getLinks: ReturnType<typeof vi.fn> };
  let loggerMock: { error: ReturnType<typeof vi.fn> };

  const makeLink = (id: string): ExternalLink => ({
    id,
    title: `Title ${id}`,
    description: `Description ${id}`,
    buttonLabel: `Open ${id}`,
    url: `https://example.org/${id}`
  });

  const render = async (info: ManualPdfInfo): Promise<HTMLElement> => {
    serviceMock.getPdfInfo.mockReturnValue(of(info));
    fixture = TestBed.createComponent(InstructionManualComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  beforeEach(async () => {
    serviceMock = {
      getPdfUrl: vi.fn((lang: string) => `/docs/${lang}/${MANUAL_PDF_URL_FILE_NAME}`),
      getPdfInfo: vi.fn()
    };
    contentServiceMock = { getLinks: vi.fn(() => of([])) };
    loggerMock = { error: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: { 'instruction-manual.pdf-title': 'Download the PDF manual' },
            fr: { 'instruction-manual.pdf-title': 'Télécharger le manuel PDF' }
          },
          translocoConfig: { availableLangs: ['en', 'fr'], defaultLang: 'en' },
          preloadLangs: true
        }),
        InstructionManualComponent
      ],
      providers: [
        provideMarkdown(),
        { provide: InstructionManualService, useValue: serviceMock },
        { provide: DocumentationContentService, useValue: contentServiceMock },
        { provide: LoggerService, useValue: loggerMock }
      ]
    }).compileComponents();
  });

  it('should render the PDF and online manual cards', async () => {
    const element = await render({ sizeBytes: null, lastModified: null });

    expect(element.querySelectorAll('app-card')).toHaveLength(2);
    expect(element.querySelector('[data-testid="pdf-card"] h2')?.textContent).toContain('Download the PDF manual');
  });

  it('should render one link card per link of the links file, after the manual cards', async () => {
    contentServiceMock.getLinks.mockReturnValue(of([makeLink('first'), makeLink('second')]));
    const element = await render({ sizeBytes: null, lastModified: null });

    expect(contentServiceMock.getLinks).toHaveBeenCalledWith('en');
    expect(element.querySelectorAll('app-external-link-card')).toHaveLength(2);
    expect(element.querySelector('[data-testid="link-btn-second"]')?.getAttribute('href')).toBe(
      'https://example.org/second'
    );
  });

  it('should keep the manual cards and log the failure when the links file cannot be loaded', async () => {
    contentServiceMock.getLinks.mockReturnValue(throwError(() => new Error('404')));
    const element = await render({ sizeBytes: null, lastModified: null });

    expect(element.querySelectorAll('app-external-link-card')).toHaveLength(0);
    expect(element.querySelector('[data-testid="pdf-card"]')).not.toBeNull();
    expect(loggerMock.error).toHaveBeenCalledTimes(1);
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
});
