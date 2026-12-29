# Adaptateurs d'import de canton

L'import de canton est indépendant du format. Chaque format de fichier est géré par un **adaptateur d'import de canton** ; le pipeline du cœur fait tout le reste (collision, validation, reprojection des coordonnées, persistance, notifications).

Cette page complète le [pipeline d'import générique](generic_import_pipeline.md).

---

## Architecture

```
src/app/shared/import/section-adapter/       ← contrat public + composition du cœur
  section-import-adapter.ts                  ← barrel : importer depuis ce fichier
  section-import-adapter.interfaces.ts       ← SectionImportAdapter, SectionImportPayload, ...
  section-import-adapters.providers.ts       ← liste finale des adaptateurs (stellar_json + optionnels)

src/adapters/section-import/                 ← adaptateurs, un dossier chacun
  section-import-adapters.config.ts          ← adaptateurs optionnels activés dans ce build
  stellar-json/                              ← adaptateur par défaut (obligatoire, exemple de référence)
  rte-custom/                                ← format canton RTE optionnel

src/app/features/study/application/services/
  section-import.service.ts                  ← orchestrateur (ImportAdapter<Section>)
```

L'orchestrateur lit le fichier une seule fois, choisit le premier adaptateur (dans l'ordre du registre) dont les extensions contiennent celle du fichier et dont `canHandle` renvoie `true`, puis exécute :

