# Data versioning and migrations

Users export a study (`.clst`, `.stsd`) or a section (`.stsec`) and import it later, possibly in a more recent application (or in an older one, for a stale PWA). The exported files carry a **data model version** so that the import can migrate them.

Files never go through the Dexie `upgrade()` callbacks: the file import and the (future) Dexie upgrades share one ordered list of pure migrations instead.

---

## Version semantics

| Version | Where | Meaning |
|---|---|---|
| Dexie version | `src/app/infrastructure/database/app-database.versions.ts` | Schema of the local database (tables, indexes, catalogs) |
| `DATA_MODEL_VERSION` | `src/app/shared/domain/data-versioning/data-versioning.constantes.ts` | Shape and meaning of the `Study` / `Section` JSON written by this application |
| `BASELINE_DATA_MODEL_VERSION` | same file | Oldest version still migrated step by step |
| `data_version` | optional field of `Study` and `Section` | Data model version of a stored record |

- `DATA_MODEL_VERSION = 2` is the baseline: it is the data shape of the Dexie V11 database. Older data is **legacy** (see below).
- A Dexie bump that only changes the catalog or the indexes does **not** change `DATA_MODEL_VERSION`.
- `data_version` is optional and not indexed, so adding it needs no Dexie bump: a stored row without `data_version` is read as the baseline.
- Every new record carries `data_version = DATA_MODEL_VERSION` (`createEmptyStudy`, `createEmptySection`). Migrations must stay idempotent anyway, because old rows have no `data_version`.

---

## File formats

| Extension | Content |
|---|---|
| `.clst` | Base64 of the study envelope JSON |
| `.stsd` | Raw (indented) JSON of the study envelope |
| `.stsec` | Section envelope (see [section import adapters](section_import_adapters.md)) |

```json
{
  "format": "stellar-study",
  "version": 2,
  "app_version": "1.2.3",
  "study": { "uuid": "...", "sections": [] }
}
```

`.stsec` uses `"format": "stellar-section"` and a `section` field instead of `study`.

- `version` is `max(DATA_MODEL_VERSION, stored data_version of the study and of its sections)` (`resolveExportVersion`): re-exporting a record imported from a newer file never downgrades its version.
- `app_version` is the version of the application that wrote the file (informative only).
- Dates inside the files follow the [RFC 9557 format](date_time_format.md).

---

## Import pipeline

```
file ──► decode / parse
     ──► classify version (classifyDataVersion)
         ├─ legacy    ─► legacy upgrade (isolated) ──► info notice ──┐
         ├─ 2..N      ─► migrations[version+1..N]  ───────────────────┤
         └─ > N       ─► no migration ──► "newer file" warning ───────┤
     ──► deep defaults (normalizeImportedStudy / normalizeImportedSection) ◄─┘
     ──► data_version = max(file version, N)
     ──► persist (atomic)
```

`N` is `DATA_MODEL_VERSION`.

