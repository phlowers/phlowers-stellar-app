# Processus de mise à jour du catalogue

Les données de référence du catalogue (câbles, chaînes, attaches, lignes, équipes de
maintenance, configuration des obstacles) sont stockées hors ligne dans Dexie/IndexedDB et
actualisées par un mécanisme **indépendant de la mise à jour de l'application** décrite dans
[Processus de mise à jour de l'application](application_update.md). Les catalogues continuent
à se mettre à jour pendant qu'une version de l'application attend le prochain démarrage, afin
que personne ne reste bloqué avec des données de référence obsolètes.

## Aperçu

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

Fichiers sources :

- `stellar/src/app/shared/catalog/services/catalog-update.service.ts` — orchestrateur, et progression de l'import.
- `stellar/src/app/shared/catalog/services/catalog-base.service.ts` — classe de base des six services de
  catalogue : disponibilité et import du fichier.
- `stellar/src/app/core/guards/catalog-ready.guard.ts` — retient les routes connectées jusqu'à la fin des imports du
  démarrage.
- `stellar/src/app/shared/catalog/services/catalog-lock.service.ts` — Web Locks coordonnant les imports de plusieurs
  fenêtres.
- `stellar/src/app/shared/components/catalog-import-progress/` — écran de progression affiché pendant la vérification
  du manifeste et les imports du démarrage.
- `stellar/src/app/shared/catalog/csv-import/internal/verified-download.helpers.ts` — téléchargement + hachage SHA-256.
- `stellar/src/app/shared/catalog/csv-import/internal/run-worker-import.helpers.ts` — import en staging + promotion atomique.
- `stellar/src/app/infrastructure/database/app-database.versions.ts` — schéma de la table de staging (`STAGING_TABLE_PREFIX`).
- `stellar/src/sw/catalogs.ts` — route et préchargement des fichiers de catalogue versionnés par le service worker.
- `stellar/scripts/create_assets_list_for_service_worker.py` — génère `data_hashes` dans `catalog-manifest.json`
  (et dans `assets_list.json`, conservé pour l'ancien système de mise à jour).

Les fichiers de données du catalogue se trouvent dans `stellar/public/data/*.csv` et
`stellar/public/data/obstacle_configuration.json`. Ils sont exclus du précache du service
worker (voir [Processus de mise à jour de l'application](application_update.md)) et reçoivent
à la place une entrée SHA-256 par fichier sous `data_hashes` dans `catalog-manifest.json`,
toujours lu sur le réseau (`cache: 'no-store'`, délai de 10 s).

## Mécanisme de mise à jour

### 1. Déclenchement — uniquement après authentification

`CatalogUpdateService.updateCatalogsIfNeeded()` est déclenché une seule fois par
`AppComponent`, dès que `AuthService.currentUser()` devient vrai. C'est un strict no-op
(aucun appel réseau, aucun import) tant que l'utilisateur n'est pas authentifié, et quand
`catalog-manifest.json` est injoignable (les catalogues déjà importés restent utilisables hors
ligne).

Le même passage est attendu par `catalogReadyGuard` (`canActivateChild` sur les routes
connectées), si bien qu'une page ne s'ouvre jamais avec des catalogues sur le point de changer.
La navigation initiale du routeur n'est pas bloquante : le composant racine est affiché
d'abord, donc pendant que le guard attend, l'utilisateur voit les toasts et, pendant la
récupération du manifeste et l'import des catalogues, l'écran de progression (voir la
section 7).

### 2. Comparaison de hash — seuls les catalogues modifiés sont téléchargés

Pour chacun des six catalogues (`maintenance-teams.csv`, `lines.csv`, `cables.csv`,
`chains.csv`, `attachments.csv`, `obstacle_configuration.json`), le service compare le hash
issu de `data_hashes` de `catalog-manifest.json` à `metadata.get('catalog_hash:<filename>')`
déjà stocké dans Dexie. Un catalogue n'est téléchargé et importé que si le hash est manquant
ou différent.

### 3. Import au démarrage suivant

Un fichier de catalogue est téléchargé depuis une URL versionnée et immuable :
`/data/<fichier>?v=<sha256>`. Le service worker sert ces URL en cache d'abord (cache
`stellar-catalogs-v1`, au plus 12 entrées : 6 catalogues x 2 versions), si bien qu'un
catalogue ne change jamais pendant que l'utilisateur travaille :

- la nouvelle version est déjà en cache : elle est importée tout de suite, sans aucune
  requête réseau ;
- le catalogue n'a jamais été importé (premier démarrage), ou aucun service worker ne
  contrôle la page : il est téléchargé et importé tout de suite, quel que soit le réseau —
  l'application est inutilisable sans lui ;
- sinon la page demande au service worker de le précharger en arrière-plan (message
  `PREFETCH_CATALOGS`, un fichier à la fois, soumis à la règle réseau et à la réserve
  d'espace), et il est importé au démarrage suivant.

Une copie en cache qui échoue à la vérification ci-dessous est supprimée du cache puis
téléchargée une fois de plus depuis le réseau.

### 4. Téléchargement vérifié — un seul fetch, SHA-256 incrémental

`downloadAndHash()` télécharge le catalogue une seule fois, alimentant
un hacheur SHA-256 incrémental (`hash-wasm`) morceau par morceau au fur et à mesure que le
corps de la réponse est streamé, et renvoie à la fois le `Blob` brut et le condensé
hexadécimal résultant. Si `expectedHash` est fourni et ne correspond pas, l'import est rejeté
**avant** que quoi que ce soit ne soit écrit dans Dexie — les données de catalogue précédentes
et leur hash enregistré restent intacts.

Le téléchargement est interrompu quand rien n'est reçu pendant 30 s, et il signale les octets
reçus après chaque morceau (voir la section 7).

### 5. Import en staging, puis promotion atomique

Le contenu vérifié est analysé (PapaParse pour le CSV, `JSON.parse` pour la configuration des
obstacles) et écrit uniquement dans les tables `staging_<table>` — jamais directement dans les
tables live. Une fois le staging entièrement peuplé, `promoteStagingToLive()` copie le staging
vers la ou les tables live par lots bornés et écrit `catalog_hash:<filename>` dans `metadata`,
le tout au sein d'une **seule transaction Dexie**. Les données d'un catalogue et son hash
enregistré changent donc toujours ensemble, ou pas du tout ; un import échoué/interrompu
laisse les données de catalogue précédentes pleinement utilisables hors ligne.

### 6. Isolation par catalogue

Un échec sur un catalogue (erreur réseau, téléchargement bloqué, hash non concordant, erreur
de parsing) est journalisé via `LoggerService` et signalé à l'utilisateur via
`NotificationService` (un toast d'avertissement nommant les catalogues), mais ne bloque jamais
la mise à jour des autres catalogues. Le toast s'affiche aussi quand l'échec survient au
démarrage : le composant racine, avec ses toasts, est affiché avant l'exécution des route
guards.

### 7. Progression et limite de temps au démarrage

**Progression.** `CatalogUpdateService.importProgress` est un signal qui contient les octets
reçus et le total attendu pendant l'import des catalogues, et `null` sinon. `AppComponent`
affiche `CatalogImportProgressComponent` par-dessus la page tant qu'il est défini : un titre,
un élément natif `<progress>` et les mégaoctets reçus.

- Les octets viennent du worker : après chaque morceau, il poste un message
  `download-progress`, transmis par `onDownloadProgress` (`CsvImportClientService.importCsv()`,
  puis `CatalogBaseService.importFromFile()`).
- Le total est la somme des `data_sizes` des catalogues importés à ce démarrage. Tous les
  catalogues sont planifiés avant le premier import, donc le total est connu dès le début.
  Quand le manifeste ne donne pas toutes les tailles (celui du serveur de développement n'en
  donne aucune), le total vaut `null` et la barre est indéterminée.
- Les octets sont comptés par catalogue, si bien qu'un catalogue téléchargé à nouveau après un
  contrôle d'intégrité échoué n'est pas compté deux fois. Le signal est remis à `null` à la fin
  du passage, quelle qu'en soit l'issue.
- La barre ne mesure que le téléchargement : elle marque une pause pendant l'écriture de chaque
  catalogue dans IndexedDB.
- Avant cela, pendant la récupération du manifeste, `CatalogUpdateService.fetchingManifest`
  vaut `true`. `AppComponent` affiche alors le même composant avec une progression `null` :
  le titre **Vérification des données de référence** et une barre indéterminée, sans chiffres.
- L'écran reste masqué pendant ses 0,3 premières secondes (délai d'animation CSS), pour qu'un
  manifeste qui répond aussitôt ne clignote pas à chaque démarrage.
- Seul le titre est une région live (un `<output>` dans le `<h1>`) : les chiffres changent après
  chaque morceau et ne sont pas lus par les lecteurs d'écran.

**Limite de temps.** `downloadAndHash()` interrompt le téléchargement quand rien n'est reçu
pendant `DOWNLOAD_STALL_TIMEOUT_MS` (30 s) : d'abord en attendant les en-têtes de la réponse,
puis entre deux morceaux du corps. Elle limite le silence, pas la durée totale : le
téléchargement lent mais régulier d'un gros catalogue n'est jamais coupé. Un téléchargement
interrompu échoue comme tout autre import : le hash enregistré reste intact, le toast
d'avertissement nomme le catalogue, et il est retenté au démarrage suivant.

**Plusieurs fenêtres.** Les imports sont sérialisés entre fenêtres par le verrou d'import
(`CatalogLockService`). Une fenêtre qui démarre pendant qu'une autre importe attend la fin de
cet import avant de faire quoi que ce soit : elle affiche une page blanche, sans l'écran de
progression, car elle ne sait pas encore ce qu'elle va importer. Si l'autre fenêtre a abandonné
un téléchargement bloqué, la fenêtre en attente tente elle-même ce téléchargement, donc chaque
fenêtre en attente peut attendre jusqu'à 30 s de plus.

## Documentation associée

- [Processus de mise à jour de l'application](application_update.md) — service worker,
  règle réseau et cycle de mise à jour.
- [Base de données hors ligne](offline_database.md) — conventions Dexie/`StorageService`.
