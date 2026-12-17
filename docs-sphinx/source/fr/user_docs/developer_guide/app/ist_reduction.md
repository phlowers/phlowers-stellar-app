# Réduction d'IST — conception technique

L'outil **Réduction d'IST** de la page **Outils** calcule l'IST réduit d'un câble pour l'hiver,
l'intersaison et l'été, à partir des conditions constatées lors d'une visite (US.OUT.IST). Il ne
nécessite aucune étude. Le formulaire vit dans une modale de la page Outils et envoie ses valeurs à une
tâche moteur sans état. **Le calcul n'est pas encore implémenté** : la tâche est un mock TypeScript.
Pour le comportement côté utilisateur, voir {doc}`../../user_guide/ist_reduction`. L'outil est
construit sur le modèle de {doc}`wind_conversion`.

---

## Fichiers clés

Les chemins sont relatifs à `src/app/`, sauf `public/`, relatif à la racine du dépôt.

| Fichier | Rôle |
|---|---|
| `features/tools/presentation/pages/tools/tools.component.html` | Modale de la page Outils : affiche le formulaire pour l'outil `ist-reduction` |
| `features/tools/presentation/components/ist-reduction/ist-reduction.component.ts` | Formulaire, listes du catalogue, calcul, résultats, compteur du commentaire |
| `features/tools/presentation/components/ist-reduction/ist-reduction.constantes.ts` | Bornes et décimales des champs, valeurs par défaut, saisons, format d'affichage des résultats |
| `features/tools/presentation/components/ist-reduction/ist-reduction.interfaces.ts` | Types du formulaire, des options et des résultats |
| `features/tools/presentation/components/ist-reduction/ist-reduction.helpers.ts` | `toIstInputs()`, `toUniqueSortedOptions()`, `createSeasonForm()` |
| `features/tools/presentation/tools-shared.constantes.ts`, `tools-shared.interfaces.ts`, `tools-shared.helpers.ts` | `COMMENT_MAX_LENGTH`, `NumberLimits`, `lockForm()` (verrouille le formulaire pendant le calcul sans émettre d'événement) et `createCommentControl()`, partagés avec l'outil Vent |
| `shared/helpers/formErrors.signals.ts` | `toNumberInputErrorSignal()` : erreur d'un champ numérique une fois modifié ou touché |
| `shared/helpers/numberValidators.ts` | `createNumberControl()` : contrôle numérique obligatoire avec bornes et décimales |
| `core/services/worker_python/tasks/types.ts` | `Task.calculateReducedIst`, son entrée et sa sortie |
| `core/services/worker_python/tasks/handle-task.ts` | Le mock (`mockedTasks`) |

---

## La tâche

`Task.calculateReducedIst` est sans état : elle ne lit aucune étude.

| Entrée (`CalculateReducedIstInput`) | Unité / valeurs |
|---|---|
| `cable` | Câble complet du catalogue (`CatalogCable`) |
| `measuredIntensity` | A, courant lors de la visite, dans un seul câble |
| `measuredTemperatureDifference` | °C (le champ du formulaire est `measuredTemperatureDelta`) |
| `maxConductorTemperature` | °C, limite thermique du matériel (le champ du formulaire est `thermalLimit`) |
| `windSpeed` | m/s, perpendiculaire au câble, une valeur pour les trois saisons |
| `ambientTemperatureWinter`, `ambientTemperatureIntermediate`, `ambientTemperatureSummer` | °C |
| `solarIrradianceWinter`, `solarIrradianceIntermediate`, `solarIrradianceSummer` | W/m² |

Le contrat est à plat, tel que défini par l'équipe Python. `toIstInputs` y projette les sous-formulaires
par saison du formulaire.

La liaison et la LIT sont un contexte facultatif pour l'utilisateur : elles ne sont **pas** envoyées au
moteur.

| Sortie (`CalculateReducedIstOutput`) | Unité |
|---|---|
| `istReductionWinter`, `istReductionIntermediate`, `istReductionSummer` | A, valeurs brutes |

Aucune conversion d'unité n'est faite en TypeScript. `toIstReductionResult` projette la sortie à plat sur
le `IstReductionResult` par saison du composant. Le composant arrondit les résultats à l'entier
pour l'affichage uniquement (`DecimalPipe`, `1.0-0`) et conserve les valeurs brutes. Un `error` non
nul, un résultat absent, un câble inconnu ou une promesse rejetée affichent une notification d'erreur
générique, journalisent via `LoggerService` et laissent les résultats masqués.

### Le mock

`handleTask()` répond à une tâche de `mockedTasks` sans appeler Pyodide, et journalise
`Task … : MOCK answer, no Python function executed`. La réponse est `1234.56` (hiver), `1000.4`
(intersaison) et `800.6` (été) : valeurs distinctes et non entières, pour détecter une inversion de
saisons et exercer l'arrondi d'affichage. Le cadre « Résultats » affiche un avertissement
(`results-placeholder-warning`) pour que les utilisateurs ne prennent pas ces constantes pour des
limites matériel.

### Remplacer le mock

L'équipe Python développe la fonction « intensity limitation of thermohl » du thermal engine. Une fois
livrée :

1. Aligner le contrat ci-dessus avec sa signature, ses unités et ses erreurs ; ajuster les types
   d'entrée et de sortie.
2. Dans `stellar-engine`, ajouter `stellar_engine/tools/reduced_ist.py` qui appelle le thermal engine
   pour chaque saison, avec ses tests (un cas de référence métier est nécessaire).
3. Ajouter `calculate_reduced_ist(js_inputs)` à `tasks/python-scripts/api.py`, décorée avec
   `@debug_log` comme ses voisines.
4. Dans `handle-task.ts`, retirer la tâche de `mockedTasks` et du type `MockedTask`, et l'enregistrer
   dans `tasks` avec le nom de la fonction Python.
5. Reconstruire le wheel avec `npm run set-up-mechaphlowers:engine-only` (`uv` dans le `PATH`), et
   retirer « Le mock » et les mentions de calcul provisoire de la documentation. Retirer aussi
   l'avertissement `results-placeholder-warning` du cadre « Résultats », ses clés i18n (`en.json`,
   `fr.json`) et son test.

