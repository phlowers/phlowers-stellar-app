# Conversion vitesse / pression — conception technique

L'outil **Conversion vitesse / pression** de la page **Outils** convertit une rafale mesurée par
Météo France en rase campagne en vitesse « ingénierie » du vent et en pression sur les câbles
(US.OUT.VEN). Il ne nécessite aucune étude. Le formulaire vit dans une modale de la page Outils et
envoie ses valeurs à une task du moteur sans état. **Le calcul n'est pas encore implémenté** : la
task est un bouchon TypeScript qui répond toujours 8,1 m/s et 90 Pa. Pour le comportement côté
utilisateur, voir {doc}`../../user_guide/wind_conversion`.

---

## Fichiers clés en un coup d'œil

Les chemins sont relatifs à `src/app/`, sauf `public/`, relatif à la racine du dépôt.

| Fichier | Rôle |
|---|---|
| `features/tools/presentation/pages/tools/tools.component.html` | Modale de la page Outils : affiche le formulaire des outils `wind-pressure` et `ist-reduction`, un texte « bientôt disponible » pour les autres. Ne se ferme que par la croix ou **Échap** |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.component.ts` | Formulaire, calcul, résultats, compteur du commentaire, langue active du schéma |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.constantes.ts` | Bornes et décimales des champs, listes d'options, valeurs par défaut, formats d'affichage, schéma par langue, URL Météo France |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.interfaces.ts` | Types du formulaire, des options et des résultats |
| `features/tools/presentation/components/wind-pressure-conversion/wind-pressure-conversion.helpers.ts` | `getWindDiagramSrc()` et `toWindPressureInputs()` |
| `shared/helpers/formErrors.signals.ts` | `toNumberInputErrorSignal()` : erreur d'un champ numérique une fois modifié ou touché |
| `shared/helpers/numberValidators.ts` | `createNumberControl()` : contrôle numérique obligatoire avec bornes et décimales |
| `core/services/worker_python/tasks/types.ts` | `Task.convertWindSpeedToPressure`, son entrée et sa sortie |
| `core/services/worker_python/tasks/handle-task.ts` | Le bouchon (`mockedTasks`) |
| `public/img/convert-wind_v2.svg`, `convert-wind_v2.en.svg` | Schéma statique, textes français et anglais |

---

## La task

`Task.convertWindSpeedToPressure` est sans état : elle ne lit aucune étude, comme
`Task.getWindIncidence`.

| Entrée (`ConvertWindSpeedToPressureInput`) | Unité / valeurs |
|---|---|
| `gustSpeed` | km/h |
| `windIncidence` | °, 90 = perpendiculaire au câble |
| `terrainRoughness` | `'0'`, `'II'`, `'IIIa'`, `'IIIb'` ou `'IV'` |
| `supportHeight` | m |
| `constructionVoltage` | `'225-400'` ou `'63-90'` |
| `forceCoefficient` | `'strong'` (vents forts, tempête) ou `'weak'` (conditions travaux) |

| Sortie (`ConvertWindSpeedToPressureOutput`) | Unité |
|---|---|
| `engineeringSpeed` | m/s, moyennée sur 10 minutes en rase campagne |
| `cablePressure` | Pa |

Les sorties sont brutes : le composant les arrondit à l'affichage seulement (vitesse 1 décimale,
pression sans décimale) et ne les écrête jamais. Un `error` non nul, ou une promesse rejetée,
affiche une notification d'erreur générique, journalise via `LoggerService`, et garde les résultats
masqués.

### Le bouchon

`handleTask()` répond à une task de `mockedTasks` sans appeler Pyodide, et journalise
`Task … : MOCK answer, no Python function executed`. Le worker doit tout de même être chargé pour
répondre : le bouchon s'exécute dedans.

### Remplacer le bouchon

1. Dans `stellar-engine`, ajouter `stellar_engine/tools/wind_conversion.py` avec la formule et ses
   tests, sur le modèle de `stellar-engine/test/tools/test_temperature.py`.
2. Ajouter `convert_wind_speed_to_pressure(js_inputs)` dans `tasks/python-scripts/api.py`, décorée
   `@debug_log` comme ses voisines, qui appelle cette fonction.
3. Dans `handle-task.ts`, retirer la task de `mockedTasks` et du type `MockedTask`, et l'enregistrer
   dans `tasks` avec le nom de la fonction Python.
4. Reconstruire la roue avec `npm run set-up-mechaphlowers:engine-only` (`uv` dans le `PATH`).

Les types, le worker et le composant ne changent pas.

Un cas de référence vient de l'ancienne application : rafale 45 km/h, incidence 90°, rugosité II,
hauteur du support 50 m, 225 / 400 KV, vents faibles (case « travaux » décochée) donne 8,1 m/s et
90 Pa. Les valeurs de la maquette (100 km/h → 8,1 m/s) ne correspondent pas et ne doivent pas servir
d'oracle.

---

## Le formulaire

`WindPressureConversionComponent` est un formulaire réactif de 6 champs obligatoires. Rien n'est
sélectionné ni saisi par défaut, sauf la tension de construction (`225-400`) et le coefficient de
force (`weak`).

| Champ | Contrôle | Règle |
|---|---|---|
| Rafale | `createNumberControl(0, 300, 0)` | entier entre 0 et 300 |
| Incidence | `createNumberControl(0, 90, 0)` | entier entre 0 et 90 |
| Rugosité | `Validators.required` + `p-select` | 5 valeurs, aucune sélectionnée |
| Hauteur du support | `createNumberControl(0, 200, 2)` | entre 0 et 200, au plus 2 décimales |
| Tension de construction | `p-selectbutton`, `allowEmpty=false` | `225-400` par défaut |
| Coefficient de force | `p-selectbutton`, `allowEmpty=false` | `weak` par défaut |

Les bornes et valeurs par défaut vivent dans le fichier `.constantes.ts` ; les messages d'erreur
viennent de `getRequiredNumberInputErrorParams()` via `toNumberInputErrorSignal()`, partagé avec les
onglets d'estimation.

### Calculer

`canCalculate` est vrai quand le formulaire est valide, que `toWindPressureInputs()` ne trouve aucun
champ vide, qu'aucun calcul n'est en cours, **et que le worker Python est prêt**
(`WorkerPythonService.ready$`). Cette dernière condition compte car l'outil s'ouvre hors étude,
éventuellement juste après le démarrage de l'application : une task postée au worker avant qu'il
n'écoute n'est jamais traitée et finit en timeout de 30 s.

Pendant l'appel, le formulaire est désactivé sans émettre d'événement (pour ne pas réinitialiser les
résultats), et le bouton affiche son état de chargement.

### Résultats

- Le cadre **Résultats** n'existe qu'après un calcul réussi.
- Tout changement du formulaire le masque de nouveau : les résultats ne correspondent qu'aux entrées
  avec lesquelles ils ont été calculés.
- Le **commentaire** est un `FormControl` à part, hors du formulaire : le saisir ne masque pas les
  résultats. Il est limité à 1000 caractères (`maxlength` et `Validators.maxLength`), et le compteur
  est un signal de sa valeur.
- Le bouton **Rapport** est toujours désactivé dans cette US. Il est dans le cadre Résultats.
- Un `<output aria-live="polite">`, toujours présent dans la page, annonce les résultats aux lecteurs
  d'écran.

### Schéma

Le schéma est un `<img>` statique, identique quelle que soit l'incidence. `getWindDiagramSrc(lang)`
choisit le fichier français pour `fr` et l'anglais pour toute autre langue. La langue est la langue
active de Transloco (`langChanges$`), pas `navigator.language` : l'application ne lit jamais la
langue du navigateur, le choix de l'utilisateur est celui de la configuration de l'application.

:::{note}
`ng serve` ne voit pas les fichiers ajoutés à `public/` après son démarrage : l'image répond alors
404 avec la page `index.html`, et s'affiche vide. Redémarrez le serveur de dev après l'ajout d'une
image.
:::

### Lien Météo France

Le lien au-dessus du champ de rafale est fixe (`METEO_FRANCE_URL`) et s'ouvre dans un nouvel onglet
(`rel="noopener noreferrer"`). Il ne peut pas porter les valeurs du formulaire : les pages Météo
France s'adressent par lieu, que le formulaire ne demande pas.

---

## Tests

| Spec | Couvre |
|---|---|
| `wind-pressure-conversion.component.spec.ts` | Valeurs par défaut, bornes et décimales, activation de **Calculer** (champs et worker), appel de `runTask`, arrondis d'affichage, erreur et rejet, résultats masqués au changement, compteur du commentaire, bouton Rapport, schéma par langue |
| `wind-pressure-conversion.helpers.spec.ts` | `getWindDiagramSrc()` et `toWindPressureInputs()` |
| `tools.component.spec.ts` | Le formulaire s'ouvre pour `wind-pressure` et `ist-reduction`, « bientôt disponible » pour les autres, la modale n'est pas fermable depuis le masque |
| `tasks/handle-task.spec.ts` | La réponse bouchonnée de la task |
