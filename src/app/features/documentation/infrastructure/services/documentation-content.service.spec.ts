import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@src/environments/environment';
import { DOCUMENTATION_CONTENT_NAMES } from './documentation-content.constantes';
import { DocumentationContentService } from './documentation-content.service';
import { ExternalLink } from './documentation-content.interfaces';
import { parseExternalLinks } from './documentation-content.helpers';

const SUPPORTED_LANGS = ['en', 'fr'];

/** Synthetic links for tests only: no link is configured by default in the shipped `external-links.<lang>.json`. */
const FAKE_LINKS = [
  {
    id: 'fake-portal',
    title: 'Fake portal of {{ appName }}',
    description: 'Fake description:\n\n- First item\n- Second item',
    buttonLabel: 'Open the fake portal',
    url: 'https://example.org/fake-portal'
  },
  { id: 'fake-wiki', title: 'Fake wiki', buttonLabel: 'Open the fake wiki', url: 'http://example.org/fake-wiki' }
];

describe('DocumentationContentService', () => {
  let service: DocumentationContentService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DocumentationContentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should load the document of the requested language and replace the app name placeholder', () => {
    let result = '';
    service.getContent('information-notice', 'en').subscribe((markdown) => (result = markdown));

    const request = http.expectOne('content/documentation/information-notice.en.md');
    expect(request.request.responseType).toBe('text');
    request.flush('Welcome to {{ appName }}');

    expect(result).toBe(`Welcome to ${environment.appName}`);
  });

  it('should fall back to the French document when the requested language is missing', () => {
    let result = '';
    service.getContent('accessibility', 'de').subscribe((markdown) => (result = markdown));

    http
      .expectOne('content/documentation/accessibility.de.md')
      .flush('missing', { status: 404, statusText: 'Not Found' });
    http.expectOne('content/documentation/accessibility.fr.md').flush('Contenu');

    expect(result).toBe('Contenu');
  });

  it('should fall back to the French document when the requested language is answered with the SPA HTML shell', () => {
    let result = '';
    service.getContent('accessibility', 'de').subscribe((markdown) => (result = markdown));

    http
      .expectOne('content/documentation/accessibility.de.md')
      .flush('<!doctype html><html></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    http
      .expectOne('content/documentation/accessibility.fr.md')
      .flush('Contenu', { headers: { 'Content-Type': 'text/markdown' } });

    expect(result).toBe('Contenu');
  });

  it('should fail when the French document is answered with the SPA HTML shell', () => {
    let failed = false;
    let emitted = false;
    service.getContent('accessibility', 'fr').subscribe({ next: () => (emitted = true), error: () => (failed = true) });

    http
      .expectOne('content/documentation/accessibility.fr.md')
      .flush('<!doctype html><html></html>', { headers: { 'Content-Type': 'text/html' } });

    expect(emitted).toBe(false);
    expect(failed).toBe(true);
  });

  it('should fail when the French document cannot be loaded either', () => {
    let failed = false;
    service.getContent('accessibility', 'fr').subscribe({ error: () => (failed = true) });

    http
      .expectOne('content/documentation/accessibility.fr.md')
      .flush('missing', { status: 404, statusText: 'Not Found' });

    expect(failed).toBe(true);
  });

  it('should load the links of the requested language and drop the invalid entries', () => {
    let result: ExternalLink[] = [];
    service.getLinks('en').subscribe((links) => (result = links));

    http.expectOne('content/documentation/external-links.en.json').flush([
      { id: 'a', title: 'A', buttonLabel: 'Open', url: 'https://example.org' },
      { id: 'b', title: 'B', buttonLabel: 'Open', url: 'javascript:alert(1)' }
    ]);

    expect(result.map((link) => link.id)).toEqual(['a']);
  });

  it('should load several links in order and apply the app name placeholder', () => {
    let result: ExternalLink[] = [];
    service.getLinks('en').subscribe((links) => (result = links));

    http.expectOne('content/documentation/external-links.en.json').flush(FAKE_LINKS);

    expect(result.map((link) => link.id)).toEqual(['fake-portal', 'fake-wiki']);
    expect(result[0].title).toBe(`Fake portal of ${environment.appName}`);
    expect(result[1].description).toBe('');
  });

  it('should fall back to the French links when the requested language is missing', () => {
    let result: ExternalLink[] = [];
    service.getLinks('de').subscribe((links) => (result = links));

    http
      .expectOne('content/documentation/external-links.de.json')
      .flush('missing', { status: 404, statusText: 'Not Found' });
    http
      .expectOne('content/documentation/external-links.fr.json')
      .flush([{ id: 'fr', title: 'FR', buttonLabel: 'Ouvrir', url: 'https://example.org' }]);

    expect(result.map((link) => link.id)).toEqual(['fr']);
  });

  it.each(DOCUMENTATION_CONTENT_NAMES.flatMap((name) => SUPPORTED_LANGS.map((lang) => [name, lang])))(
    'should ship the %s document in %s as a non-empty public asset',
    (name, lang) => {
      const path = join(process.cwd(), 'public', 'content', 'documentation', `${name}.${lang}.md`);

      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path, 'utf8').trim().length).toBeGreaterThan(0);
    }
  );

  it.each(SUPPORTED_LANGS)('should ship a links file in %s whose entries are all valid', (lang) => {
    const path = join(process.cwd(), 'public', 'content', 'documentation', `external-links.${lang}.json`);
    const raw: unknown[] = JSON.parse(readFileSync(path, 'utf8'));

    expect(Array.isArray(raw)).toBe(true);
    expect(parseExternalLinks(raw, 'Stellar')).toHaveLength(raw.length);
  });
});
