import { environment } from '@src/environments/environment';
import { buildManualPdfDownloadName, buildManualPdfServedName } from './instruction-manual.helpers';
import { ManualPdfInfo } from './instruction-manual.model';

/** Entry point of the static Sphinx site, served by Apache next to the app. */
export const ONLINE_MANUAL_URL = '/docs/index.html';
/** Home page of the Celeste SharePoint, opened in a new browser window (RG.MOD.SHA-BTN.3). */
export const SHAREPOINT_URL = 'https://sharepoint-interne.rte-france.com/sites/Celeste';
/** Translation keys of the items listed in the SharePoint card, in display order. */
export const SHAREPOINT_ITEM_KEYS = [
  'instruction-manual.sharepoint-item-news',
  'instruction-manual.sharepoint-item-faq',
  'instruction-manual.sharepoint-item-documents',
  'instruction-manual.sharepoint-item-webinars',
  'instruction-manual.sharepoint-item-training-materials'
] as const;
/** Tabs of the documentation page; the first one is opened by default. */
export const DOCUMENTATION_TABS = {
  manual: 'manual',
  informationNotice: 'information-notice',
  accessibility: 'accessibility'
} as const;
/**
 * Name of the PDF built by `make simplepdf`, whatever the language.
 * It carries the app name (Stellar, Celeste...) but no version: an app installed before a release keeps its old
 * bundle until the user accepts the update, so a versioned URL would point to a PDF the server no longer publishes.
 * The server revalidates the file so a new release never serves a cached older manual.
 */
export const MANUAL_PDF_URL_FILE_NAME = buildManualPdfServedName(environment.appName);
/** Name proposed to the user when saving the PDF, with the app name and version. */
export const MANUAL_PDF_DOWNLOAD_FILE_NAME = buildManualPdfDownloadName(environment.appName, environment.version);

export const UNKNOWN_PDF_INFO: ManualPdfInfo = { sizeBytes: null, lastModified: null };
