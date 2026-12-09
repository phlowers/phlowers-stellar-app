import { Route } from 'workbox-routing';
import { DOCUMENTATION_CONTENT_CACHE_NAME } from './service-worker.constantes';
import {
  createDocumentationContentRoute,
  createDocumentationContentStrategy,
  isDocumentationContentUrl
} from './documentation-content';

vi.mock('workbox-expiration', () => ({
  ExpirationPlugin: vi.fn(function () {
    return {};
  })
}));

const ORIGIN = 'https://stellar.test';

describe('service worker documentation content', () => {
  beforeAll(() => {
    (self as unknown as Record<string, unknown>)['__WB_DISABLE_DEV_LOGS'] = true;
  });

  it.each([
    ['/content/documentation/information-notice.fr.md', true],
    ['/content/documentation/external-links.en.json', true],
    ['/content/other/file.md', false],
    ['/assets/content/documentation/file.md', false],
    ['https://other.test/content/documentation/file.md', false]
  ])('isDocumentationContentUrl %s -> %s', (url, expected) => {
    expect(isDocumentationContentUrl(new URL(url, ORIGIN), ORIGIN)).toBe(expected);
  });

  it('routes only documentation content GET requests to a network-first strategy using its own cache', () => {
    const strategy = createDocumentationContentStrategy();
    const route = createDocumentationContentRoute(ORIGIN, strategy);
    const matches = (url: string) =>
      route.match({
        url: new URL(url, ORIGIN),
        request: {} as Request,
        event: {} as ExtendableEvent,
        sameOrigin: true
      });

    expect(route).toBeInstanceOf(Route);
    expect(route.method).toBe('GET');
    expect(route.handler).toBe(strategy);
    expect(strategy.cacheName).toBe(DOCUMENTATION_CONTENT_CACHE_NAME);
    expect(matches('/content/documentation/accessibility.en.md')).toBe(true);
    expect(matches('/index.html')).toBe(false);
  });
});
