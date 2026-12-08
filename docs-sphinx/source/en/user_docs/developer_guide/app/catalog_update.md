# Catalog Update Process

Catalog reference data (cables, chains, attachments, lines, maintenance teams,
obstacle configuration) is stored offline in Dexie/IndexedDB and refreshed by a
mechanism that is **independent from the application update** described in
[Application Update Process](application_update.md). Catalogs keep refreshing
while an application version is waiting for the next start, so nobody is stuck
on stale reference data.

## Overview

```mermaid
flowchart TD
    A[User authenticated] -->|AppComponent effect| B[CatalogUpdateService.updateCatalogsIfNeeded]
    B --> C[Fetch catalog-manifest.json data_hashes]
    C --> D{Hash differs from<br/>stored metadata?}
    D -- no --> E[Skip this catalog]
    D -- yes --> P{Versioned file in cache,<br/>never imported,<br/>or no service worker?}
    P -- no --> Q[Ask the service worker to prefetch it<br/>import at the next start]
    P -- yes --> F[Web Worker: downloadAndHash<br/>aborted after 30 s without data]
    F --> G{SHA-256 matches<br/>expected hash?}
    G -- no --> H[Reject import, keep old data + old hash]
    G -- yes --> I[Import into staging_&lt;table&gt;]
    I --> J[Promote staging to live<br/>+ write catalog_hash metadata<br/>in one Dexie transaction]
```

Source files:

- `stellar/src/app/shared/catalog/services/catalog-update.service.ts` — orchestrator, and the import progress.
- `stellar/src/app/shared/catalog/services/catalog-base.service.ts` — base class of the six catalog services:
  readiness and file import.
- `stellar/src/app/core/guards/catalog-ready.guard.ts` — holds the logged-in routes until the startup imports settle.
- `stellar/src/app/shared/catalog/services/catalog-lock.service.ts` — Web Locks coordinating the imports of several
  windows.
- `stellar/src/app/shared/components/catalog-import-progress/` — progress screen shown during the startup manifest
  check and imports.
- `stellar/src/app/shared/catalog/csv-import/internal/verified-download.helpers.ts` — download + SHA-256 hashing.
- `stellar/src/app/shared/catalog/csv-import/internal/run-worker-import.helpers.ts` — staging import + atomic promotion.
- `stellar/src/app/infrastructure/database/app-database.versions.ts` — staging table schema (`STAGING_TABLE_PREFIX`).
- `stellar/src/sw/catalogs.ts` — service worker route and prefetch of the versioned catalog files.
- `stellar/scripts/create_assets_list_for_service_worker.py` — generates `data_hashes` in `catalog-manifest.json`
  (and in `assets_list.json`, kept for the previous update system).

Catalog data files live in `stellar/public/data/*.csv` and
`stellar/public/data/obstacle_configuration.json`. They are excluded from the
service worker precache (see [Application Update Process](application_update.md))
and instead get a per-file SHA-256 entry under `data_hashes` in
`catalog-manifest.json`, always read from the network (`cache: 'no-store'`,
10 s timeout).

## Update mechanism

### 1. Trigger — after authentication only

`CatalogUpdateService.updateCatalogsIfNeeded()` is triggered once by
`AppComponent`, as soon as `AuthService.currentUser()` becomes truthy. It is a
strict no-op (no network call, no import) while the user is not authenticated,
and when `catalog-manifest.json` is unreachable (the catalogs already imported
keep working offline).

The same run is awaited by `catalogReadyGuard` (`canActivateChild` on the
logged-in routes), so a page never opens with catalogs that are about to change.
The router's initial navigation is not blocking: the root component is drawn
first, so while the guard waits the user sees the toasts and, while the manifest
is fetched and while catalogs are imported, the progress screen (see section 7).

### 2. Hash comparison — only changed catalogs are downloaded

For each of the six catalogs (`maintenance-teams.csv`, `lines.csv`,
`cables.csv`, `chains.csv`, `attachments.csv`, `obstacle_configuration.json`),
the service compares the hash from `catalog-manifest.json`'s `data_hashes`
against `metadata.get('catalog_hash:<filename>')` already stored in Dexie. A
catalog is only downloaded and imported when the hash is missing or different.

### 3. Import at the next start

A catalog file is downloaded from an immutable, versioned URL:
`/data/<file>?v=<sha256>`. The service worker serves these URLs cache first
(`stellar-catalogs-v1` cache, at most 12 entries: 6 catalogs x 2 versions), so
a catalog never changes while the user is working:

