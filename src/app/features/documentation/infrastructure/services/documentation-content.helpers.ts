import { DOCUMENTATION_CONTENT_FOLDER } from './documentation-content.constantes';
import { DocumentationContentName } from './documentation-content.interfaces';

/** URL of the markdown document `name` in the language `lang`. */
export const buildDocumentationContentUrl = (name: DocumentationContentName, lang: string): string =>
  `${DOCUMENTATION_CONTENT_FOLDER}/${name}.${lang}.md`;

/**
 * Replaces the `{{ appName }}` placeholder of a markdown document by the application name. Done at runtime because
 * the deployment script only substitutes its placeholders in `.js` and `.json` files.
 */
export const applyDocumentationPlaceholders = (markdown: string, appName: string): string =>
  markdown.replaceAll(/\{\{\s*appName\s*\}\}/g, appName);
