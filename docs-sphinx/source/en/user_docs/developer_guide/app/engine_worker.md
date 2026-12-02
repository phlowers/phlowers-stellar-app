# Engine Worker

The application uses a worker to run [mechaphlowers](https://github.com/phlowers/mechaphlowers) that is the calculation engine of the application. The worker is located at "src/app/core/engine/worker/worker.ts" and is responsible for:

- installing mechaphlowers
- running the engine
- returning the result

## Mechaphlowers Installation

The mechaphlowers installation is done thanks to pyodide with the help of the `loadPyodide` function. It partially loads the needed python packages wheels through a CDN for the heaviest packages (numpy, pandas, etc.) and loads the rest of the packages from the local assets.

Just after installation, the `pyodide.runPython` function is used to run an initial import of all the packages in order to load them into memory.

## Running the engine

The engine is ran with the `runTask` function. It takes a task and a data object as arguments.

The task is a string that corresponds to the function to call in the `worker.ts` file. The functions are python files located in the `src/app/core/engine/python-functions` directory.

The data is an object that contains the data to pass to the function. The data is passed to the python function thanks to the `pyodide.globals.set` function.

## Returned data

After the python function is ran, the result of the computation is read by the javascript code thanks to the `pyodide.globals.get` function and then returned to the caller of the `runTask` function via the `postMessage` function. The result can be used to update the UI or to update the database.

## Hidden engine configuration

### Pinned constants

Every mechaphlowers option (dotted path in the mechaphlowers `options` object, dict entries included) is pinned to the value used by Stellar in `ENGINE_CONFIG_CONSTANTS` (`stellar_engine/core/config/constants.py`). They are applied once when the worker starts (`init_config()` in `functions.py` calls `init_engine_config()`), so a silent default change in mechaphlowers does not change Stellar results.

When mechaphlowers defines an option missing from `ENGINE_CONFIG_CONSTANTS`, it keeps its mechaphlowers default; when a constant no longer exists in mechaphlowers, it is ignored. Both cases only emit a warning log in the browser console (no message to the user), and the test `test_constants_match_mechaphlowers_options` fails until `ENGINE_CONFIG_CONSTANTS` is updated.

To add or change a constant, edit `ENGINE_CONFIG_CONSTANTS`, then rebuild the engine wheel with `npm run set-up-mechaphlowers:engine-only`.

### Live overload

Some mechaphlowers options are left open for modification but are not exposed in the interface. They are overloaded from the browser console, applied on the mechaphlowers `options` immediately and again each time the worker starts.

This is an expert / debugging feature: changing or resetting an option does not update the solvers already retained by an open section. The `solver.<params>.*` values are copied into the solver instances when they are built, so after changing or resetting them, reload Stellar (then reopen the section) before relying on the new values.

### Console commands

The console exposes two commands on the global `stellarConfig` object.

```js
stellarConfig.setEngineConfig({ 'solver.acceleration.banded_jacobian.active': false })
```

`setEngineConfig(config)` stores the `config` object as JSON in the `engineConfig` key of the browser `localStorage` and applies it immediately. Every overloadable option is first restored to its Stellar constant, so the result only depends on `config`. To reset, apply an empty object:

```js
stellarConfig.setEngineConfig({})
```

The stored config is applied again each time the worker starts. Removing the key with `localStorage.removeItem('engineConfig')` does not change the running worker: reload the application for it to take effect.

`stellarConfig.getEngineConfig()` returns a promise resolving to the live value, in the Python runtime, of every overloadable option (what is actually applied, not what is stored):

```js
await stellarConfig.getEngineConfig()
// { 'solver.acceleration.banded_jacobian.active': true }
```

### Available options

The keys are the dotted path of the option in the mechaphlowers `options` object. Only the keys listed below are accepted.

| Key | Type | mechaphlowers option |
|---|---|---|
| `solver.acceleration.banded_jacobian.active` | boolean | `BandedJacobianConfig.active` |
| `log.perfs` | boolean | `LogConfig.perfs` |
| `solver.<params>.perturb` | number in ]0, inf[ | `SolverConfig.<params>["perturb"]` |
| `solver.<params>.stop_condition` | number in ]0, inf[ | `SolverConfig.<params>["stop_condition"]` |
| `solver.<params>.relax_ratio` | number in [0, 1[ | `SolverConfig.<params>["relax_ratio"]` |
| `solver.<params>.relax_power` | integer in [0, inf[ | `SolverConfig.<params>["relax_power"]` |
| `measure_uncertainty.papoto.threshold_value` | number in [0, 1] | `PapotoMeasureConfig.threshold_value` |
| `measure_uncertainty.papoto.threshold_active` | boolean | `PapotoMeasureConfig.threshold_active` |
| `measure_uncertainty.tangential_sighting.threshold_value` | number in [0, 1] | `TangentialSightingMeasureConfig.threshold_value` |
| `measure_uncertainty.tangential_sighting.threshold_active` | boolean | `TangentialSightingMeasureConfig.threshold_active` |

`<params>` is one of `balance_solver_change_state_params`, `balance_solver_adjustment_params` or `balance_solver_load_params`. After changing or resetting a `solver.<params>.*` key, reload Stellar (see "Live overload"). Booleans and numbers are never mixed (`1` is not a boolean, `true` is not a number) and numbers must be finite.

### How it is applied

1. The worker loads Pyodide, then `functions.py` runs `init_config()` and `api.py` is loaded.
2. Once the worker is ready (and on each `setEngineConfig` console call), `WorkerPythonService` reads the `engineConfig` localStorage key and runs the `setEngineConfig` task, which calls the python function `set_engine_config` (`stellar_engine/core/config/engine.py`).
3. All overloadable options are restored to their Stellar constant. If the stored config is empty, nothing else is changed and an info log "No engine configuration overload" is emitted. If the stored content is not a JSON object, a warning log is emitted in the console and an empty config is sent.
4. Otherwise each key/value is validated against the exact key, the value type and content, and the option must still exist in mechaphlowers. Invalid entries, and values refused by mechaphlowers, are ignored and a warning log "Wrong engine configuration loaded: key=value (reason), check or reset it" is emitted.
5. The validated entries are applied on the mechaphlowers `options`. A warning log lists each overloaded option with its value, and an `EngineConfigWarning` python warning is raised. It is shown once to the user as a toast (see [how to add error codes](how_to_add_error_codes.md)).

### Adding a parameter to live overload

To make a mechaphlowers option overloadable from the console:

1. Check that the dotted path exists in the mechaphlowers `options` object. Otherwise the key is rejected at step 4 of the application.
2. Add the dotted path to `ENGINE_CONFIG_VALIDATORS` in `stellar_engine/core/config/validators.py`, with the matching check: `_boolean` for a boolean, `_number(low, high, integer=..., open_low=..., open_high=...)` for a number. A check returns an error message or `None`.
3. Add the same key to `ENGINE_CONFIG_CONSTANTS`, with a value that passes the check. The tests fail otherwise.
4. Add a row to the "Available options" table of this page (French and English versions).
5. Rebuild the engine wheel with `npm run set-up-mechaphlowers:engine-only`.

No TypeScript change is needed: the accepted keys come only from `ENGINE_CONFIG_VALIDATORS`.
