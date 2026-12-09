import { PrecacheController, PrecacheRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { measureThroughputMbps } from '@services/app-update/network-rule.helpers';
import type { NetworkConnectionLike } from '@services/app-update/network-rule.interfaces';
import type { SizedManifestEntry } from '@services/app-update/storage-rule.interfaces';
import { CATALOG_CACHE_NAME, SHELL_URL } from './service-worker.constantes';
import type { CatalogCacheLike } from './service-worker.interfaces';
import { createDocumentationContentRoute, createDocumentationContentStrategy } from './documentation-content';
import { createCatalogRoute, createCatalogStrategy, isPrefetchCatalogsMessage, prefetchCatalogs } from './catalogs';
import {
  createSafeResponsePlugin,
  createShellNavigationHandler,
  createShellNavigationRoute,
  createDownloadLogPlugin,
  createSwLogger,
  runActivation,
  runGuardedInstall,
  toPrecacheEntry
} from './service-worker.helpers';

// Never call skipWaiting(): a new version only activates once every window of the app is closed.
const sw = self as unknown as ServiceWorkerGlobalScope;
// Replaced at build time by workbox-build injectManifest (entries carry url, revision, integrity and sizeBytes).
const manifest: SizedManifestEntry[] = (self as unknown as { __WB_MANIFEST: SizedManifestEntry[] }).__WB_MANIFEST;

const catalogCache: CatalogCacheLike = {
  has: async (url) => (await (await sw.caches.open(CATALOG_CACHE_NAME)).match(url)) !== undefined,
  delete: async (url) => (await sw.caches.open(CATALOG_CACHE_NAME)).delete(url)
};
const logger = createSwLogger(sw.clients);
const connectionOf = (): NetworkConnectionLike | undefined =>
  (sw.navigator as WorkerNavigator & { connection?: NetworkConnectionLike }).connection;
// Probe on the largest precached file: the same-origin download the update would perform anyway.
const probeUrl = [...manifest].sort((a, b) => (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0))[0]?.url;
const probe = (): Promise<number | null> =>
  probeUrl === undefined
    ? Promise.resolve(null)
    : measureThroughputMbps({
        fetchFn: (url, init) => fetch(url, init),
        url: new URL(probeUrl, sw.location.origin).href
      });
const controller = new PrecacheController({ plugins: [createSafeResponsePlugin(), createDownloadLogPlugin(logger)] });
controller.addToCacheList(manifest.map(toPrecacheEntry));
const catalogStrategy = createCatalogStrategy();
const documentationContentStrategy = createDocumentationContentStrategy();

sw.addEventListener('install', (event) => {
  event.waitUntil(
    runGuardedInstall({
      event,
      controller,
      entries: manifest,
      connection: connectionOf(),
      probe,
      storage: sw.navigator.storage,
      caches: sw.caches,
      clients: sw.clients,
      logger
    })
  );
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(runActivation({ event, controller, caches: sw.caches, clients: sw.clients, logger }));
});

sw.addEventListener('message', (event) => {
  if (!isPrefetchCatalogsMessage(event.data)) {
    return;
  }
  const message = event.data;
  event.waitUntil(
    prefetchCatalogs({
      message,
      event,
      origin: sw.location.origin,
      strategy: catalogStrategy,
      connection: connectionOf(),
      probe,
      storage: sw.navigator.storage,
      cache: catalogCache,
      logger
    }).then((result) => event.ports[0]?.postMessage(result))
  );
});

registerRoute(createCatalogRoute(sw.location.origin, catalogStrategy));
registerRoute(createDocumentationContentRoute(sw.location.origin, documentationContentStrategy));
// The navigation route must come first: PrecacheRoute also matches `/` and `/index.html` (default index mapping)
// and would bypass the 401/403 → /auth/relogin recovery when the cached shell is missing.
registerRoute(
  createShellNavigationRoute(
    createShellNavigationHandler({
      matchShell: () => controller.matchPrecache(SHELL_URL),
      fetch: (request) => fetch(request),
      origin: sw.location.origin
    })
  )
);
registerRoute(new PrecacheRoute(controller));