---

## Le formulaire

`IstReductionComponent` est un formulaire réactif typé. Le câble, la liaison et la LIT viennent du
catalogue (`CablesService.getCables()`, `LinesService.getLines()`), chargés une fois à l'ouverture de
l'outil, dédoublonnés et triés par `toUniqueSortedOptions()`. Rien n'est sélectionné par défaut dans
ces listes.

| Champ | Contrôle | Règle | Défaut |
|---|---|---|---|
| Nom du câble | `p-select` avec filtre | `Validators.required`, issu du catalogue | aucun |
| Liaison - ADR | `p-select` avec filtre, effaçable | facultatif, `link_adr` unique | aucun |
| LIT - ADR | `p-select` avec filtre, effaçable | facultatif, `lit_adr` unique | aucun |
| Rapport STH : courant | `createNumberControl(0, 4000, 0)` | entier, 0 à 4000 | aucun |
| Rapport STH : delta de température | `createNumberControl(-300, 300, 2)` | 2 décimales au plus | aucun |
| Limite thermique | `createNumberControl` sans borne, 2 décimales | obligatoire | 100 |
| Vent perpendiculaire au câble | `createNumberControl(0, 20, 1)` | 1 décimale au plus | 0,6 |
| Température extérieure hiver | `createNumberControl(0, 250, 2)` | 2 décimales au plus | 10 |
| Température extérieure intersaison / été | `createNumberControl(-50, 99, 0)` | entier | 20 / 30 |
| Flux solaire, par saison | `createNumberControl(0, 1500, 0)` | entier | 400 / 600 / 30 |

Les bornes et valeurs par défaut vivent dans le fichier `.constantes.ts`. L'US ne donne aucune borne
pour la limite thermique. La valeur par défaut du flux solaire d'été (30) est celle de l'US, qui diffère
de la maquette (800) : c'est une constante, à confirmer avec le métier.

### Calculer

`canCalculate` est vrai quand le formulaire est valide, que le câble sélectionné existe dans le
catalogue, qu'aucun calcul n'est en cours **et que le worker Python est prêt**
(`WorkerPythonService.ready$`) : une tâche postée au worker avant qu'il n'écoute n'est jamais
répondue et se termine par un timeout.

`calculate()` charge le câble complet avec `CablesService.getCable()`, construit l'entrée avec
`toIstInputs()` (qui renvoie `null` si un champ est vide), puis appelle `runTask`. Pendant l'appel, le
formulaire est désactivé sans émettre d'événement (pour ne pas réinitialiser les résultats) et le
bouton affiche son état de chargement.

### Résultats

- Le cadre **Résultats** n'existe qu'après un calcul réussi.
- Toute modification du formulaire le masque de nouveau : les résultats ne correspondent qu'aux
  entrées avec lesquelles ils ont été calculés.
- Les trois valeurs (hiver, intersaison, été) sont en lecture seule, arrondies à l'entier, en A.
- Le **commentaire** est un `FormControl` distinct, hors du formulaire : le saisir ne masque pas les
  résultats. Il est limité à 1000 caractères (`Validators.maxLength`), et le compteur est un signal de
  sa longueur.
- Le bouton **Rapport** est toujours désactivé dans cette US.
- Un `<output aria-live="polite">` annonce les trois valeurs aux lecteurs d'écran.

---

## Tests

| Spec | Couvre |
|---|---|
| `ist-reduction.component.spec.ts` | Valeurs par défaut, bornes et décimales, listes du catalogue, liaison et LIT facultatives, activation de **Calculer** (champs et worker), appel de `runTask`, saisons non inversées, arrondi d'affichage, erreur et rejet, résultats masqués à la modification, compteur du commentaire, bouton Rapport |
| `ist-reduction.helpers.spec.ts` | `toIstInputs()` et `toUniqueSortedOptions()` |
| `tools.component.spec.ts` | Le formulaire s'ouvre pour `ist-reduction` |
| `tasks/handle-task.spec.ts` | La réponse mockée de la tâche, sans appel Python |
