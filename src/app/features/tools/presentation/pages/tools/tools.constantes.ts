import { ToolItem } from './tools.interfaces';

/**
 * Tools of the page. `wind-pressure` and `ist-reduction` have their component (see `tools.component.html`); the other ones
 * are sample tools showing a "coming soon" placeholder, to be replaced by the real ones.
 */
export const TOOLS: readonly ToolItem[] = [
  {
    id: 'ist-reduction',
    titleKey: 'tools.items.ist-reduction.title',
    descriptionKey: 'tools.items.ist-reduction.description',
    accentColor: 'var(--secondary-400)'
  },
  {
    id: 'wind-pressure',
    titleKey: 'tools.items.wind-pressure.title',
    descriptionKey: 'tools.items.wind-pressure.description',
    accentColor: 'var(--grey-700)'
  },
  {
    id: 'support-explorer',
    titleKey: 'tools.items.support-explorer.title',
    descriptionKey: 'tools.items.support-explorer.description',
    accentColor: 'var(--tertiary-600)'
  }
];
