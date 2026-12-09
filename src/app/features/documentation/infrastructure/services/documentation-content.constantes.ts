/**
 * Folder of the markdown documents, relative to the base href like the translation files. Documents are static
 * assets of `public/` (precached with the app) named `<name>.<lang>.md`.
 */
export const DOCUMENTATION_CONTENT_FOLDER = 'content/documentation';
/** Language of the document used when the one of the active language does not exist. */
export const DEFAULT_DOCUMENTATION_CONTENT_LANG = 'fr';
/** Documents displayed by the documentation page; the type `DocumentationContentName` is derived from this list. */
export const DOCUMENTATION_CONTENT_NAMES = ['information-notice', 'accessibility'] as const;
