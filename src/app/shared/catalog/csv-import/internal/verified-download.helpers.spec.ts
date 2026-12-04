/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { createSHA256 } from 'hash-wasm';
import { downloadAndHash } from './verified-download.helpers';

async function sha256Hex(text: string): Promise<string> {
  const hasher = await createSHA256();
  hasher.init();
  hasher.update(new TextEncoder().encode(text));
  return hasher.digest('hex');
}

const encoder = new TextEncoder();

// jsdom has no `ReadableStream`: a fake response whose body reader behaves like fetch's on abort (a pending
// read rejects with the abort reason). `send` and `end` deliver the body when the test decides.
interface ReadResult {
  done: boolean;
  value?: Uint8Array;
}

function controlledFetcher() {
  const queued: ReadResult[] = [];
  let waiting: { resolve: (result: ReadResult) => void; reject: (reason: unknown) => void } | null = null;
  const deliver = (result: ReadResult) => {
    if (waiting) {
      waiting.resolve(result);
      waiting = null;
    } else {
      queued.push(result);
    }
  };
  const reader = {
    read: () =>
      queued.length > 0
        ? Promise.resolve(queued.shift()!)
        : new Promise<ReadResult>((resolve, reject) => {
            waiting = { resolve, reject };
          })
  };
  const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
    init.signal?.addEventListener('abort', () => waiting?.reject(init.signal?.reason));
    return { ok: true, body: { getReader: () => reader } } as unknown as Response;
  });
  return {
    fetcher,
    send: (text: string) => deliver({ done: false, value: encoder.encode(text) }),
    end: () => deliver({ done: true })
  };
}

describe('downloadAndHash', () => {
  it('downloads the content once and returns its SHA-256 hex digest alongside the raw bytes', async () => {
    const content = 'name,value\nfoo,1\n';
    const fetcher = vi.fn().mockResolvedValue(new Response(content, { status: 200 }));

    const result = await downloadAndHash('http://x/catalog.csv', { fetcher });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('http://x/catalog.csv', { signal: expect.any(AbortSignal) });
    expect(await result.blob.text()).toBe(content);
    expect(result.hash).toBe(await sha256Hex(content));
  });

  it('rejects with a descriptive error when the HTTP response is not OK', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('boom', { status: 404 }));

    await expect(downloadAndHash('http://x/missing.csv', { fetcher })).rejects.toThrow(
      'Failed to fetch http://x/missing.csv: HTTP 404'
    );
  });

  it('falls back to buffering the whole response when no streamable body is exposed', async () => {
    const content = 'a,b\n1,2\n';
    const fakeResponse = {
      ok: true,
      body: undefined,
      arrayBuffer: vi.fn().mockResolvedValue(new TextEncoder().encode(content).buffer)
    } as unknown as Response;
    const fetcher = vi.fn().mockResolvedValue(fakeResponse);

    const result = await downloadAndHash('http://x/catalog.csv', { fetcher });

    expect(await result.blob.text()).toBe(content);
    expect(result.hash).toBe(await sha256Hex(content));
  });

  it('defaults to globalThis.fetch when no fetcher is injected', async () => {
    const content = 'x,y\n1,2\n';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(content, { status: 200 }));

    const result = await downloadAndHash('http://x/default.csv');

    expect(fetchSpy).toHaveBeenCalledWith('http://x/default.csv', { signal: expect.any(AbortSignal) });
    expect(result.hash).toBe(await sha256Hex(content));

    fetchSpy.mockRestore();
  });

  it('reports the total number of bytes received after each chunk', async () => {
    const { fetcher, send, end } = controlledFetcher();
    const onProgress = vi.fn();

    const download = downloadAndHash('http://x/catalog.csv', { fetcher, onProgress });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
    send('name,value\n');
    send('foo,1\n');
    end();
    await download;

    expect(onProgress.mock.calls).toEqual([[11], [17]]);
  });

  describe('stall limit', () => {
    const STALL_MS = 1000;
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('aborts when the server never answers', async () => {
      const fetcher = vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
          })
      );

      const download = downloadAndHash('http://x/catalog.csv', { fetcher, stallTimeoutMs: STALL_MS });
      const rejection = expect(download).rejects.toThrow('no data received from http://x/catalog.csv for 1000 ms');
      await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(STALL_MS);

      await rejection;
    });

    it('aborts when the body stops arriving halfway', async () => {
      const { fetcher, send } = controlledFetcher();

      const download = downloadAndHash('http://x/catalog.csv', { fetcher, stallTimeoutMs: STALL_MS });
      const rejection = expect(download).rejects.toThrow('no data received from http://x/catalog.csv for 1000 ms');
      await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
      send('name,value\n');
      await vi.advanceTimersByTimeAsync(STALL_MS);

      await rejection;
    });

    it('never cuts off a slow download that keeps receiving data', async () => {
      const { fetcher, send, end } = controlledFetcher();
      const parts = ['name,value\n', 'foo,1\n', 'bar,2\n', 'baz,3\n'];

      const download = downloadAndHash('http://x/catalog.csv', { fetcher, stallTimeoutMs: STALL_MS });
      await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
      // Each gap stays under the limit while the whole download lasts more than three times longer.
      for (const part of parts) {
        await vi.advanceTimersByTimeAsync(STALL_MS - 200);
        send(part);
      }
      end();
      const result = await download;

      expect(await result.blob.text()).toBe(parts.join(''));
      expect(result.hash).toBe(await sha256Hex(parts.join('')));
    });
  });
});
