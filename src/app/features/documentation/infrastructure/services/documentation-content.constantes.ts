/**
 * Folder of the markdown documents, relative to the base href like the translation files. Documents are static
 * assets of `public/` named `<name>.<lang>.md`. They can be edited at deployment, so the service worker does not
 * precache them: it serves them network first with a runtime cache for offline use (`src/sw/documentation-content.ts`).
 */
export const DOCUMENTATION_CONTENT_FOLDER = 'content/documentation';
/** Language of the document used when the one of the active language does not exist. */
export const DEFAULT_DOCUMENTATION_CONTENT_LANG = 'fr';
/** Documents displayed by the documentation page; the type `DocumentationContentName` is derived from this list. */
export const DOCUMENTATION_CONTENT_NAMES = ['information-notice', 'accessibility'] as const;
/** Name of the JSON file (one per language) listing the link cards of the user manual tab. */
export const DOCUMENTATION_LINKS_FILE_NAME = 'external-links';