- **Classification** (`classifyDataVersion`): a version that is not a positive integer, or lower than the baseline, is `legacy`; a version above `DATA_MODEL_VERSION` is `newer`; otherwise it is `supported`. `migrateByVersionClass` applies the matching branch (legacy upgrade, no migration, or migration steps), stamps the data version and returns the notices; the study import and the section adapter both use it.
- **Malformed study envelope** (`unwrapStudyFile`): a `.clst` / `.stsd` that claims `"format": "stellar-study"` but has no `study` object, or a `version` that is not a positive integer (`isDataVersion`), is rejected (`fileParseError`) instead of being read as a legacy study: the legacy upgrade would silently remove its geolocation. Only a file **without** envelope is legacy. The `.stsec` adapter applies the same rule (`INVALID_ENVELOPE`).
- **Migrations** (`migrateStudyData`, `migrateSectionData`): each `DataMigration` of `DATA_MIGRATIONS` with `toVersion` above the file version is applied in order. Study steps (`migrateStudy`) and section steps (`migrateSection`) are separate: a standalone `.stsec` runs the same section steps as a section inside a study. Inside a study, a section carrying its own `data_version` is migrated from that version (not the study's), so a section newer than `DATA_MODEL_VERSION` is left untouched, and `migrateStoredStudy` keeps its `data_version`.
- **Deep defaults** (`normalizeImportedStudy`, `normalizeImportedSection`): missing fields get the defaults of `createEmptyStudy` / `createEmptySection`; nested `Charge` and `FieldMeasure` objects are completed too (`createEmptyChargeData`, `FIELD_MEASURE_INPUT_DEFAULTS`).
- **Atomic persistence**: `StudiesService.importStudy` writes the study with a single `put` (replacement on UUID collision) or `add`, so a failure never leaves the user without the replaced study.

### Newer files

A file whose version is above `DATA_MODEL_VERSION` is imported **without migration**; unknown fields are kept and a warning (`common.newer-file-warning`) is shown. Its `data_version` is the version of the file, so that a later export does not downgrade it.

### Mixed versions (known limit)

`data_version` is stored per study and per section, but the export version is one value for the whole file. Importing a newer file, then adding a section written at the current version, exports a file stamped with the newer version. This is accepted for now. At the first real migration, migrate per section and fall back to the envelope version.

---

## How to change the data model

1. Update the interface and the defaults (`createEmptyStudy`, `createEmptySection`, deep defaults).
2. Decide whether the change needs a new version:

| Change | New version? |
|---|---|
| New optional field with a default | No: the deep defaults fill it at import |
| Rename of a field | Yes |
| Change of type or of meaning of a field | Yes |
| Removal of a field | Yes |

3. If yes:
   - increment `DATA_MODEL_VERSION`;
   - append a `DataMigration` (`toVersion` = the new version) to `DATA_MIGRATIONS` in `data-migrations.constantes.ts`. It is a **pure and idempotent** function of the raw JSON (`Record<string, unknown>`, never the typed model): move or convert a value only when its source key is present (`renameKey`, `mapRawSections`, `mapRawCharges`, `mapRawFieldMeasures` help);
   - add a fixture for the new version in `src/app/shared/domain/data-versioning/fixtures/` and register it in `FIXTURES_BY_VERSION`, with the expected migrated output. A guard test fails when a migration or a fixture is missing for a version, or when `DATA_MODEL_VERSION` is above the baseline while `app-database.versions.ts` never calls `migrateStoredStudy`;
   - add `db.version(N).upgrade(tx => … migrateStoredStudy …)` to migrate the stored data with the same steps. A Dexie version bump is irreversible for the users' local data and requires explicit approval (see `dexie.instructions.md`).
4. Optional `noticeKey` of a `DataMigration` is shown to the user when the step was applied to an imported file.

---

## Legacy files

A file is **legacy** when it has no envelope (raw study or raw `.json`), is a `.stsec` version 1, or has an envelope version below the baseline.

- `.stsec` version 1 was introduced on 2026-10-13 and never incremented, so it is ambiguous with the V11 shape (2026-10-29). No heuristic is used: every v1 file is legacy. Accepted risk: a v1 file exported after the V11 loses its geolocation.
- The legacy upgrade (`upgradeLegacyStudy`, `upgradeLegacySection`) is pure and idempotent. It detects the epoch from the keys present (pre-V9: `lit_code` / `lit_name`; V9: `link_code`, `branch_code`, `branch_name`, `cm_adr`, …), applies the matching Dexie V9 / V10 renames and removals, and **always** removes the geolocation (`stripLocalization`) after dropping the non-object `supports`. A `link_name` alone is read as V9. The legacy upgrade only brings the file to the baseline: `migrateByVersionClass` then runs every migration step from `BASELINE_DATA_MODEL_VERSION`, and the notices of those steps follow the legacy notice.
- An info notice (`common.legacy-file-notice`) asks the user to enter or import the geolocation again.

### Removing legacy file support

The feature is isolated in `src/app/shared/domain/data-versioning/legacy/`:

1. delete that folder;
2. delete the two call sites marked `// LEGACY-FILES: remove with src/app/shared/domain/data-versioning/legacy` (study import and section import);
3. delete the Transloco key `common.legacy-file-notice` in every language file;
4. delete the legacy fixtures (`fixtures/legacy/`) and specs.

The build and the tests stay green afterwards.
