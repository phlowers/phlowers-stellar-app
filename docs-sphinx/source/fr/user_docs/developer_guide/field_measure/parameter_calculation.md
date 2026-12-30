# Onglet Calcul du paramètre

## Objectif

L'onglet **Calcul du paramètre** fournit des méthodes de mesure de terrain pour calculer le paramètre électrique de fléchage à partir d'observations d'angle et de distance sur site. Les méthodes **PAPOTO** et **Tangent Aiming** (variantes Support, Intérieur, Extérieur ; voir {doc}`tangent_aiming`) sont implémentées ; la méthode PEP est calculée par le moteur (`Task.calculatePep`).

Le paramètre calculé alimente ensuite l'onglet **Paramètre à 15 °C sans vent** en mode « auto », qui utilise le paramètre et l'incertitude de la méthode retenue (`getActiveParameterOutput()` : `outputs.papoto` ou les `outputs.tangentAiming*` de la variante sélectionnée) pour effectuer les calculs thermiques suivants.

## Arborescence des composants et fichiers

L'onglet de calcul du paramètre est implémenté par les composants suivants (chemins relatifs depuis `src/app/features/studio/field-measuring/`) :

- **Sélecteur de méthode et conteneur** : `presentation/components/calculus-setting/calculus-setting.component.ts` et `.html`
  - Boutons radio pour PAPOTO, Tangent Aiming (Support, Intérieur, Extérieur), PEP
  - Affichage conditionnel du composant enfant selon la sélection
- **Formulaire de mesure PAPOTO** : `presentation/components/calculus-setting/papoto/papoto.component.ts` et `.html`
  - Champs de saisie pour la longueur de portée, la différence d'altitude et 12 angles (HL, H1–H3, HR, VL, V1–V3, VR)
  - Boîte de dialogue d'aide (`app-parameter-help-dialog`, déplaçable pour PAPOTO) affichant le diagramme PAPOTO
  - Section de résultats (paramètre, incertitude, paramètres 1–2, 2–3, 1–3, critère de validité à 0,5 %)
