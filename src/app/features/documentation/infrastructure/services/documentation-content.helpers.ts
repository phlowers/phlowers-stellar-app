import { DOCUMENTATION_CONTENT_FOLDER, DOCUMENTATION_LINKS_FILE_NAME } from './documentation-content.constantes';
import { DocumentationContentName, ExternalLink } from './documentation-content.interfaces';

/** URL of the markdown document `name` in the language `lang`. */
export const buildDocumentationContentUrl = (name: DocumentationContentName, lang: string): string =>
  `${DOCUMENTATION_CONTENT_FOLDER}/${name}.${lang}.md`;

/** URL of the JSON file listing the link cards in the language `lang`. */
export const buildDocumentationLinksUrl = (lang: string): string =>
  `${DOCUMENTATION_CONTENT_FOLDER}/${DOCUMENTATION_LINKS_FILE_NAME}.${lang}.json`;

/**
 * Replaces the `{{ appName }}` placeholder of a markdown document by the application name. Done at runtime because
 * the deployment script only substitutes its placeholders in `.js` and `.json` files.
 */
export const applyDocumentationPlaceholders = (markdown: string, appName: string): string =>
  markdown.replaceAll(/\{\{\s*appName\s*\}\}/g, appName);

/**
 * True when a `Content-Type` header announces an HTML page. A server falling back to the SPA shell answers a missing
 * markdown file with `200` and HTML, which must not be mistaken for the document. A missing header is not HTML.
 */
export const isHtmlContentType = (contentType: string | null): boolean =>
  contentType?.toLowerCase().includes('text/html') ?? false;

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/** Only `http(s)` targets are allowed, so a customized file can never inject a `javascript:` link. */
const isHttpUrl = (value: string): boolean => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/**
 * Turns the content of a links file into link cards. Entries that are not objects, miss `id`, `title`, `buttonLabel`
 * or `url`, or whose `url` is not an `http(s)` URL are dropped, so one bad entry never hides the others. The
 * `{{ appName }}` placeholder is replaced in the texts.
 *
 * @param raw parsed JSON of the file
 * @param appName application name injected in the texts
 */
export const parseExternalLinks = (raw: unknown, appName: string): ExternalLink[] => {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.flatMap((entry: Record<string, unknown> | null): ExternalLink[] => {
    if (
      !entry ||
      !isNonEmptyString(entry['id']) ||
      !isNonEmptyString(entry['title']) ||
      !isNonEmptyString(entry['buttonLabel']) ||
      !isNonEmptyString(entry['url']) ||
      !isHttpUrl(entry['url'])
    ) {
      return [];
    }

    return [
      {
        id: entry['id'],
        title: applyDocumentationPlaceholders(entry['title'], appName),
        description: applyDocumentationPlaceholders(
          typeof entry['description'] === 'string' ? entry['description'] : '',
          appName
        ),
        buttonLabel: applyDocumentationPlaceholders(entry['buttonLabel'], appName),
        url: entry['url']
      }
    ];
  });
};
