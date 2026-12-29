# Visées tangentes

## Objectif

Les visées tangentes calculent le paramètre de fléchage d'une portée à partir de l'angle de la tangente au câble vue depuis un appareil de visée. Trois variantes existent, sélectionnées par `FieldMeasure.calculationMethod` ; elles ne diffèrent que par la **position de l'appareil** par rapport au support de gauche et par la manière dont leurs entrées sont converties pour le moteur.

| Variante | `calculationMethod` | Position de l'appareil | Composant de formulaire |
|---|---|---|---|
| Support | `tangente-aiming` | À la verticale de l'accrochage du câble du support de gauche | `TangentAimingSupportComponent` |
| Intérieur | `tangente-aiming-interior` | Dans la portée, à droite du support de gauche | `TangentAimingInteriorComponent` |
| Extérieur | `tangente-aiming-exterior` | Hors de la portée, à gauche du support de gauche | `TangentAimingExteriorComponent` |

Les méthodes PAPOTO et PEP ne sont pas des visées tangentes et sont absentes de `TANGENT_AIMING_MODES`.

## Fichiers

Chemins relatifs à `src/app/features/studio/field-measuring/presentation/` :

- `components/calculus-setting/calculus-setting.component.*` : sélecteur radio et conteneur affichant le formulaire de la méthode sélectionnée.
- `components/calculus-setting/tangent-aiming-support/`, `tangent-aiming-interior/`, `tangent-aiming-exterior/` : un composant par variante, chacun avec son `.constantes.ts` (description des champs et règles), son `.helpers.ts` (fabrique de formulaire, valeurs par défaut, validité, entrées de la tâche) et son `.interfaces.ts`.
- `components/calculus-setting/tangent-aiming-common/` : logique partagée par les trois variantes.
  - `tangent-aiming-form.base.ts` : `TangentAimingFormBase`, directive abstraite portant l'état du formulaire, le suivi du support de gauche et le déroulement de `calculate()`. Chaque composant fournit uniquement un `TangentAimingFormConfig`.
  - `tangent-aiming-common.constantes.ts` : `TANGENT_AIMING_FIELD_RULES` (bornes / décimales / défaut de chaque type de saisie) ; `TANGENT_AIMING_CALCULATION_TYPE` se trouve dans `src/app/shared/domain/helpers/field-measure.constantes.ts`.
  - `tangent-aiming-header/`, `tangent-aiming-number-field/`, `tangent-aiming-results/` : composants de présentation partagés (l'en-tête porte le bouton d'aide, dont l'info-bulle affiche le titre du diagramme, qui ouvre le diagramme de la variante reçue en `calculationMethod` via `ParameterHelpDialogComponent` ; le composant de résultats affiche paramètre, incertitude et critère 1 %).
- `tangent-aiming-modes.constantes.ts` : `TANGENT_AIMING_MODES`, comportement de chaque variante (clé de sortie, validité, valeurs par défaut, invalidation du résultat, réinitialisation des champs masqués) retrouvé via `calculationMethod`.

## Modèle persisté

Chaque variante a ses propres champs dans `FieldMeasure` (`@shared/domain/models/field-measure.model`) et son propre résultat dans `outputs` :

| Variante | Support de gauche | Type de calcul | Résultat |
|---|---|---|---|
| Support | `tangentLeftSupport` | `calculationType` | `outputs.tangentAimingSupport` |
| Intérieur | `interiorLeftSupport` | `interiorCalculationType` | `outputs.tangentAimingInterior` |
| Extérieur | `exteriorLeftSupport` | `exteriorCalculationType` | `outputs.tangentAimingExterior` |

Seule la méthode de calcul active est persistée à l'enregistrement d'une mesure ; les saisies des autres méthodes sont effacées.

## Calcul

`TangentAimingFormBase.calculate()` exécute toujours `Task.calculateTangentAiming` avec les entrées renvoyées par `config.toTaskInputs` de la variante. Le worker la route vers `calculate_tangent_aiming` (`stellar-engine/src/stellar_engine/tools/tangent_aiming.py`), qui s'appuie sur `mechaphlowers.TangentialSightingParameterMeasure` (type de calcul `parametre` : angle tangent saisi → paramètre) ou sur `mechaphlowers.compute_tangent_angle__scalar` (type de calcul `tangente` : paramètre saisi → angle tangent attendu). Il renvoie `parameter`, `uncertainty`, `criterion` (en pourcentage) et `checkValidity`, plus `tangentAngle` (en grades) pour le type `tangente`, où `parameter` est la valeur saisie et `uncertainty` / `checkValidity` sont ceux de la mesure que donnerait l'angle tangent calculé. `TangentAimingResultsComponent` affiche `tangentAngle` lorsqu'il est présent.

Les trois variantes partagent le même appel au moteur (angles en grades, longueurs en mètres). La position de l'appareil est encodée dans la correspondance entre champs du formulaire et entrées de la tâche :

| Entrée de la tâche | Support | Intérieur | Extérieur |
|---|---|---|---|
| `angleToCableTangent` | `tangentAngle` | `tangentAngle` | `tangentAngle` |
| `angleToLeftSupport` | `0` | `verticalAccAngleLeft` | `verticalAccAngleLeft` |
| `angleToRightSupport` | `verticalAccAngle` | `verticalAccAngleRight` | `verticalAccAngleRight` |
| `spanLength` | `spanLength` | `spanLength` | `spanLength` |
| `inputHeight` | `hAccDistance` (distance verticale) | `0` | `0` |
| `distance` | `0` | `hAccDistance` | `-hAccDistance` |

Une `distance` négative place l'appareil du côté extérieur du support de gauche (Extérieur).

```{note}
Les deux types de calcul lancent `Task.calculateTangentAiming`. Le type de calcul désigne le **résultat** : avec `parametre` (par défaut, `TANGENT_AIMING_CALCULATION_TYPE`) l'angle tangent est saisi et le paramètre est calculé ; avec `tangente` le paramètre est saisi, remplace `angleToCableTangent`, et l'angle tangent est calculé. Les entrées de la task portent le `calculationType` sélectionné et la seule valeur saisie de ce type (`toCalculationTypeTaskInputs`). Les valeurs persistées de `calculationType` gardent leur nom : les mesures enregistrées avant que le type ne désigne le résultat ne sont pas migrées et sont lues avec le nouveau sens.
```

Le bouton **Calculer** (`canCalculate()`) est actif lorsque le formulaire est valide (`isFormValid`), et qu'aucun calcul n'est en cours, quel que soit le type de calcul (`parametre` par défaut, `TANGENT_AIMING_CALCULATION_TYPE`). Un échec positionne `hasError()` et affiche le message `calculationFailedKey` de la variante.

## Rapport et export

Les trois variantes sont reportées via `TANGENT_AIMING_REPORT_CONFIGS` (`services/field-measure-report/field-measure-report.constantes.ts`), partagé : il associe chaque `calculationMethod` aux champs de `FieldMeasure` qu'elle lit (support de gauche, longueur de portée, distance, angles verticaux gauche et droit, type de calcul, paramètre, angle tangent) et à sa clé dans `outputs`. Le rapport PDF (`buildTangentAimingRows`) et l'export JSON (`buildTangentialSightsMethodExport`) lisent ces champs via cette configuration, de sorte que les saisies d'une variante sont déclarées une seule fois.

Export JSON (`presentation/field-measure-export.helpers.ts`) :

| Champ exporté | Support | Intérieur / Extérieur |
|---|---|---|
| `subMethodName` | `SUPPORT` | `INTERIEUR` / `EXTERIEUR` (`TANGENTIAL_SIGHTS_SUB_METHOD_NAME_EXPORT_VALUES`) |
| `measuredHorizontalDistance` | `tangentSpanLength` | `interiorSpanLength` / `exteriorSpanLength` |
| `calculatedHorizontalDistance` | distance horizontale entre accrochages du moteur (`output_parameters.horizontal_distance`) pour la portée sélectionnée (`getCalculatedSpanLength`) | idem |
| `leftSupportMeasures.verticalDistance` | `cableHAccDistance` (distance verticale) | `null` |
| `leftSupportMeasures.horizontalDistance` | `null` | `…HAccDistance` |
| `leftSupportMeasures.verticalAngle` | `null` (pas d'angle gauche dans le formulaire) | `…VerticalAccAngleLeft` |
| `rightSupportMeasures.verticalAngle` | `cableVerticalAccAngle` | `…VerticalAccAngleRight` |
| `calculationType` | `code` (`parameterResult` / `tangentResult`, le type stable, issu de `TANGENT_AIMING_CALCULATION_TYPE_EXPORT_CODES`), `type` (le libellé traduit de l'option du sélecteur du formulaire, « Paramètre » / « Tangente »), `value` (l'angle tangent ou le paramètre saisi) et `unit` (`gr` pour `parametre`, `m` pour `tangente`) | idem |
| `calculatedParameter` | depuis `outputs.tangentAimingSupport` | depuis `outputs.tangentAimingInterior` / `…Exterior` |

`calculatedParameter` vaut `{ parameter: { value, unit: "m", uncertainty }, criterion: { threshold: 1, unit: "%", status } }` (`TANGENT_AIMING_VALIDITY_CRITERION_PERCENT`, `status` = `checkValidity`), et `undefined` tant que la variante n'est pas calculée. Avec le type de calcul `tangente`, `calculatedParameter.parameter` est le paramètre saisi (son incertitude et son critère sont ceux de la visée induite) et l'angle calculé est exporté dans `calculatedTangentAngle: { value, unit: "gr" }`, absent pour `parametre`. `parameterCalculation.leftSupport` est le numéro de support affiché par le sélecteur de support de gauche de la variante.

## Validation et invalidation

- Les saisies numériques sont validées par des validateurs de formulaire Angular construits à partir de `TANGENT_AIMING_FIELD_RULES` (p. ex. longueur de portée 0–5000 m, angles −200–200 gr) ; `is…DataValid` reconstruit le formulaire pour réutiliser ces validateurs sur une mesure persistée.
- Modifier une saisie affichée efface le résultat de la variante et le paramètre à 15 °C automatique qui en découle (`clearAutoParameter15C`).
- Le support de gauche vaut par défaut celui de la portée sélectionnée et est mémorisé par portée (`LeftSupportState`).
