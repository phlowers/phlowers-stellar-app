/** Loading state of a markdown document. */
export interface MarkdownContentState {
  status: 'loading' | 'ready' | 'error';
  /** Markdown source, empty until the document is loaded. */
  markdown: string;
}
