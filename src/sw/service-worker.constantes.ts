/** App shell served for every navigation. */
export const SHELL_URL = '/index.html';

/** Recovery endpoint (clears the local OIDC session, then signs in again); handled by Apache, never by the app. */
export const RELOGIN_URL = '/auth/relogin';

/** Raw statuses Apache answers a navigation with when the session is stale. */
export const AUTH_ERROR_STATUSES: readonly number[] = [401, 403];

/** Caches of the previous update system (`app-assets`, `app-assets-v-*`, `app-assets-control`). */
export const LEGACY_CACHE_PREFIX = 'app-assets';

/** Navigations never served from the shell: the browser handles them natively (OIDC, docs, data, config). */
export const NAVIGATION_DENYLIST: readonly RegExp[] = [
  /^\/auth(\/|$)/,
  /^\/docs(\/|$)/,
  /^\/data\//,
  /^\/assets\/config\//,
  /^\/content\/documentation\//,
  /^\/assets_list\.json$/,
  /^\/catalog-manifest\.json$/,
  /^\/version\.json$/
];

export {
  CATALOG_CACHE_NAME,
  PREFETCH_CATALOGS_MESSAGE_TYPE,
  SW_INSTALL_REFUSED_MESSAGE_TYPE,
  SW_LOG_MESSAGE_TYPE
} from '@services/app-update/sw-messages.constantes';

/**
 * Deployment-editable documentation notices and link cards (`content/documentation/**`). They are excluded from the
 * precache (see `PRECACHE_IGNORES`) because editing them after the manifest is generated would break the pinned
 * integrity; they are cached at runtime instead (network first, cache when offline).
 */
export const DOCUMENTATION_CONTENT_PATH_PREFIX = '/content/documentation/';
export const DOCUMENTATION_CONTENT_CACHE_NAME = 'stellar-documentation-content-v1';
/** 6 files today (information notice, accessibility and link cards, in 2 languages); room for new documents. */
export const DOCUMENTATION_CONTENT_CACHE_MAX_ENTRIES = 20;
/** Seconds before an unresponsive network falls back to the cached copy. */
export const DOCUMENTATION_CONTENT_NETWORK_TIMEOUT_SECONDS = 3;

/** 6 catalogs x 2 versions (the active one and the one prefetched for the next start). */
export const CATALOG_CACHE_MAX_ENTRIES = 12;
export const CATALOG_PATH_PREFIX = '/data/';
export const CATALOG_VERSION_PARAM = 'v';
