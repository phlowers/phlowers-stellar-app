# Versionnement des données et migrations

Les utilisateurs exportent une étude (`.clst`, `.stsd`) ou un canton (`.stsec`) et la réimportent plus tard, éventuellement dans une application plus récente (ou plus ancienne, pour une PWA périmée). Les fichiers exportés portent une **version du modèle de données** pour que l'import puisse les migrer.

Les fichiers ne passent jamais par les callbacks `upgrade()` de Dexie : l'import de fichiers et les futurs upgrades Dexie partagent une même liste ordonnée de migrations pures.

---

## Sémantique des versions

| Version | Où | Signification |
|---|---|---|
| Version Dexie | `src/app/infrastructure/database/app-database.versions.ts` | Schéma de la base locale (tables, index, catalogues) |
| `DATA_MODEL_VERSION` | `src/app/shared/domain/data-versioning/data-versioning.constantes.ts` | Forme et sens du JSON `Study` / `Section` écrit par cette application |
| `BASELINE_DATA_MODEL_VERSION` | même fichier | Plus ancienne version encore migrée étape par étape |
| `data_version` | champ optionnel de `Study` et `Section` | Version du modèle de données d'un enregistrement stocké |

- `DATA_MODEL_VERSION = 2` est la baseline : c'est la forme des données de la base Dexie V11. Les données plus anciennes sont **legacy** (voir plus bas).
- Un bump Dexie qui ne change que le catalogue ou les index ne change **pas** `DATA_MODEL_VERSION`.
- `data_version` est optionnel et non indexé : l'ajouter ne demande aucun bump Dexie, une ligne stockée sans `data_version` est lue comme la baseline.
- Tout nouvel enregistrement porte `data_version = DATA_MODEL_VERSION` (`createEmptyStudy`, `createEmptySection`). Les migrations doivent rester idempotentes quand même, car les anciennes lignes n'ont pas de `data_version`.

---

## Formats de fichier

| Extension | Contenu |
|---|---|
| `.clst` | Base64 du JSON de l'enveloppe d'étude |
| `.stsd` | JSON brut (indenté) de l'enveloppe d'étude |
| `.stsec` | Enveloppe de canton (voir [adaptateurs d'import de canton](section_import_adapters.md)) |

```json
{
  "format": "stellar-study",
  "version": 2,
  "app_version": "1.2.3",
  "study": { "uuid": "...", "sections": [] }
}
```

`.stsec` utilise `"format": "stellar-section"` et un champ `section` à la place de `study`.

- `version` vaut `max(DATA_MODEL_VERSION, data_version stocké de l'étude et de ses cantons)` (`resolveExportVersion`) : réexporter un enregistrement importé depuis un fichier plus récent ne fait jamais baisser sa version.
- `app_version` est la version de l'application qui a écrit le fichier (informatif uniquement).
- Les dates dans les fichiers suivent le [format RFC 9557](date_time_format.md).

---

## Pipeline d'import

```
fichier ──► décodage / parse
        ──► classification de la version (classifyDataVersion)
            ├─ legacy    ─► mise à niveau legacy (isolée) ──► notice info ──┐
            ├─ 2..N      ─► migrations[version+1..N]  ───────────────────────┤
            └─ > N       ─► aucune migration ──► avertissement « fichier plus récent » ─┤
        ──► défauts profonds (normalizeImportedStudy / normalizeImportedSection) ◄─┘
        ──► data_version = max(version du fichier, N)
        ──► persistance (atomique)
```

`N` est `DATA_MODEL_VERSION`.

- **Classification** (`classifyDataVersion`) : une version qui n'est pas un entier positif, ou inférieure à la baseline, est `legacy` ; une version supérieure à `DATA_MODEL_VERSION` est `newer` ; sinon elle est `supported`. `migrateByVersionClass` applique la branche correspondante (mise à niveau legacy, aucune migration, ou étapes de migration), pose la version de données et renvoie les notices ; l'import d'étude et l'adaptateur de section l'utilisent tous les deux.
- **Enveloppe d'étude mal formée** (`unwrapStudyFile`) : un `.clst` / `.stsd` qui déclare `"format": "stellar-study"` mais n'a pas d'objet `study`, ou dont la `version` n'est pas un entier positif (`isDataVersion`), est rejeté (`fileParseError`) au lieu d'être lu comme une étude legacy : la mise à niveau legacy supprimerait silencieusement sa géolocalisation. Seul un fichier **sans** enveloppe est legacy. L'adaptateur `.stsec` applique la même règle (`INVALID_ENVELOPE`).
- **Migrations** (`migrateStudyData`, `migrateSectionData`) : chaque `DataMigration` de `DATA_MIGRATIONS` dont le `toVersion` dépasse la version du fichier est appliquée dans l'ordre. Les étapes d'étude (`migrateStudy`) et de canton (`migrateSection`) sont séparées : un `.stsec` seul exécute les mêmes étapes de canton qu'un canton dans une étude. Dans une étude, un canton qui porte son propre `data_version` est migré depuis cette version (et non celle de l'étude) : un canton plus récent que `DATA_MODEL_VERSION` reste intact, et `migrateStoredStudy` conserve son `data_version`.
- **Défauts profonds** (`normalizeImportedStudy`, `normalizeImportedSection`) : les champs manquants reçoivent les défauts de `createEmptyStudy` / `createEmptySection` ; les objets imbriqués `Charge` et `FieldMeasure` sont aussi complétés (`createEmptyChargeData`, `FIELD_MEASURE_INPUT_DEFAULTS`).
- **Persistance atomique** : `StudiesService.importStudy` écrit l'étude avec un unique `put` (remplacement en cas de collision d'UUID) ou `add` : un échec ne laisse jamais l'utilisateur sans l'étude remplacée.

