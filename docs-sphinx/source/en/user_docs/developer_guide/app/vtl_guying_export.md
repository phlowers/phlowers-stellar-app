# VHL & Guying CSV export — technical design

This page describes the two CSV exports of the **VHL & Guying** Studio tool (`VhlAndGuyingComponent`). The PDF
report of the same dialog is described in {doc}`pdf_reports`.

---

## Key files at a glance

| Layer | File | Role |
|---|---|---|
| Component | `features/studio/toolbar/presentation/components/vtl-and-guying/vtl-and-guying.component.ts` | `onExportVhl()`, `onExport()`, `buildExportData()`, `exportCsv()`, `isExporting`, `hasReferenceSupport` |
| Helpers | `…/services/vtl-guying-export/vtl-guying-export.helpers.ts` | `buildVtlWithoutGuyingCsv()`, `buildVtlAndGuyingCsv()`, `buildVtlWithoutGuyingFilename()`, `buildVtlAndGuyingFilename()` (pure functions) |
| Constants | `…/services/vtl-guying-export/vtl-guying-export.constantes.ts` | File name prefixes, column names, picker types, `OUI` / `NON`, number formats |
| Interfaces | `…/services/vtl-guying-export/vtl-guying-export.interfaces.ts` | `VtlGuyingExportData` |
| File saving | `core/services/file-export/file-export.service.ts`, `shared/helpers/csv-export.helpers.ts`, `shared/helpers/filename.helpers.ts` | `FileExportService.save()`, `buildCsv()`, `sanitizeFilenamePart()`, `formatGenerationDate()` |

---

## Buttons

| Button | Location | Enabled when | Exports |
|---|---|---|---|
| **Export** (`export-vtl-btn`) | "VHL without guying" block | A reference support is selected (`hasReferenceSupport()`) and no export is running | The state without guying |
| **Export** (`export-dialog-btn`) | Dialog footer, next to **Report** | The **Results** frame is displayed (`results()` is set) and no export is running | Both states, without then with guying |

Neither button closes the dialog and neither needs the form to be saved: the current state of the form is exported.

---

## Files

The file names, column names and value formats are a contract with a third-party application: they are never
translated and do not depend on the UI language.

| Export | File name | Columns |
|---|---|---|
| Without guying | `Export VHL Sans Haubanage_<study>_<section>_<YYYY-MM-DD>.csv` | `PORTEE`, `SUPPORT`, `TYPE_DE_SUPPORT`, `SET_ACCROCHE`, `POSITION_ACCROCHE`, `V_SANS_HAUBANAGE`, `H_SANS_HAUBANAGE`, `L_SANS_HAUBANAGE`, `R_SANS_HAUBANAGE` |
| Both states | `Export VHL & Haubanage_<study>_<section>_<YYYY-MM-DD>.csv` | The 9 columns above, then `HAUBAN_ALTITUDE`, `HAUBAN_DISTANCE_H`, `HAUBAN_POULIE`, `TENSION_HAUBAN`, `V_AVEC_HAUBANAGE`, `H_AVEC_HAUBANAGE`, `L_AVEC_HAUBANAGE`, `COMMENTAIRE` |

- The file holds a header line and one data line, written by `buildCsv()` (UTF-8 BOM, `;`, CRLF).
- Data sources: `PORTEE` is the span identifier (`12 - 13`) and `SUPPORT` the reference support identifier, both built from the full
  support numbers by `getSpanExportLabel()` / `getSupportExportLabel()` (the 1-based index when a support has no number),
  never from the display labels truncated to 5 characters; `TYPE_DE_SUPPORT` the support
  type displayed in the form (so in the active language), `SET_ACCROCHE` and `POSITION_ACCROCHE` the `attachmentSet` and
  `attachmentPosition` of the reference support in the section data (empty when missing). `*_SANS_HAUBANAGE` come from
  `vtlWithoutGuying()`, the guying columns from the form inputs and from `results()`.
- Numbers use `fr-FR` (decimal comma, no grouping): loads and tension with at most 1 decimal, altitude and horizontal
  distance with at most 2 (`VTL_GUYING_DECIMALS`). `HAUBAN_POULIE` is `OUI` or `NON`.
- A text cell (`PORTEE`, `SUPPORT`, `TYPE_DE_SUPPORT`, `POSITION_ACCROCHE`, `COMMENTAIRE`) starting with `=`, `+`, `-`, `@`, a
  tab or a carriage return is prefixed with `'` so that a spreadsheet does not run it as a formula.
- The file name uses the study title and the section name (`-` when missing), cleaned by `sanitizeFilenamePart()`, and
  the generation date from `formatGenerationDate()`.

---

## Flow of a click

1. `buildExportData()` reads the form, `vtlWithoutGuying()`, `results()` and the reference support of the section.
2. `buildVtlWithoutGuyingCsv()` / `buildVtlAndGuyingCsv()` return `null` when the reference support, a load without
   guying, or (complete export) an input or a result is missing or not finite. The component then logs a warning and shows
   `studio.vtl-and-guying.export-invalid-data`; nothing is written.
3. Otherwise `FileExportService.save()` opens the browser "Save as" picker (`showSaveFilePicker`). A cancellation writes
   nothing and shows nothing; when the picker is unavailable the file is downloaded. If saving fails, the component logs
   the error and shows `common.export-failed`.

---

## Tests

- `features/studio/toolbar/…/services/vtl-guying-export/vtl-guying-export.helpers.spec.ts`
- `features/studio/toolbar/…/components/vtl-and-guying/vtl-and-guying.component.spec.ts` (`CSV export`)
- `core/services/file-export/file-export.service.spec.ts`
