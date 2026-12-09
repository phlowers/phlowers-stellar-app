import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { provideMarkdown } from 'ngx-markdown';
import { of, throwError } from 'rxjs';
import { DocumentationContentService } from '@features/documentation/infrastructure/services/documentation-content.service';
import { LoggerService } from '@services/logger/logger.service';
import { MarkdownContentComponent } from './markdown-content.component';

describe('MarkdownContentComponent', () => {
  let fixture: ComponentFixture<MarkdownContentComponent>;
  let contentServiceMock: { getContent: ReturnType<typeof vi.fn> };
  let loggerMock: { error: ReturnType<typeof vi.fn> };

  const getByTestId = (id: string): HTMLElement | null => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);

  const render = async (): Promise<void> => {
    fixture = TestBed.createComponent(MarkdownContentComponent);
    fixture.componentRef.setInput('contentName', 'information-notice');
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    contentServiceMock = { getContent: vi.fn() };
    loggerMock = { error: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: {
            en: { 'documentation.content-unavailable': 'Unavailable' },
            fr: { 'documentation.content-unavailable': 'Indisponible' }
          },
          translocoConfig: { availableLangs: ['en', 'fr'], defaultLang: 'en' },
          preloadLangs: true
        }),
        MarkdownContentComponent
      ],
      providers: [
        provideMarkdown(),
        { provide: DocumentationContentService, useValue: contentServiceMock },
        { provide: LoggerService, useValue: loggerMock }
      ]
    }).compileComponents();
  });

  it('should render the markdown of the document in a card', async () => {
    contentServiceMock.getContent.mockReturnValue(of('### Section\n\n**Bold** text'));
    await render();

    expect(getByTestId('information-notice-card')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('h3')?.textContent).toBe('Section');
    expect(fixture.nativeElement.querySelector('strong')?.textContent).toBe('Bold');
    expect(contentServiceMock.getContent).toHaveBeenCalledWith('information-notice', 'en');
  });

  it('should open the links to other sites in a new tab, and keep the mailto links as they are', async () => {
    contentServiceMock.getContent.mockReturnValue(
      of('[CNIL](https://www.cnil.fr) and [mail](mailto:someone@example.org)')
    );
    await render();
    const [web, mail] = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('a'));

    expect(web.getAttribute('target')).toBe('_blank');
    expect(web.getAttribute('rel')).toContain('noopener');
    expect(mail.getAttribute('target')).toBeNull();
  });

  it('should reload the document when the language changes', async () => {
    contentServiceMock.getContent.mockImplementation((_name: string, lang: string) => of(`Text in ${lang}`));
    await render();
    TestBed.inject(TranslocoService).setActiveLang('fr');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(contentServiceMock.getContent).toHaveBeenLastCalledWith('information-notice', 'fr');
    expect(fixture.nativeElement.textContent).toContain('Text in fr');
  });

  it('should log the failure and show an unavailable message when the document cannot be loaded', async () => {
    contentServiceMock.getContent.mockReturnValue(throwError(() => new Error('404')));
    await render();

    expect(getByTestId('content-error')?.textContent?.trim()).toBe('Unavailable');
    expect(loggerMock.error).toHaveBeenCalledTimes(1);
  });
});
