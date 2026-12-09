import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@src/environments/environment';
import { DOCUMENTATION_CONTENT_NAMES } from './documentation-content.constantes';
import { DocumentationContentService } from './documentation-content.service';

const SUPPORTED_LANGS = ['en', 'fr'];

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

  it('should fail when the French document cannot be loaded either', () => {
    let failed = false;
    service.getContent('accessibility', 'fr').subscribe({ error: () => (failed = true) });

    http
      .expectOne('content/documentation/accessibility.fr.md')
      .flush('missing', { status: 404, statusText: 'Not Found' });

    expect(failed).toBe(true);
  });

  it.each(DOCUMENTATION_CONTENT_NAMES.flatMap((name) => SUPPORTED_LANGS.map((lang) => [name, lang])))(
    'should ship the %s document in %s as a non-empty public asset',
    (name, lang) => {
      const path = join(process.cwd(), 'public', 'content', 'documentation', `${name}.${lang}.md`);

      expect(existsSync(path)).toBe(true);
      expect(readFileSync(path, 'utf8').trim().length).toBeGreaterThan(0);
    }
  );
});
