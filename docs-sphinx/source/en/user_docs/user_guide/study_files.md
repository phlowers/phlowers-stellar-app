---
html_theme.sidebar_secondary.remove: true
---

# Study and section files

This page explains what the files exported by {{app_name}} contain and what you see when you import them again, possibly in another version of the application.

## File formats

| File | Content |
|---|---|
| `.stsd` | A complete study, as readable JSON |
| `.clst` | The same study, in an encoded file (not directly readable) |
| `.stsec` | A single section, with its coordinates if it has any |

Each file records the version of the data model it was written with. On import, {{app_name}} uses it to know how to read the file.

## Importing a recent file

A file written by the same version of the application, or by a close one, is imported without any message. The data is completed if some fields are missing.

## Importing an old file

A file written before versions were introduced (old exports, a section `.json` file, a version 1 `.stsec`) is converted on import. {{app_name}} then shows the message:

> This file was created with an older version of Stellar. It has been converted; the geolocation data was removed and must be entered or imported again.

```{note}
The geolocation of the sections is always removed for these files, because its values do not follow the current convention. The other data is kept. Enter or import the geolocation again after the import.
```

## Importing a newer file

A file written by a newer version of {{app_name}} than yours is imported without conversion, and {{app_name}} shows the warning:

> This file was created with a newer version of Stellar (data version X, this application supports up to Y). Some data may be ignored or incorrect. Update the application to import it fully.

The data your version does not know is kept and comes back if you export the file again: the export never downgrades the version of the file. To work fully on this data, update the application.

## Rejected file

A study file whose header is incomplete or invalid (missing version, or a version that is not a whole number, missing study) is rejected with an error message instead of being misread. In that case, export the study again from the application that created it.

## Replacing an existing study

If the imported study has the same identifier as a study that is already present, {{app_name}} asks whether to replace it. The replacement is a single write: if it fails, the existing study is left unchanged.
