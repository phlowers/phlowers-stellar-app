# Export CSV VHL & Haubanage — conception technique

Cette page décrit les deux exports CSV de l'outil Studio **VHL & Haubanage** (`VhlAndGuyingComponent`). Le rapport PDF
de la même boîte de dialogue est décrit dans {doc}`pdf_reports`.

---

## Fichiers clés

| Couche | Fichier | Rôle |
|---|---|---|
| Composant | `features/studio/toolbar/presentation/components/vtl-and-guying/vtl-and-guying.component.ts` | `onExportVhl()`, `onExport()`, `buildExportData()`, `exportCsv()`, `isExporting`, `hasReferenceSupport` |
| Helpers | `…/services/vtl-guying-export/vtl-guying-export.helpers.ts` | `buildVtlWithoutGuyingCsv()`, `buildVtlAndGuyingCsv()`, `buildVtlWithoutGuyingFilename()`, `buildVtlAndGuyingFilename()` (fonctions pures) |
| Constantes | `…/services/vtl-guying-export/vtl-guying-export.constantes.ts` | Préfixes de nom de fichier, noms de colonnes, types du sélecteur, `OUI` / `NON`, formats numériques |
| Interfaces | `…/services/vtl-guying-export/vtl-guying-export.interfaces.ts` | `VtlGuyingExportData` |
| Enregistrement | `core/services/file-export/file-export.service.ts`, `shared/helpers/csv-export.helpers.ts`, `shared/helpers/filename.helpers.ts` | `FileExportService.save()`, `buildCsv()`, `sanitizeFilenamePart()`, `formatGenerationDate()` |

---

## Boutons

| Bouton | Emplacement | Actif quand | Exporte |
|---|---|---|---|
| **Exporter** (`export-vtl-btn`) | Bloc « VHL sans haubanage » | Un support de référence est sélectionné (`hasReferenceSupport()`) et aucun export n'est en cours | L'état sans haubanage |
| **Exporter** (`export-dialog-btn`) | Pied de la boîte de dialogue, à côté de **Rapport** | Le cadre **Résultats** est affiché (`results()` renseigné) et aucun export n'est en cours | Les deux états, sans puis avec haubanage |

Aucun des deux boutons ne ferme la boîte de dialogue ni n'exige que le formulaire soit enregistré : l'état courant du
formulaire est exporté.

---

## Fichiers

Les noms de fichier, noms de colonnes et formats de valeurs sont un contrat avec une application tierce : ils ne sont
jamais traduits et ne dépendent pas de la langue de l'interface.

| Export | Nom de fichier | Colonnes |
|---|---|---|
| Sans haubanage | `Export VHL Sans Haubanage_<étude>_<canton>_<AAAA-MM-JJ>.csv` | `PORTEE`, `SUPPORT`, `TYPE_DE_SUPPORT`, `SET_ACCROCHE`, `POSITION_ACCROCHE`, `V_SANS_HAUBANAGE`, `H_SANS_HAUBANAGE`, `L_SANS_HAUBANAGE`, `R_SANS_HAUBANAGE` |
| Les deux états | `Export VHL & Haubanage_<étude>_<canton>_<AAAA-MM-JJ>.csv` | Les 9 colonnes ci-dessus, puis `HAUBAN_ALTITUDE`, `HAUBAN_DISTANCE_H`, `HAUBAN_POULIE`, `TENSION_HAUBAN`, `V_AVEC_HAUBANAGE`, `H_AVEC_HAUBANAGE`, `L_AVEC_HAUBANAGE`, `COMMENTAIRE` |

- Le fichier contient une ligne d'en-tête et une ligne de données, écrites par `buildCsv()` (BOM UTF-8, `;`, CRLF).
- Origine des données : `PORTEE` est l'identifiant de la portée (`12 - 13`) et `SUPPORT` celui du support de référence, tous deux construits
  à partir des numéros complets des supports par `getSpanExportLabel()` / `getSupportExportLabel()` (l'index à partir de 1
  si un support n'a pas de numéro), jamais à partir des libellés d'affichage tronqués à 5 caractères ;
  `TYPE_DE_SUPPORT` le type de support affiché dans le formulaire (donc dans la langue active), `SET_ACCROCHE` et
  `POSITION_ACCROCHE` les `attachmentSet` et `attachmentPosition` du support de référence dans les données du canton
  (vides si absents). Les colonnes `*_SANS_HAUBANAGE` viennent de `vtlWithoutGuying()`, les colonnes de haubanage des
  saisies du formulaire et de `results()`.
- Les nombres utilisent `fr-FR` (virgule décimale, sans séparateur de milliers) : charges et tension avec au plus
  1 décimale, altitude et distance horizontale avec au plus 2 (`VTL_GUYING_DECIMALS`). `HAUBAN_POULIE` vaut `OUI` ou `NON`.
- Une cellule de texte (`PORTEE`, `SUPPORT`, `TYPE_DE_SUPPORT`, `POSITION_ACCROCHE`, `COMMENTAIRE`) commençant par `=`,
  `+`, `-`, `@`, une tabulation ou un retour chariot est préfixée par `'` pour qu'un tableur ne l'exécute pas comme une
  formule.
- Le nom de fichier utilise le titre de l'étude et le nom du canton (`-` si absent), nettoyés par
  `sanitizeFilenamePart()`, et la date de génération de `formatGenerationDate()`.

---

## Déroulement d'un clic

1. `buildExportData()` lit le formulaire, `vtlWithoutGuying()`, `results()` et le support de référence du canton.
2. `buildVtlWithoutGuyingCsv()` / `buildVtlAndGuyingCsv()` renvoient `null` quand le support de référence, une charge sans
   haubanage ou (export complet) une saisie ou un résultat est absent ou non fini. Le composant journalise alors un
   avertissement et affiche `studio.vtl-and-guying.export-invalid-data` ; rien n'est écrit.
3. Sinon `FileExportService.save()` ouvre le sélecteur « Enregistrer sous » du navigateur (`showSaveFilePicker`). Une
   annulation n'écrit rien et n'affiche rien ; si le sélecteur est indisponible, le fichier est téléchargé. Si
   l'enregistrement échoue, le composant journalise l'erreur et affiche `common.export-failed`.

---

## Tests

- `features/studio/toolbar/…/services/vtl-guying-export/vtl-guying-export.helpers.spec.ts`
- `features/studio/toolbar/…/components/vtl-and-guying/vtl-and-guying.component.spec.ts` (`CSV export`)
- `core/services/file-export/file-export.service.spec.ts`
