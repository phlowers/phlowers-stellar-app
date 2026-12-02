# Worker du moteur

L'application utilise un worker pour exécuter [mechaphlowers](https://github.com/phlowers/mechaphlowers), qui est le moteur de calcul de l'application. Le worker est situé à "src/app/core/engine/worker/worker.ts" et est responsable de :

- l'installation de mechaphlowers
- l'exécution du moteur
- le retour du résultat

## Installation de Mechaphlowers

L'installation de mechaphlowers se fait grâce à pyodide à l'aide de la fonction `loadPyodide`. Elle charge partiellement les wheels des paquets python nécessaires via un CDN pour les paquets les plus lourds (numpy, pandas, etc.) et charge le reste des paquets depuis les assets locaux.

Juste après l'installation, la fonction `pyodide.runPython` est utilisée pour exécuter un import initial de tous les paquets afin de les charger en mémoire.

## Exécution du moteur

Le moteur est exécuté avec la fonction `runTask`. Elle prend une tâche et un objet de données en arguments.

La tâche est une chaîne de caractères correspondant à la fonction à appeler dans le fichier `worker.ts`. Les fonctions sont des fichiers python situés dans le répertoire `src/app/core/engine/python-functions`.

Les données sont un objet contenant les données à transmettre à la fonction. Les données sont transmises à la fonction python grâce à la fonction `pyodide.globals.set`.

## Données retournées

Une fois la fonction python exécutée, le résultat du calcul est lu par le code javascript grâce à la fonction `pyodide.globals.get`, puis renvoyé à l'appelant de la fonction `runTask` via la fonction `postMessage`. Le résultat peut être utilisé pour mettre à jour l'interface utilisateur ou pour mettre à jour la base de données.

## Configuration cachée du moteur

### Constantes figées

Chaque option de mechaphlowers (chemin pointé dans l'objet `options` de mechaphlowers, entrées de dictionnaire comprises) est figée à la valeur utilisée par Stellar dans `ENGINE_CONFIG_CONSTANTS` (`stellar_engine/core/config/constants.py`). Elles sont appliquées une fois au démarrage du worker (`init_config()` dans `functions.py` appelle `init_engine_config()`), ainsi un changement silencieux de valeur par défaut dans mechaphlowers ne modifie pas les résultats de Stellar.

Lorsque mechaphlowers définit une option absente de `ENGINE_CONFIG_CONSTANTS`, elle garde sa valeur par défaut de mechaphlowers ; lorsqu'une constante n'existe plus dans mechaphlowers, elle est ignorée. Dans les deux cas, seul un log d'avertissement est émis dans la console du navigateur (aucun message à l'utilisateur), et le test `test_constants_match_mechaphlowers_options` échoue tant que `ENGINE_CONFIG_CONSTANTS` n'est pas mis à jour.

Pour ajouter ou modifier une constante, modifiez `ENGINE_CONFIG_CONSTANTS`, puis reconstruisez le wheel du moteur avec `npm run set-up-mechaphlowers:engine-only`.

### Surcharge à chaud

Certaines options de mechaphlowers restent modifiables mais ne sont pas exposées dans l'interface. Elles sont surchargées depuis la console du navigateur, appliquées immédiatement sur les `options` de mechaphlowers puis de nouveau à chaque démarrage du worker.

Il s'agit d'une fonctionnalité d'expert / de débogage : modifier ou réinitialiser une option ne met pas à jour les solveurs déjà conservés par une section ouverte. Les valeurs `solver.<params>.*` sont copiées dans les instances de solveur lors de leur construction ; après les avoir modifiées ou réinitialisées, rechargez Stellar (puis rouvrez la section) avant de vous fier aux nouvelles valeurs.

### Commandes de la console

La console expose deux commandes sur l'objet global `stellarConfig`.

```js
stellarConfig.setEngineConfig({ 'solver.acceleration.banded_jacobian.active': false })
```

`setEngineConfig(config)` stocke l'objet `config` au format JSON dans la clé `engineConfig` du `localStorage` du navigateur et l'applique immédiatement. Chaque option surchargeable est d'abord restaurée à sa constante Stellar, le résultat ne dépend donc que de `config`. Pour réinitialiser, appliquez un objet vide :

```js
stellarConfig.setEngineConfig({})
```

La configuration stockée est appliquée de nouveau à chaque démarrage du worker. Supprimer la clé avec `localStorage.removeItem('engineConfig')` ne modifie pas le worker en cours : rechargez l'application pour que cela prenne effet.

`stellarConfig.getEngineConfig()` retourne une promesse résolue avec la valeur courante, dans l'environnement Python, de chaque option surchargeable (ce qui est réellement appliqué, et non ce qui est stocké) :

