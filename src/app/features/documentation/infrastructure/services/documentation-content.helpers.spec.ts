import { applyDocumentationPlaceholders, buildDocumentationContentUrl } from './documentation-content.helpers';

describe('documentation content helpers', () => {
  it('should build the url of a document from its name and language', () => {
    expect(buildDocumentationContentUrl('information-notice', 'fr')).toBe(
      'content/documentation/information-notice.fr.md'
    );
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
