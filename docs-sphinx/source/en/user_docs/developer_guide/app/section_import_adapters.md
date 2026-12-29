# Section Import Adapters

Section import is format-independent. Each file format is handled by a **section import adapter**; the core pipeline does everything else (collision, validation, coordinates reprojection, persistence, notifications).

This page builds on the [generic import pipeline](generic_import_pipeline.md).

---

## Architecture

```
src/app/shared/import/section-adapter/       ← public contract + core composition
  section-import-adapter.ts                  ← barrel: import from here
  section-import-adapter.interfaces.ts       ← SectionImportAdapter, SectionImportPayload, ...
  section-import-adapters.providers.ts       ← final adapter list (stellar_json + optional ones)

src/adapters/section-import/                 ← adapters, one folder each
  section-import-adapters.config.ts          ← optional adapters enabled in this build
  stellar-json/                              ← default adapter (mandatory, reference example)
  rte-custom/                                ← optional RTE canton format

src/app/features/study/application/services/
  section-import.service.ts                  ← orchestrator (ImportAdapter<Section>)
```

The orchestrator reads the file once, picks the first adapter (registry order) whose extensions include the file extension and whose `canHandle` returns `true`, then runs:

1. `adapter.import(source)` — parse, validate its own format, map to a `Section`.
2. Core validation of the mapped `Section` (required fields, supports bounds), for every adapter.
3. Catalog correction, when the adapter set `applyCatalogCorrections`: maintenance IDs, voltage, attachments and chains are corrected against the local catalogs (one correction service per catalog under `src/app/features/study/application/services/catalog-correction/`), then the new support names are added to the attachment catalog. A missing attachment catalog entry raises one warning.
4. Coordinates reprojection, when the adapter returned `coordinates`, then computation of any missing support foot GPS.
5. Collision check and persistence, then notifications (success, azimuth and position error notices, adapter and catalog notices).

---

## The contract

```typescript
interface SectionImportAdapter {
  readonly id: string;                       // unique snake_case id
  readonly formatLabel: string;              // shown in the upload hint
  readonly extensions: readonly string[];    // lowercase, with dot
  readonly mimeTypes?: readonly string[];
  canHandle(source: SectionImportSource): boolean;          // cheap, sync, never throws
  extractUuid(source: SectionImportSource): string | null;  // collision check, never throws
  import(source: SectionImportSource): Promise<SectionImportPayload>;
}

interface SectionImportPayload {
  section: Section;
  coordinates?: { crs: 'LAMBERT93' | 'WGS84'; x: (number | null)[]; y: (number | null)[] };
  notices?: { severity: 'info' | 'warning'; message: string }[];
  applyCatalogCorrections?: boolean;         // default false
  lineAngles?: 'provided' | 'from-coordinates'; // default 'provided'
}
```

- `source` carries `fileName`, the decoded `text` and the parsed `json` (`undefined` when the text is not valid JSON).
- `coordinates` holds one `x`/`y` entry per support, in support order.
  - `LAMBERT93`: easting/northing in meters. The core (`GeopositioningService.applyImportedCoordinates`) reprojects them to GPS and fills `footLatitude`/`footLongitude`, then overwrites `spanAzimut`, `start_azimuth` and the per-support `position_error_meters` with the values rebuilt from the positions (see "Import position checks" in the Geographic system document). The start point is the foot of the first support. Two notices follow the import: a span azimuth check (file vs computed, threshold `SPAN_AZIMUTH_ERROR_THRESHOLD_DEG` = 1°) and a support position check (threshold `POSITION_ERROR_THRESHOLD_METERS` = 1 m). Each is an information notice at or below its threshold and a warning above it; the full error vectors are logged.
  - `WGS84`: `x` is the longitude and `y` the latitude, in degrees; applied as-is.
  - Any `null` entry skips the reprojection without blocking the import (except with `lineAngles: 'from-coordinates'`, see below).
- `notices.message` must already be localized.
- `applyCatalogCorrections: true` asks the core to correct the mapped section against the local catalogs. The adapter only maps and must provide the lookup keys in the `Section`: `cm_designation`, `eel_designation`, `gmr_designation`, `voltage_idr`/`voltage_adr` and, per support, `name`, `attachmentSet`, `chainName`, `towerModel` (e.g. `rte_custom`).
- `lineAngles: 'from-coordinates'` declares that the support positions are the ground truth for the line angles (`spanAngle`). The generic validation then does not require the line angles, but requires one non-`null` coordinate per support and no two identical consecutive points (otherwise `VALIDATION_ERROR`). After the reprojection, `GeopositioningService` rebuilds the line angle of every internal support from the bearings of its two spans (`deriveLineAnglesFromAzimuths`: `spanAngle[i] = (azimuth[i] − azimuth[i−1])` normalized to ]−180°, 180°] and converted to gradians; supplied internal values are overwritten), then validates the positions again with them, which gives `start_azimuth` and `position_error_meters`. The first and last supports cannot be derived from the positions: they keep the supplied value, or `0`. The section is then validated again, so a line angle that could not be rebuilt rejects the import instead of being saved as a straight line. Both notices are kept.

