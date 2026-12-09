import { DOCUMENTATION_CONTENT_NAMES } from './documentation-content.constantes';

/** Names of the markdown documents displayed by the documentation page; each one is a file per language. */
export type DocumentationContentName = (typeof DOCUMENTATION_CONTENT_NAMES)[number];
