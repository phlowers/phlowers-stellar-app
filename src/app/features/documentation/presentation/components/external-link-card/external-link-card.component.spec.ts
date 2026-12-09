import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideMarkdown } from 'ngx-markdown';
import { ExternalLink } from '@features/documentation/infrastructure/services/documentation-content.interfaces';
import { ExternalLinkCardComponent } from './external-link-card.component';

describe('ExternalLinkCardComponent', () => {
  let fixture: ComponentFixture<ExternalLinkCardComponent>;

  const link: ExternalLink = {
    id: 'sharepoint',
    title: 'Access the SharePoint',
    description: 'Available:\n\n- News\n- Webinars',
    buttonLabel: 'Open the SharePoint',
    url: 'https://example.org/site'
  };

  const render = async (value: ExternalLink): Promise<HTMLElement> => {
    fixture = TestBed.createComponent(ExternalLinkCardComponent);
    fixture.componentRef.setInput('link', value);
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExternalLinkCardComponent],
      providers: [provideMarkdown()]
    }).compileComponents();
  });

  it('should show the title and render the markdown description', async () => {
    const element = await render(link);

    expect(element.querySelector('[data-testid="link-card-sharepoint"] h2')?.textContent).toBe('Access the SharePoint');
    expect(Array.from(element.querySelectorAll('li')).map((item) => item.textContent)).toEqual(['News', 'Webinars']);
  });

  it('should open the link in a new tab from an always enabled button', async () => {
    const element = await render(link);
    const button = element.querySelector<HTMLAnchorElement>('[data-testid="link-btn-sharepoint"]');

    expect(button?.getAttribute('href')).toBe('https://example.org/site');
    expect(button?.getAttribute('target')).toBe('_blank');
    expect(button?.getAttribute('rel')).toContain('noopener');
    expect(button?.hasAttribute('disabled')).toBe(false);
    expect(button?.textContent).toContain('Open the SharePoint');
  });

  it('should not render a description block when the link has none', async () => {
    const element = await render({ ...link, description: '' });

    expect(element.querySelector('markdown')).toBeNull();
  });
});