- **Formulaire PEP** : `presentation/components/calculus-setting/pep/pep.component.ts`, avec `pep.helpers.ts` (validation, options de support, valeurs par défaut), `pep.constantes.ts` (`PEP_FIELD_RULES`, `PEP_SIGHTS`) et `pep.interfaces.ts`
- **Modèle de domaine** : `domain/types.ts` (exporte l'interface `FieldMeasure` avec les champs PAPOTO et `PapotoResult`)
- **Helpers** : `presentation/helpers.ts` et `presentation/constants.ts`
- **Mesure de terrain principale** : `presentation/components/field-measuring/field-measuring.component.ts` (cycle de vie, validation, synchronisation des onglets)

## Flux de données

```{mermaid}
sequenceDiagram
    User->>PapotoComponent: Remplir HL, H1..H3, HR, VL, V1..V3, VR, etc.
    User->>PapotoComponent: Cliquer sur « Calculer »
    PapotoComponent->>WorkerPythonService: runTask(Task.calculatePapoto, {inputs})
    WorkerPythonService->>Pyodide Worker: Passer la tâche + dictionnaire d'entrée au worker web
    Pyodide Worker->>handle-task: Envoyer Task.calculatePapoto → calculate_papoto
    handle-task->>api.py: Appeler calculate_papoto(js_inputs.to_py())
    api.py->>papoto.py: Appeler calculate_papoto(inputs) depuis stellar_engine.tools
    papoto.py->>PapotoParameterMeasure: Créer et exécuter PapotoParameterMeasure()
    PapotoParameterMeasure->>mechaphlowers: Calculer 3 paramètres PAPOTO (1-2, 2-3, 1-3)
    mechaphlowers-->>PapotoParameterMeasure: Retourner paramètre, validité, parameter_1_2, parameter_2_3, parameter_1_3
    PapotoParameterMeasure->>uncertainty: Monte Carlo (draw_number=1000, angle_error=0.01 grad)
    uncertainty-->>PapotoParameterMeasure: Retourner std_parameter_valid_values
    PapotoParameterMeasure-->>papoto.py: Retourner {parameter, parameter_1_2, parameter_2_3, parameter_1_3, checkValidity, uncertainty}
    papoto.py-->>api.py: Retourner dictionnaire de résultats
    api.py-->>handle-task: Retourner le résultat au worker Pyodide
    Pyodide Worker-->>WorkerPythonService: postMessage(result)
    WorkerPythonService-->>PapotoComponent: Résoudre avec {result, error}
    PapotoComponent->>PapotoComponent: Mettre à jour measureData().outputs.papoto
    PapotoComponent->>User: Afficher les résultats (paramètre, incertitude, paramètres, critère)
```

## Entrées et sorties

### Entrées de `calculate_papoto`

Tous les angles sont exprimés en **grads (Gr)** (100 grad = 90°). Les distances sont en **mètres (m)**.

| Champ | Type | Unité | Signification |
|---|---|---|---|
| `spanLength` | number | m | Longueur mesurée de la portée (distance entre les deux supports) |
| `measuredElevationDifference` | number | m | Distance verticale entre les points d'attache du câble gauche et droit |
| `HL` | number | Gr | Angle horizontal du support gauche au point de mesure gauche |
| `H1` | number | Gr | Angle horizontal au premier point intermédiaire |
| `H2` | number | Gr | Angle horizontal au deuxième point intermédiaire |
| `H3` | number | Gr | Angle horizontal au troisième point intermédiaire |
| `HR` | number | Gr | Angle horizontal du support droit au point de mesure droit |
| `VL` | number | Gr | Angle vertical du support gauche au point de mesure gauche |
| `V1` | number | Gr | Angle vertical au premier point intermédiaire |
| `V2` | number | Gr | Angle vertical au deuxième point intermédiaire |
| `V3` | number | Gr | Angle vertical au troisième point intermédiaire |
| `VR` | number | Gr | Angle vertical du support droit au point de mesure droit |

**Support de gauche** : l'utilisateur choisit dans une liste déroulante. Les deux options sont les supports gauche et droit de la portée.

### Sorties de `calculate_papoto`

| Champ | Type | Unité | Signification |
|---|---|---|---|
| `parameter` | number | m | Moyenne des trois paramètres PAPOTO calculés à partir des paires de points 1–2, 2–3 et 1–3 |
| `parameter_1_2` | number | m | Paramètre PAPOTO calculé à partir des points de mesure 1 et 2 |
| `parameter_2_3` | number | m | Paramètre PAPOTO calculé à partir des points de mesure 2 et 3 |
| `parameter_1_3` | number | m | Paramètre PAPOTO calculé à partir des points de mesure 1 et 3 |
| `checkValidity` | boolean | — | Indique si le critère de validité (0,5 %) est satisfait (true si la validité < 0,005) |
| `uncertainty` | number | m | $2 \times \text{std}(\text{paramètre des échantillons valides})$, calculé via Monte Carlo (1000 tirages, erreur d'angle ±0,01 grad) |

## Champs de `FieldMeasure`

Le modèle `FieldMeasure` stocke à la fois les entrées et les sorties :

### Entrées (depuis le formulaire PAPOTO)

- `leftSupport: string | null` – support sélectionné (par exemple, « 1 », « 2 »)
- `spanLength: number | null` – longueur de portée mesurée (m)
- `measuredElevationDifference: number | null` – différence d'altitude mesurée (m)
- `HL, H1, H2, H3, HR: number | null` – angles horizontaux (Gr)
- `VL, V1, V2, V3, VR: number | null` – angles verticaux (Gr)

### Sorties

- `outputs.papoto: PapotoResult | null` – objet résultat contenant les six champs ci-dessus (paramètre, parameter_1_2, parameter_2_3, parameter_1_3, checkValidity, uncertainty)

## Validation et gestion des erreurs

### Validation du formulaire

Les 13 champs sont obligatoires (appliqués par `isFormValid()` calculé dans `PapotoComponent`) :
- le support de gauche doit être sélectionné
- tous les champs de longueur de portée, d'altitude et d'angle doivent avoir une valeur non nulle

Le bouton **Calculer** reste désactivé tant que tous les champs ne sont pas remplis.

### Erreurs de calcul

Si une erreur survient pendant le calcul Python (par exemple, plage d'angle invalide, échec de convergence), ce qui suit se produit :

1. le drapeau d'erreur `papotoError` est défini à true.
2. le message d'erreur **« Une erreur s'est produite »** (`field-measuring.papoto.error-message`) est affiché à l'utilisateur.
3. `outputs.papoto` est effacé (mis à `null`).
4. la section de résultats est masquée.

Les détails de l'erreur sont consignés dans la console du navigateur, mais ne sont pas exposés à l'utilisateur final dans l'interface.

## Intégration avec l'onglet Paramètre à 15 °C

Quand l'utilisateur ouvre l'onglet **Paramètre à 15 °C sans vent** en mode de mise à jour **« auto »** :

1. Le paramètre est lu depuis `getActiveParameterOutput()` (`outputs.papoto.parameter` pour PAPOTO)
2. L'incertitude est lue depuis la même sortie (`outputs.papoto.uncertainty` pour PAPOTO)

Si l'utilisateur bascule en mode **« manuel »**, les valeurs préremplies automatiquement sont conservées et deviennent modifiables. Toute modification des entrées PAPOTO (HL, H1, etc., ou longueur de portée) efface le résultat obsolète (`outputs.papoto = null`), forçant ainsi un recalcul si nécessaire.

## Rapport et export

Une fois la mesure enregistrée (voir {doc}`terrain_data`), les entrées et le résultat PAPOTO sont exportés dans `parameterCalculation.method.papoto` par `buildPapotoMethodExport` (`presentation/field-measure-export.helpers.ts`) : distances horizontale et verticale entre accrochages mesurées (`spanLength`, `measuredElevationDifference`), calculées (`horizontal_distance` et `elevation` de `litData.output_parameters` pour le support de gauche de la portée), angles horizontaux et verticaux, paramètres intermédiaires 1-2, 2-3 et 1-3, et `calculatedParameter` (`{ parameter, criterion: { threshold: 0.5, unit: "%", status } }`, `PAPOTO_VALIDITY_CRITERION_PERCENT`). `parameterCalculation.leftSupport` est le numéro de support affiché par le formulaire PAPOTO. L'export PEP est décrit dans la section Méthode PEP ci-dessous.

## Méthode PEP

Le formulaire PEP (`PepComponent`) écrit dans `measureData` (`model` bidirectionnel). `calculate()` efface `outputs.pep`, exécute `Task.calculatePep` (`calculate_pep` dans `stellar_engine/tools/pep.py`, entrées construites par `buildPepTaskInputs`) et stocke le `PepResult` dans `outputs.pep`. Le bouton est désactivé et la zone de résultats marquée `aria-busy` pendant le calcul du moteur. Un résultat est ignoré si la mesure, le support de gauche ou une entrée a changé entre-temps.

L'`uncertainty` du résultat est absolue, en mètres, arrondie à une décimale, comme pour les autres méthodes (elle alimente l'onglet 15 °C). "uncertainty" est calculée d'après l'écart maximal entre les résultats intermédiaires calculés pour chaque point de mesure (`parameter_1`, `parameter_2` et `parameter_3`).

Les erreurs du moteur sont journalisées et affichées dans un toast d'erreur (message générique si aucun code n'est reconnu, ou si la tâche est rejetée) :

| Erreur Python | Cause |
|---|---|
| `PepPointOutOfSpanError` | Un X mesuré n'est pas strictement dans la portée (`0 < X < longueur de portée` ; `X = 0` ou `X = longueur de portée` inclus). Le formulaire ne le valide pas |
| `PepPointNearSupportError` | Un X mesuré est dans la zone interdite près d'un support (cf. `measure_uncertainty.pep.forbidden_zone_percentage`) |
| `PepParameterOutOfRangeError` | Un paramètre (`parameter`, `parameter_1` à `parameter_3`) est hors de 20 à 4000 m (RG.PEP.PAR-RES.1) ; la plage n'existe que dans `pep.py` (`PEP_PARAMETER_MIN`, `PEP_PARAMETER_MAX`) |
| `ConvergenceError` | La recherche du moteur n'a pas convergé |

| Règle | Comportement |
|---|---|
| RG.PEP.SUP.1 | Options du support de gauche = tous les supports de la section, valeur = index du support, libellé tronqué à 5 caractères (`buildPepSupportOptions`) |
| RG.PEP.SUP.3 | À la sélection de PEP (ou à l'ouverture d'une mesure ancienne), un `pepLeftSupport` vide prend le support de départ de la portée (`applyPepDefaults`) |
| RG.PEP.LON/DEN/XV/YV.1 | Bornes et décimales max par entrée dans `PEP_FIELD_RULES` : longueur et X de 0 à 5000, dénivelé et Y de −1000 à 1000, 2 décimales |
| RG.PEP.*.2 | Les entrées numériques valent 0 par défaut (`PEP_INPUT_DEFAULTS`, `applyPepDefaults`) |
| RG.PEP.LON-CAL.1 / DEN-CAL.1 | Longueur / dénivelé calculés lus dans `litData` pour la portée commençant au support de gauche |
| RG.PEP.CAL-BNT.1 | Bouton Calculer désactivé tant que `isPepDataValid` est faux (pas de support de gauche ou entrée invalide) |
| RG.PEP.CAL-BNT.2 / RES-CAD.1 | Les résultats ne s'affichent que si le formulaire est valide et `outputs.pep` renseigné ; `updateField` remet `outputs.pep` à `null` à chaque modification |
| RG.PEP.CRI-RES | Critère 0,5 % affiché oui/non d'après `checkValidity` |
| RG.PEP.ENR-BTN.1 | Toute modification d'une entrée PEP réactive Enregistrer ; `toUnsavedChangesComparable` applique `applyPepDefaults` pour que les valeurs par défaut d'une mesure ancienne ne soient pas vues comme des modifications |
| RG.PEP.RAP-BTN / EXP-BTN | Même règle que PAPOTO et les visées tangentes (RG.MES.RAP-BTN.1, EXP-BTN.1) : `isParameterCalculationValid` utilise `isPepDataValid`, aucun résultat calculé exigé |

Quand PEP est inactive, `CALCULUS_MODE_RESETTERS.pep` restaure `PEP_INPUT_DEFAULTS` (`pepLeftSupport: null`, entrées numériques à 0) et efface `outputs.pep`. `getActiveParameterOutput` renvoie `outputs.pep` pour la méthode PEP, ce qui alimente l'onglet 15 °C en mode « auto ».

Le rapport PDF (`buildPepRows`) et l'export JSON (`buildPepMethodExport`) lisent `outputs.pep` et, via `getPepCalculatedDistances`, les distances du moteur pour la portée du support gauche (rapport : distances calculées à côté des mesurées, critère libellé « Critère 0,5% »). Leurs boutons suivent la règle commune à PAPOTO et aux visées tangentes (RG.MES.EXP-BTN.1, RG.MES.RAP-BTN.1) : `canReportOrExport` est vrai quand le formulaire global et l'onglet affiché (`isParameterCalculationValid`, qui utilise `isPepDataValid` pour PEP) sont valides et que la mesure est enregistrée. Un résultat calculé n'est pas exigé : sans lui, l'export omet `calculatedParameter` et le rapport affiche `-`.

## Import des données de la station

Le bouton **Importer les données de la station** (`StationImportButtonComponent`, `presentation/components/station-import-button/`) est partagé par les formulaires PAPOTO et PEP. Il est toujours actif : un clic ouvre seulement le sélecteur de fichier natif (pas de filtre `accept`, seul le contenu décide de la conformité du fichier) et ne modifie jamais la mesure. Le fichier choisi alimente **à la fois** les champs PAPOTO et PEP, quel que soit le bouton utilisé ; `calculationMethod` n'est pas modifié.

L'import est découpé en helpers purs (`presentation/station-import.helpers.ts`, liste blanche `STATION_FIELD_SPECS` dans `station-import.constantes.ts`) :

1. `parseStationFile(text)` valide le fichier et retourne un payload plat aux noms des champs de `FieldMeasure`, ou une raison de rejet (`invalid-json`, `invalid-root`, `invalid-structure`, `invalid-value`).
2. `applyStationImport(measure, payload, supports)` retourne la mesure mise à jour.

Mappage (fichier de la station → formulaire) :

| Champ du fichier de la station | Champ du formulaire |
|---|---|
| `site_and_orientation.latitude_deg`, `longitude_deg`, `azimuth_deg` | Latitude, Longitude, Azimut (en-tête). L'azimut est normalisé dans ]-180, 180]. |
| `climate_data.measurement_date` | Date et Heure (date-heure RFC 9557, le même instant alimente les deux champs) |
| `climate_data.ambient_temperature_degC`, `wind_speed_m_per_s`, `wind_angle_deg` | Température ambiante, Vitesse du vent (stockée en m/s), Direction du vent (le plus proche des 16 points cardinaux) |
| `climate_data.mean_solar_flux_W_per_m2` | Flux solaire diffus + direct mesuré (onglet Température) |
| `calibration.reference_side` (`Gauche` / `Droite` ou `Left` / `Right`, sans tenir compte de la casse) | Support de gauche PAPOTO : premier (`Gauche`) ou second (`Droite`) support de la portée de la mesure. Support de gauche PEP : toujours le premier support de la portée de la mesure, car il définit la portée PEP, qui doit rester la portée mesurée. Ignoré sans portée sélectionnée. |
| `calibration.span_between_attachment_points_m`, `elevation_difference_between_attachment_points_m` | Longueur de portée et dénivelé PAPOTO |
| `papoto.{horizontal,vertical}_angle_{left,right,point1,point2,point3}_deg` | HG, VG, HD, VD, H1, V1, H2, V2, H3, V3, convertis de degrés en grades |
| `pep.horizontal_length_left_to_right_m`, `measured_height_difference_m`, `sight_{1,2,3}_{x,y}_m` | Longueur et dénivelé G–D PEP, X/Y des visées 1 à 3 |

Règles :

- Tout autre champ du fichier est n/a et ignoré (flux min/max, autres `calibration.*`, résultats, `equipment.*`, `verifications.*`, `papoto.horizontal_length_left_to_right_m`, `pep.results_attachment_points_*`).
- Le fichier doit suivre la structure du contrat d'interface : les sections `site_and_orientation`, `climate_data`, `calibration`, `pep` et `papoto` sont des objets contenant chacune toutes leurs clés mappées (valeur `null` acceptée). Sinon, le fichier est rejeté (`invalid-structure`).
- Un champ mappé `null` laisse le champ du formulaire inchangé. Un champ de mauvais type ou hors de la plage du champ du formulaire qu'il alimente (latitude hors ±90, longitude hors ±180, température ambiante hors [-50, 99], vitesse du vent hors [0, 50], angle du vent hors [0, 360], flux solaire hors [0, 2000], longueur de portée PAPOTO négative, champs PEP hors des bornes de `PEP_FIELD_RULES`, date illisible, `reference_side` inconnu), un JSON illisible ou une racine non objet rejette le fichier **entier** : rien n'est injecté. Les décimales ne sont pas limitées, sauf pour les champs PEP, arrondis aux décimales de leur champ de formulaire (`PEP_FIELD_RULES`, 2 décimales) pour que le formulaire importé reste valide ; les bornes sont vérifiées sur la valeur du fichier, avant arrondi.
- Les champs mappés écrasent les valeurs déjà saisies. Les `outputs.papoto`, `outputs.pep` et `outputs.cableTemperature` devenus périmés et le résultat 15°C automatique sont effacés. Si rien n'est injecté (toutes les valeurs à `null`), la mesure reste inchangée.
- En cas de rejet, le composant envoie le détail technique à `LoggerService` et affiche `field-measuring.notifications.station-import-error` via `NotificationService` ; la mesure reste intacte.
- L'en-tête conserve la longitude / latitude / azimut importés, même égaux aux valeurs actuelles, quand le support de gauche change dans la même mise à jour (`StationImportService`, voir *Onglet Données terrain*).
- Quand plusieurs fichiers sont choisis successivement, seule la dernière sélection compte : le résultat d'un fichier antérieur encore en lecture est ignoré. De même, `PapotoComponent.calculatePapoto()` abandonne son résultat si la mesure, le support de gauche ou une entrée a changé pendant le calcul (comme `PepComponent.calculate()`).

## Tests

**Tests du composant Angular :**
- `src/app/features/studio/field-measuring/presentation/components/calculus-setting/papoto/papoto.component.spec.ts`
- `src/app/features/studio/field-measuring/presentation/components/calculus-setting/pep/pep.component.spec.ts` et `pep.helpers.spec.ts` (règles PEP ci-dessus)
- `src/app/features/studio/field-measuring/presentation/station-import.helpers.spec.ts` et `components/station-import-button/station-import-button.component.spec.ts` (lecture du fichier de la station, mappage et bouton d'import)
- Specs de `src/app/features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/` (diagramme par méthode et par langue, option draggable)
- `src/app/features/studio/field-measuring/presentation/calculus-mode-reset.helpers.spec.ts`, `helpers.spec.ts`, `field-measure-export.helpers.spec.ts` et `services/field-measure-report/field-measure-report.helpers.spec.ts` (réinitialisation PEP, sortie active, export et rapport)

**Tests Python backend :**
- `stellar-engine/test/tools/test_papoto.py` (teste la fonction `papoto.calculate_papoto()` et la classe `PapotoParameterMeasure` de mechaphlowers)

## Notes de conception

- Le **bouton d'aide** ouvre `ParameterHelpDialogComponent` (`presentation/components/calculus-setting/parameter-help/`), partagé par les cinq méthodes : PAPOTO, les trois variantes de visées tangentes (via `TangentAimingHeaderComponent`, qui reçoit la variante en `calculationMethod`) et PEP. La boîte de dialogue affiche l'unique diagramme correspondant à la méthode (`PARAMETER_HELP_KEY_BY_METHOD`) et à la langue Transloco active (`getParameterHelpImage` : `public/img/parameter-help-<clé>-<fr|en>.svg`, français pour `fr`, anglais pour toute autre langue). Le diagramme occupe toute la boîte, qui n'est déplaçable que si son entrée `draggable` est renseignée (PAPOTO). L'entête affiche le titre du diagramme (`getParameterHelpTitleKey` : `field-measuring.parameter-help.titles.<clé>`) ; ce même titre est le `pTooltip` de chaque bouton d'aide (PAPOTO, PEP, `TangentAimingHeaderComponent`). Les textes et libellés aria sont sous `field-measuring.parameter-help.*`.
- Un message d'information secondaire (« Tous les champs sont obligatoires pour le réglage du calcul ») est affiché pour guider les utilisateurs.
- Deux champs supplémentaires en lecture seule affichent **des valeurs calculées** (à partir de l'analyse du terrain) :
  - Longueur calculée de la portée (depuis le service de traçage)
  - Différence calculée d'altitude (depuis le service de traçage)
  Ces champs aident les utilisateurs à valider leurs mesures manuelles.
- Les angles sont affichés et saisis en **grads (Gr)** dans l'interface ; le backend Python attend la même unité.
- Les valeurs de paramètre sont **arrondies à une décimale au niveau du calcul Python**.
- Les résultats de PAPOTO, des visées tangentes et de PEP affichent paramètres et incertitude en mètres entiers via le pipe partagé `localizedNumber` (`@shared/pipes/localized-number.pipe`), qui formate avec les séparateurs de la langue Transloco active (le pipe `number` suit `LOCALE_ID`, toujours `en-US`).
