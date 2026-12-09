import { DOCUMENTATION_CONTENT_NAMES } from './documentation-content.constantes';

/** Names of the markdown documents displayed by the documentation page; each one is a file per language. */
export type DocumentationContentName = (typeof DOCUMENTATION_CONTENT_NAMES)[number];

/** A link card of the documentation page, as described in `external-links.<lang>.json`. */
export interface ExternalLink {
  /** Unique identifier of the link, used for tracking and test ids. */
  id: string;
  title: string;
  /** Markdown text displayed under the title; empty when the file gives none. */
  description: string;
  /** Label of the button opening the link. */
  buttonLabel: string;
  /** Target of the button, always an `http(s)` URL. */
  url: string;
}
