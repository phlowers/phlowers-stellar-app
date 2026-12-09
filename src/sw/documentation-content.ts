import { ExpirationPlugin } from 'workbox-expiration';
import type { WorkboxPlugin } from 'workbox-core/types';
import { Route } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';
import {
  DOCUMENTATION_CONTENT_CACHE_MAX_ENTRIES,
  DOCUMENTATION_CONTENT_CACHE_NAME,
  DOCUMENTATION_CONTENT_NETWORK_TIMEOUT_SECONDS,
  DOCUMENTATION_CONTENT_PATH_PREFIX
} from './service-worker.constantes';
import { createSafeResponsePlugin } from './service-worker.helpers';

/** Same-origin `/content/documentation/<file>`: the notices and link cards editable at deployment time. */
export function isDocumentationContentUrl(url: URL, origin: string): boolean {
  return url.origin === origin && url.pathname.startsWith(DOCUMENTATION_CONTENT_PATH_PREFIX);
}

/** Rejects HTML fallback pages so they cannot replace cached documentation files. */
export function createDocumentationContentCachePlugin(): WorkboxPlugin {
  return {
    cacheWillUpdate: ({ response }) => {
      const contentType = response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();
      return Promise.resolve(contentType === 'text/html' ? null : response);
    }
  };
}

/**
 * Network-first strategy: a deployment edit shows up as soon as the network answers, the last good copy is served
 * when offline or slow. Redirected (e.g. OIDC login page), non-OK, or HTML responses are never cached.
 */
export function createDocumentationContentStrategy(): NetworkFirst {
  return new NetworkFirst({
    cacheName: DOCUMENTATION_CONTENT_CACHE_NAME,
    networkTimeoutSeconds: DOCUMENTATION_CONTENT_NETWORK_TIMEOUT_SECONDS,
    plugins: [
      createSafeResponsePlugin(),
      createDocumentationContentCachePlugin(),
      new ExpirationPlugin({ maxEntries: DOCUMENTATION_CONTENT_CACHE_MAX_ENTRIES })
    ]
  });
}

export function createDocumentationContentRoute(origin: string, strategy: NetworkFirst): Route {
  return new Route(({ url }) => isDocumentationContentUrl(url, origin), strategy, 'GET');
}