### Fichiers plus récents

Un fichier dont la version dépasse `DATA_MODEL_VERSION` est importé **sans migration** ; les champs inconnus sont conservés et un avertissement (`common.newer-file-warning`) est affiché. Son `data_version` est la version du fichier, pour qu'un export ultérieur ne la fasse pas baisser.

### Versions mélangées (limite connue)

`data_version` est stocké par étude et par canton, mais la version d'export est une valeur unique pour tout le fichier. Importer un fichier plus récent, puis ajouter un canton écrit à la version courante, exporte un fichier estampillé de la version plus récente. C'est accepté pour l'instant. À la première vraie migration, migrer par canton avec repli sur la version de l'enveloppe.

---

## Comment modifier le modèle de données

1. Mettre à jour l'interface et les défauts (`createEmptyStudy`, `createEmptySection`, défauts profonds).
2. Décider si le changement demande une nouvelle version :

| Changement | Nouvelle version ? |
|---|---|
| Nouveau champ optionnel avec une valeur par défaut | Non : les défauts profonds le complètent à l'import |
| Renommage d'un champ | Oui |
| Changement de type ou de sens d'un champ | Oui |
| Suppression d'un champ | Oui |

3. Si oui :
   - incrémenter `DATA_MODEL_VERSION` ;
   - ajouter une `DataMigration` (`toVersion` = la nouvelle version) à `DATA_MIGRATIONS` dans `data-migrations.constantes.ts`. C'est une fonction **pure et idempotente** du JSON brut (`Record<string, unknown>`, jamais le modèle typé) : ne déplacer ou convertir une valeur que si sa clé source est présente (`renameKey`, `mapRawSections`, `mapRawCharges`, `mapRawFieldMeasures` aident) ;
   - ajouter une fixture pour la nouvelle version dans `src/app/shared/domain/data-versioning/fixtures/` et l'enregistrer dans `FIXTURES_BY_VERSION`, avec la sortie migrée attendue. Un test garde échoue si une migration ou une fixture manque pour une version, ou si `DATA_MODEL_VERSION` dépasse la baseline alors que `app-database.versions.ts` n'appelle jamais `migrateStoredStudy` ;
   - ajouter `db.version(N).upgrade(tx => … migrateStoredStudy …)` pour migrer les données stockées avec les mêmes étapes. Un bump de version Dexie est irréversible pour les données locales des utilisateurs et nécessite une approbation explicite (voir `dexie.instructions.md`).
4. Le `noticeKey` optionnel d'une `DataMigration` est affiché à l'utilisateur quand l'étape a été appliquée à un fichier importé.

---

## Fichiers legacy

Un fichier est **legacy** quand il n'a pas d'enveloppe (étude brute ou `.json` brut), qu'il s'agit d'un `.stsec` version 1, ou que la version de son enveloppe est inférieure à la baseline.

- `.stsec` version 1 a été introduit le 2026-10-13 et jamais incrémenté : il est donc ambigu avec la forme V11 (2026-10-29). Aucune heuristique n'est utilisée : tout fichier v1 est legacy. Risque accepté : un fichier v1 exporté après la V11 perd sa géolocalisation.
- La mise à niveau legacy (`upgradeLegacyStudy`, `upgradeLegacySection`) est pure et idempotente. Elle détecte l'époque d'après les clés présentes (pré-V9 : `lit_code` / `lit_name` ; V9 : `link_code`, `branch_code`, `branch_name`, `cm_adr`, …), applique les renommages et suppressions Dexie V9 / V10 correspondants et supprime **toujours** la géolocalisation (`stripLocalization`) après avoir écarté les `supports` qui ne sont pas des objets. Un `link_name` seul est lu comme V9. La mise à niveau legacy n'amène le fichier qu'à la baseline : `migrateByVersionClass` exécute ensuite toutes les étapes de migration depuis `BASELINE_DATA_MODEL_VERSION`, et les notices de ces étapes suivent la notice legacy.
- Une notice info (`common.legacy-file-notice`) invite l'utilisateur à saisir ou importer à nouveau la géolocalisation.

### Retirer le support des fichiers legacy

La fonctionnalité est isolée dans `src/app/shared/domain/data-versioning/legacy/` :

1. supprimer ce dossier ;
2. supprimer les deux sites d'appel marqués `// LEGACY-FILES: remove with src/app/shared/domain/data-versioning/legacy` (import d'étude et import de canton) ;
3. supprimer la clé Transloco `common.legacy-file-notice` dans chaque fichier de langue ;
4. supprimer les fixtures legacy (`fixtures/legacy/`) et les specs.

Le build et les tests restent verts ensuite.