### Errors

`import()` must reject with an `ImportError`-shaped object: `{ code, message, stage }`. Build the code with `adapterErrorCode('MY_ADAPTER_REASON')` and localize the message yourself. The core passes such errors through unchanged; any other thrown value is wrapped into a generic `MAPPING_ERROR`.

---

## Enabling and disabling adapters

- `stellar_json` is the default adapter and is **always** registered by the core. It cannot be removed through the configuration.
- Optional adapters are listed in `src/adapters/section-import/section-import-adapters.config.ts`:

```typescript
export const OPTIONAL_SECTION_IMPORT_ADAPTER_PROVIDERS: Provider[] = [
  ...provideSectionImportAdapter(RteCustomAdapter)
];
```

Order matters: the first adapter that recognizes the content wins. An adapter that is not imported in this file is not bundled.

A lint rule forbids importing `@adapters/*` from `src/app/**` (except the composition file) and importing `@features/*` from `src/adapters/**`.

---

## Writing an adapter

1. Create `src/adapters/section-import/<name>/` with one `*.adapter.ts` class (`@Injectable()`, no `providedIn`) implementing `SectionImportAdapter`.
2. Keep interfaces, constants and pure helpers in co-located `*.interfaces.ts`, `*.constantes.ts` and `*.helpers.ts` files, with their specs and fixtures.
3. Ship adapter-only texts as a Transloco scope inside the folder (`i18n/en.json`, `i18n/fr.json`) and resolve them with `selectTranslate(key, params, scope)`, so they leave with the adapter when it is removed.
4. Register it in `section-import-adapters.config.ts`.

`stellar-json/` is the reference implementation.

---

## `rte-custom`: guard cantons

A canton whose `CANTON_TYPE` is `GARDE` (case-insensitive, `isGuardCantonType`) is a guard canton. It has no cable attachment nor chain data, so the adapter maps and validates it differently:

| Aspect | Phase canton | Guard canton |
|---|---|---|
| `Section.type` | lowercased `CANTON_TYPE` | `'guard'` (`toSectionType`) |
| `electric_phase_number` | `PHASE_ELECTRIQUE_NUMERO` | `0` |
| `attachmentHeight` | `ACCROCHE_CABLE_Z_LAMBERT93` | `ACCROCHE_SET_Z_LAMBERT93` |
| Chain fields (`chainName`, `chainLength`, `chainWeight`, `chainV`, `chainSurface`) | read from the file | not read: form defaults |
| `spanAngle` | read from the file (required) | read from the file when present; rebuilt by the core from the positions (`lineAngles: 'from-coordinates'`) |
| `counterWeight` | read from the file | read from the file, form defaults when empty |
| Required attachment fields | `ACCROCHE_CABLE_Z_LAMBERT93`, `ANGLE_LIGNE`, `CHAINE_DRN_LONGUEUR`, `CHAINE_DRN_POIDS`, `HAUTEUR_SOUS_CONSOLE`, `LONGUEUR_BRAS`, `PIED_Z_LAMBERT93` | `ACCROCHE_SET_Z_LAMBERT93`, `HAUTEUR_SOUS_CONSOLE`, `LONGUEUR_BRAS`, `PIED_Z_LAMBERT93` |
| Azimuth and position notices | yes | yes |

The section name keeps the `GARDE` label without the phase number.

---

## Default format: `.stsec`

The section export writes `<section name>.stsec`, a JSON envelope read back by the `stellar_json` adapter:

```json
{
  "format": "stellar-section",
  "version": 2,
  "app_version": "1.2.3",
  "section": { "uuid": "...", "name": "...", "supports": [] },
  "coordinates": { "crs": "WGS84", "x": [], "y": [] }
}
```

- `coordinates` is optional (same meaning as in the payload).
- `version` is the data model version of the file: `max(DATA_MODEL_VERSION, data_version of the section)`.
- A `version` higher than the supported one is not an error: the file is imported without migration (unknown fields are kept) and a warning is shown. A missing or non numeric `version` makes the envelope invalid.
- A `version` 1 file (written before the data model was versioned) is a legacy file: it is upgraded, its geolocation is removed and an info notice is shown.
- For backward compatibility, a raw serialized `Section` in a `.json` file is still accepted (read as a legacy file).
- Export is available from the sections table and from the studio top toolbar.