```js
await stellarConfig.getEngineConfig()
// { 'solver.acceleration.banded_jacobian.active': true }
```

### Options disponibles

Les clés correspondent au chemin pointé de l'option dans l'objet `options` de mechaphlowers. Seules les clés listées ci-dessous sont acceptées.

| Clé | Type | Option mechaphlowers |
|---|---|---|
| `solver.acceleration.banded_jacobian.active` | booléen | `BandedJacobianConfig.active` |
| `log.perfs` | booléen | `LogConfig.perfs` |
| `solver.<params>.perturb` | nombre dans ]0, inf[ | `SolverConfig.<params>["perturb"]` |
| `solver.<params>.stop_condition` | nombre dans ]0, inf[ | `SolverConfig.<params>["stop_condition"]` |
| `solver.<params>.relax_ratio` | nombre dans [0, 1[ | `SolverConfig.<params>["relax_ratio"]` |
| `solver.<params>.relax_power` | entier dans [0, inf[ | `SolverConfig.<params>["relax_power"]` |
| `measure_uncertainty.papoto.threshold_value` | nombre dans [0, 1] | `PapotoMeasureConfig.threshold_value` |
| `measure_uncertainty.papoto.threshold_active` | booléen | `PapotoMeasureConfig.threshold_active` |
| `measure_uncertainty.tangential_sighting.threshold_value` | nombre dans [0, 1] | `TangentialSightingMeasureConfig.threshold_value` |
| `measure_uncertainty.tangential_sighting.threshold_active` | booléen | `TangentialSightingMeasureConfig.threshold_active` |

`<params>` vaut `balance_solver_change_state_params`, `balance_solver_adjustment_params` ou `balance_solver_load_params`. Après avoir modifié ou réinitialisé une clé `solver.<params>.*`, rechargez Stellar (voir « Surcharge à chaud »). Booléens et nombres ne sont jamais confondus (`1` n'est pas un booléen, `true` n'est pas un nombre) et les nombres doivent être finis.

### Fonctionnement de l'application

1. Le worker charge Pyodide, puis `functions.py` exécute `init_config()` et `api.py` est chargé.
2. Une fois le worker prêt (et à chaque appel de `setEngineConfig` depuis la console), `WorkerPythonService` lit la clé `engineConfig` du localStorage et exécute la tâche `setEngineConfig`, qui appelle la fonction python `set_engine_config` (`stellar_engine/core/config/engine.py`).
3. Toutes les options surchargeables sont d'abord restaurées à leur constante Stellar. Si la configuration stockée est vide, rien d'autre n'est modifié et un log d'information « No engine configuration overload » est émis. Si le contenu stocké n'est pas un objet JSON, un log d'avertissement est émis dans la console et une configuration vide est envoyée.
4. Sinon, chaque clé/valeur est validée : clé exacte, type et contenu de la valeur, et l'option doit toujours exister dans mechaphlowers. Les entrées invalides, ainsi que les valeurs refusées par mechaphlowers, sont ignorées et un log d'avertissement « Wrong engine configuration loaded: clé=valeur (raison), check or reset it » est émis.
5. Les entrées validées sont appliquées sur les `options` de mechaphlowers. Un log d'avertissement liste chaque option surchargée avec sa valeur, et un avertissement python `EngineConfigWarning` est levé. Il est affiché une fois à l'utilisateur sous forme de toast (voir [ajouter des codes d'erreur](how_to_add_error_codes.md)).

### Ajouter un paramètre à la surcharge à chaud

Pour rendre une option de mechaphlowers surchargeable à chaud :

1. Vérifiez que le chemin pointé existe dans l'objet `options` de mechaphlowers. Sinon, la clé est refusée à l'étape 4 de l'application.
2. Ajoutez le chemin pointé à `ENGINE_CONFIG_VALIDATORS` dans `stellar_engine/core/config/validators.py`, avec la vérification adaptée : `_boolean` pour un booléen, `_number(low, high, integer=..., open_low=..., open_high=...)` pour un nombre. Une vérification retourne un message d'erreur ou `None`.
3. Ajoutez la même clé à `ENGINE_CONFIG_CONSTANTS`, avec une valeur qui passe la vérification. Les tests échouent sinon.
4. Ajoutez une ligne au tableau « Options disponibles » de cette page (versions française et anglaise).
5. Reconstruisez le wheel du moteur avec `npm run set-up-mechaphlowers:engine-only`.

Aucune modification côté TypeScript n'est nécessaire : les clés acceptées proviennent uniquement de `ENGINE_CONFIG_VALIDATORS`.