1. `adapter.import(source)` — analyse, validation de son propre format, conversion en `Section`.
2. Validation par le cœur de la `Section` obtenue (champs requis, bornes des supports), pour tous les adaptateurs.
3. Correction par les catalogues, si l'adaptateur a défini `applyCatalogCorrections` : identifiants de maintenance, tension, accroches et chaînes sont corrigés avec les catalogues locaux (un service de correction par catalogue dans `src/app/features/study/application/services/catalog-correction/`), puis les nouveaux noms de supports sont ajoutés au catalogue des accroches. Une entrée absente du catalogue des accroches lève un avertissement.
4. Reprojection des coordonnées, si l'adaptateur a renvoyé `coordinates`, puis calcul des GPS de pied manquants.
5. Contrôle de collision et persistance, puis notifications (succès, notices d'erreur d'azimut et de position, notices de l'adaptateur et des catalogues).

---

## Le contrat

```typescript
interface SectionImportAdapter {
  readonly id: string;                       // identifiant snake_case unique
  readonly formatLabel: string;              // affiché dans l'indication de dépôt
  readonly extensions: readonly string[];    // minuscules, avec le point
  readonly mimeTypes?: readonly string[];
  canHandle(source: SectionImportSource): boolean;          // rapide, synchrone, ne lève jamais d'erreur
  extractUuid(source: SectionImportSource): string | null;  // contrôle de collision, ne lève jamais d'erreur
  import(source: SectionImportSource): Promise<SectionImportPayload>;
}

interface SectionImportPayload {
  section: Section;
  coordinates?: { crs: 'LAMBERT93' | 'WGS84'; x: (number | null)[]; y: (number | null)[] };
  notices?: { severity: 'info' | 'warning'; message: string }[];
  applyCatalogCorrections?: boolean;         // false par défaut
  lineAngles?: 'provided' | 'from-coordinates'; // 'provided' par défaut
}
```

- `source` contient `fileName`, le `text` décodé et le `json` analysé (`undefined` si le texte n'est pas du JSON valide).
- `coordinates` contient une entrée `x`/`y` par support, dans l'ordre des supports.
  - `LAMBERT93` : est/nord en mètres. Le cœur (`GeopositioningService.applyImportedCoordinates`) les reprojette en GPS et renseigne `footLatitude`/`footLongitude`, puis écrase `spanAzimut`, `start_azimuth` et `position_error_meters` par support avec les valeurs reconstruites depuis les positions (voir « Contrôles de position à l'import » dans le document Système géographique). Le point de départ est le pied du premier support. Deux notices suivent l'import : un contrôle d'azimut de travée (fichier vs calculé, seuil `SPAN_AZIMUTH_ERROR_THRESHOLD_DEG` = 1°) et un contrôle de position des supports (seuil `POSITION_ERROR_THRESHOLD_METERS` = 1 m). Chacune est une notice d'information à ou sous son seuil et un avertissement au-delà ; les vecteurs d'erreurs complets sont journalisés.
  - `WGS84` : `x` est la longitude et `y` la latitude, en degrés ; appliquées telles quelles.
  - Une entrée `null` ignore la reprojection sans bloquer l'import (sauf avec `lineAngles: 'from-coordinates'`, voir plus bas).
- `notices.message` doit déjà être traduit.
- `applyCatalogCorrections: true` demande au cœur de corriger le canton converti avec les catalogues locaux. L'adaptateur se limite à la conversion et doit renseigner les clés de recherche dans la `Section` : `cm_designation`, `eel_designation`, `gmr_designation`, `voltage_idr`/`voltage_adr` et, par support, `name`, `attachmentSet`, `chainName`, `towerModel` (ex. `rte_custom`).
- `lineAngles: 'from-coordinates'` déclare que les positions des supports font foi pour les angles de ligne (`spanAngle`). La validation générique n'exige alors pas les angles de ligne, mais exige une coordonnée non `null` par support et aucun couple de points consécutifs identiques (sinon `VALIDATION_ERROR`). Après la reprojection, `GeopositioningService` reconstruit l'angle de ligne de chaque support intermédiaire à partir des gisements de ses deux portées (`deriveLineAnglesFromAzimuths` : `spanAngle[i] = (azimuth[i] − azimuth[i−1])` normalisé dans ]−180°, 180°] et converti en grades ; les valeurs intermédiaires fournies sont écrasées), puis valide de nouveau les positions avec ces angles, ce qui donne `start_azimuth` et `position_error_meters`. Le premier et le dernier support ne peuvent pas être déduits des positions : ils gardent la valeur fournie, sinon `0`. Le canton est ensuite validé de nouveau : un angle de ligne non reconstruit rejette l'import au lieu d'être enregistré comme une ligne droite. Les deux notices sont conservées.

### Erreurs

`import()` doit rejeter avec un objet de forme `ImportError` : `{ code, message, stage }`. Construire le code avec `adapterErrorCode('MON_ADAPTATEUR_RAISON')` et traduire le message dans l'adaptateur. Le cœur transmet ces erreurs telles quelles ; toute autre valeur levée est encapsulée dans une `MAPPING_ERROR` générique.

---

## Activer et désactiver des adaptateurs

- `stellar_json` est l'adaptateur par défaut et est **toujours** enregistré par le cœur. Il ne peut pas être retiré via la configuration.
- Les adaptateurs optionnels sont listés dans `src/adapters/section-import/section-import-adapters.config.ts` :

```typescript
export const OPTIONAL_SECTION_IMPORT_ADAPTER_PROVIDERS: Provider[] = [
  ...provideSectionImportAdapter(RteCustomAdapter)
];
```

L'ordre compte : le premier adaptateur qui reconnaît le contenu l'emporte. Un adaptateur non importé dans ce fichier n'est pas embarqué dans le build.

Une règle de lint interdit d'importer `@adapters/*` depuis `src/app/**` (sauf le fichier de composition) et d'importer `@features/*` depuis `src/adapters/**`.

---

## Écrire un adaptateur

1. Créer `src/adapters/section-import/<nom>/` avec une classe `*.adapter.ts` (`@Injectable()`, sans `providedIn`) qui implémente `SectionImportAdapter`.
2. Garder interfaces, constantes et fonctions pures dans des fichiers co-localisés `*.interfaces.ts`, `*.constantes.ts` et `*.helpers.ts`, avec leurs specs et fixtures.
3. Livrer les textes propres à l'adaptateur sous forme de scope Transloco dans le dossier (`i18n/en.json`, `i18n/fr.json`) et les résoudre avec `selectTranslate(clé, params, scope)`, afin qu'ils disparaissent avec l'adaptateur.
4. L'enregistrer dans `section-import-adapters.config.ts`.

`stellar-json/` est l'implémentation de référence.

---

## `rte-custom` : cantons de garde

Un canton dont `CANTON_TYPE` vaut `GARDE` (insensible à la casse, `isGuardCantonType`) est un canton de garde. Il n'a ni accroche câble ni données de chaîne ; l'adaptateur le mappe et le valide donc différemment :

| Aspect | Canton de phase | Canton de garde |
|---|---|---|
| `Section.type` | `CANTON_TYPE` en minuscules | `'guard'` (`toSectionType`) |
| `electric_phase_number` | `PHASE_ELECTRIQUE_NUMERO` | `0` |
| `attachmentHeight` | `ACCROCHE_CABLE_Z_LAMBERT93` | `ACCROCHE_SET_Z_LAMBERT93` |
| Champs de chaîne (`chainName`, `chainLength`, `chainWeight`, `chainV`, `chainSurface`) | lus dans le fichier | non lus : valeurs par défaut du formulaire |
| `spanAngle` | lu dans le fichier (obligatoire) | lu dans le fichier s'il est présent ; reconstruit par le cœur depuis les positions (`lineAngles: 'from-coordinates'`) |
| `counterWeight` | lu dans le fichier | lu dans le fichier, valeur par défaut du formulaire si vide |
| Champs d'accroche obligatoires | `ACCROCHE_CABLE_Z_LAMBERT93`, `ANGLE_LIGNE`, `CHAINE_DRN_LONGUEUR`, `CHAINE_DRN_POIDS`, `HAUTEUR_SOUS_CONSOLE`, `LONGUEUR_BRAS`, `PIED_Z_LAMBERT93` | `ACCROCHE_SET_Z_LAMBERT93`, `HAUTEUR_SOUS_CONSOLE`, `LONGUEUR_BRAS`, `PIED_Z_LAMBERT93` |
| Notices d'azimut et de position | oui | oui |

Le nom du canton garde le libellé `GARDE` sans numéro de phase.

---

## Format par défaut : `.stsec`

L'export de canton écrit `<nom du canton>.stsec`, une enveloppe JSON relue par l'adaptateur `stellar_json` :

```json
{
  "format": "stellar-section",
  "version": 2,
  "app_version": "1.2.3",
  "section": { "uuid": "...", "name": "...", "supports": [] },
  "coordinates": { "crs": "WGS84", "x": [], "y": [] }
}
```

- `coordinates` est optionnel (même signification que dans le payload).
- `version` est la version du modèle de données du fichier : `max(DATA_MODEL_VERSION, data_version du canton)`.
- Une `version` supérieure à celle prise en charge n'est pas une erreur : le fichier est importé sans migration (les champs inconnus sont conservés) et un avertissement est affiché. Une `version` absente ou non numérique rend l'enveloppe invalide.
- Un fichier de `version` 1 (écrit avant le versionnement du modèle de données) est un fichier legacy : il est mis à niveau, sa géolocalisation est supprimée et une notice d'information est affichée.
- Par rétrocompatibilité, un `Section` brut sérialisé dans un fichier `.json` reste accepté (lu comme un fichier legacy).
- L'export est disponible depuis le tableau des cantons et depuis la barre d'outils du studio.
