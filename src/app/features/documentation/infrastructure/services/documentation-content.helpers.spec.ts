import {
  applyDocumentationPlaceholders,
  buildDocumentationContentUrl,
  buildDocumentationLinksUrl,
  isHtmlContentType,
  parseExternalLinks
} from './documentation-content.helpers';

const validLink = {
  id: 'sharepoint',
  title: 'Title',
  description: 'Some **markdown**',
  buttonLabel: 'Open',
  url: 'https://example.org/site'
};

describe('documentation content helpers', () => {
  it('should build the url of the links file from the language', () => {
    expect(buildDocumentationLinksUrl('en')).toBe('content/documentation/external-links.en.json');
  });

  it('should parse every valid link of the file, in order', () => {
    const links = parseExternalLinks([validLink, { ...validLink, id: 'second', url: 'http://example.org' }], 'Stellar');

    expect(links.map((link) => link.id)).toEqual(['sharepoint', 'second']);
    expect(links[0]).toEqual(validLink);
  });

  it('should replace the app name placeholder in the texts of a link', () => {
    const [link] = parseExternalLinks(
      [{ ...validLink, title: 'About {{ appName }}', description: '{{appName}}', buttonLabel: 'Open {{ appName }}' }],
      'Stellar'
    );

    expect([link.title, link.description, link.buttonLabel]).toEqual(['About Stellar', 'Stellar', 'Open Stellar']);
  });

  it('should default the description to an empty text', () => {
    const { description: _description, ...withoutDescription } = validLink;

    expect(parseExternalLinks([withoutDescription], 'Stellar')[0].description).toBe('');
  });

  it('should drop invalid entries without hiding the valid ones', () => {
    const links = parseExternalLinks(
      [
        null,
        'text',
        { ...validLink, id: '' },
        { ...validLink, id: 'no-title', title: undefined },
        { ...validLink, id: 'no-button', buttonLabel: ' ' },
        { ...validLink, id: 'script', url: 'javascript:alert(1)' },
        { ...validLink, id: 'relative', url: '/docs/index.html' },
        validLink
      ],
      'Stellar'
    );

    expect(links.map((link) => link.id)).toEqual(['sharepoint']);
  });

  it('should return no link when the file is not a list', () => {
    expect(parseExternalLinks({ links: [validLink] }, 'Stellar')).toEqual([]);
    expect(parseExternalLinks(null, 'Stellar')).toEqual([]);
  });

  it('should build the url of a document from its name and language', () => {
    expect(buildDocumentationContentUrl('information-notice', 'fr')).toBe(
      'content/documentation/information-notice.fr.md'
    );
  });

  it('should detect an HTML content type and accept any other or missing one', () => {
    expect(isHtmlContentType('text/html; charset=utf-8')).toBe(true);
    expect(isHtmlContentType('TEXT/HTML')).toBe(true);
    expect(isHtmlContentType('text/markdown')).toBe(false);
    expect(isHtmlContentType('text/plain')).toBe(false);
    expect(isHtmlContentType(null)).toBe(false);
  });

  it('should replace every appName placeholder, whatever the inner spacing', () => {
    expect(applyDocumentationPlaceholders('{{ appName }} and {{appName}}', 'Stellar')).toBe('Stellar and Stellar');
  });

  it('should leave a markdown without placeholder untouched', () => {
    expect(applyDocumentationPlaceholders('Nothing to replace {APP_NAME}', 'Stellar')).toBe(
      'Nothing to replace {APP_NAME}'
    );
  });
});