- the new version is already in the cache: it is imported right away, without
  any network request;
- the catalog was never imported (first start), or no service worker controls
  the page: it is downloaded and imported right away, whatever the network —
  the application is unusable without it;
- otherwise the page asks the service worker to prefetch it in the background
  (`PREFETCH_CATALOGS` message, one file at a time, subject to the network rule
  and to the storage reserve), and it is imported at the next start.

A cached copy that fails the verification below is deleted from the cache and
downloaded once more from the network.

### 4. Verified download — one fetch, incremental SHA-256

`downloadAndHash()` fetches the catalog exactly once, feeding an incremental
SHA-256 hasher (`hash-wasm`) chunk by chunk as the body streams in, and returns
both the raw `Blob` and the resulting hex digest. If `expectedHash` is provided
and does not match, the import is rejected **before** anything is written to
Dexie — the previous catalog data and its recorded hash are left untouched.

The download is aborted when nothing is received for 30 s, and reports the bytes
received after each chunk (see section 7).

### 5. Staging import, then atomic promotion

The verified content is parsed (PapaParse for CSV, `JSON.parse` for the
obstacle configuration) and written only into `staging_<table>` tables — never
directly into the live tables. Once staging is fully populated,
`promoteStagingToLive()` copies staging into the live table(s) in bounded
batches and writes `catalog_hash:<filename>` to `metadata`, all inside a
**single Dexie transaction**. A catalog's data and its recorded hash therefore
always change together, or not at all; a failed/interrupted import leaves the
previous catalog data fully usable offline.

### 6. Per-catalog isolation

A failure on one catalog (network error, stalled download, hash mismatch, parse
error) is logged via `LoggerService` and surfaced to the user via
`NotificationService` (a warning toast naming the catalogs), but never blocks
the other catalogs from updating. The toast is also shown when the failure
happens at startup: the root component, with its toasts, is drawn before the
route guards run.

### 7. Startup progress and time limit

**Progress.** `CatalogUpdateService.importProgress` is a signal holding the
bytes received and the expected total while catalogs are imported, and `null`
otherwise. `AppComponent` draws `CatalogImportProgressComponent` over the page
while it is set: a title, a native `<progress>` element and the megabytes
received.

- The bytes come from the worker: after each chunk it posts a
  `download-progress` message, passed on through `onDownloadProgress`
  (`CsvImportClientService.importCsv()`, then `CatalogBaseService.importFromFile()`).
- The total is the sum of the `data_sizes` of the catalogs imported at this
  start. Every catalog is planned before the first import starts, so the total
  is known from the beginning. When the manifest does not give every size (the
  dev server's manifest gives none), the total is `null` and the bar is
  indeterminate.
- Bytes are counted per catalog, so a catalog downloaded again after a failed
  integrity check is not counted twice. The signal is cleared when the run ends,
  whatever its outcome.
- The bar only measures the download: it pauses while each catalog is written
  to IndexedDB.
- Before that, while the manifest is fetched, `CatalogUpdateService.fetchingManifest`
  is `true`. `AppComponent` then draws the same component with a `null`
  progress: the title **Checking reference data** and an indeterminate bar, with
  no figures.
- The screen stays hidden for its first 0.3 s (a CSS animation delay), so a
  manifest answered at once does not flash at every start.
- Only the title is a live region (an `<output>` inside the `<h1>`): the figures
  change after every chunk and are not read out by screen readers.

**Time limit.** `downloadAndHash()` aborts the download when nothing is
received for `DOWNLOAD_STALL_TIMEOUT_MS` (30 s): first while waiting for the
response headers, then between two chunks of the body. It limits silence, not
the total time, so a slow but steady download of a large catalog is never cut
off. An aborted download fails like any other import: the stored hash is left
untouched, the warning toast names the catalog, and it is tried again at the
next start.

**Several windows.** Imports are serialized across windows by the import lock
(`CatalogLockService`). A window that starts while another one is importing
waits for that import before doing anything: it shows a blank page, without the
progress screen, because it does not know yet what it will import. If the other
window gave up on a stalled download, the waiting window tries that download
itself, so each waiting window can wait up to 30 s more.

## Related documentation

- [Application Update Process](application_update.md) — service worker,
  network rule and update life cycle.
- [Offline Database](offline_database.md) — Dexie/`StorageService` conventions.
