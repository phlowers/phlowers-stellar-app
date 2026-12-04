/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { createSHA256 } from 'hash-wasm';

/** Minimal `fetch` signature used here — kept narrow to ease testing. */
export type DownloadFetcher = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Longest time a download may go without receiving anything (the response headers, then each chunk of the body)
 * before it is aborted. It limits silence, not the total time: a slow but steady download of a large catalog is
 * never cut off, while one that stops answering no longer blocks startup forever.
 */
export const DOWNLOAD_STALL_TIMEOUT_MS = 30_000;

/** Optional dependencies and hooks of `downloadAndHash`. */
export interface DownloadOptions {
  // Defaults to the global `fetch`; injectable to ease testing.
  fetcher?: DownloadFetcher;
  // Defaults to `DOWNLOAD_STALL_TIMEOUT_MS`.
  stallTimeoutMs?: number;
  // Called after each chunk of the body with the total number of bytes received so far.
  onProgress?: (receivedBytes: number) => void;
}

/** Result of a single verified download: the raw bytes and their SHA-256 hex digest. */
export interface DownloadAndHashResult {
  blob: Blob;
  hash: string;
}

/**
 * Downloads `url` exactly once, incrementally hashing the response body
 * while buffering it, and returns both the downloaded content (as a `Blob`,
 * ready for `Papa.parse`/`JSON.parse`) and its SHA-256 hex digest.
 *
 * @remarks
 * A single network round-trip serves both hash verification and parsing —
 * the catalog must never be downloaded twice, and its active version must
 * never be replaced by content that has not been fully downloaded and
 * verified first (see `run-worker-import.helpers.ts`).
 *
 * Aborted with an error when nothing is received for `stallTimeoutMs` (see `DOWNLOAD_STALL_TIMEOUT_MS`).
 */
export async function downloadAndHash(url: string, options: DownloadOptions = {}): Promise<DownloadAndHashResult> {
  const { fetcher = (u, init) => fetch(u, init), stallTimeoutMs = DOWNLOAD_STALL_TIMEOUT_MS, onProgress } = options;

  // Created before the download so that the stall timer only measures network silence.
  const hasher = await createSHA256();
  hasher.init();

  const controller = new AbortController();
  let stallTimer: ReturnType<typeof setTimeout> | undefined;
  const restartStallTimer = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => {
      controller.abort(new Error(`Download stalled: no data received from ${url} for ${stallTimeoutMs} ms`));
    }, stallTimeoutMs);
  };

  restartStallTimer();
  try {
    const response = await fetcher(url, { signal: controller.signal });
    restartStallTimer();
    if (!response.ok) {
      throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
    }

    if (!response.body) {
      // Fallback for environments without a streamable body (e.g. some test doubles).
      const buffer = await response.arrayBuffer();
      onProgress?.(buffer.byteLength);
      hasher.update(new Uint8Array(buffer));
      return { blob: new Blob([buffer]), hash: hasher.digest('hex') };
    }

    const chunks: Uint8Array[] = [];
    let receivedBytes = 0;
    const reader = response.body.getReader();
    for (;;) {
      // Aborting errors the body stream, so a pending read rejects with the stall error.
      const { done, value } = await reader.read();
      restartStallTimer();
      if (done) {
        break;
      }
      if (value) {
        hasher.update(value);
        chunks.push(value);
        receivedBytes += value.byteLength;
        onProgress?.(receivedBytes);
      }
    }
    const blobParts = chunks.map((chunk) => {
      const buffer = new ArrayBuffer(chunk.byteLength);
      new Uint8Array(buffer).set(chunk);
      return buffer;
    });
    return { blob: new Blob(blobParts), hash: hasher.digest('hex') };
  } finally {
    clearTimeout(stallTimer);
  }
}
