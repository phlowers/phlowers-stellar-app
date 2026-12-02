# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

"""mechaphlowers options pinned by Stellar, a few of them overloadable at runtime."""

import dataclasses
import inspect
import logging
import math
import warnings

import numpy as np
from mechaphlowers import config
from mechaphlowers.config import options

logger = logging.getLogger("stellar_engine")

# Every mechaphlowers option (dotted path in `options`, dict entries included)
# pinned to the value used by Stellar, so that a silent default change in
# mechaphlowers does not change Stellar results. Applied once at worker start.
ENGINE_CONFIG_CONSTANTS = {
    "ground.default_support_length": 30.0,
    "ground.foot_to_ground_clearance": 0.2,
    "ground.spacer_height": 0.4,
    "output_units.force": "daN",
    "output_units.length": "m",
    "output_units.mass": "kg",
    "output_units.time": "s",
    "output_units.temperature": "degC",
    "input_units.cable_array.section": "mm^2",
    "input_units.cable_array.diameter": "mm",
    "input_units.cable_array.young_modulus": "MPa",
    "input_units.cable_array.linear_mass": "kg/m",
    "input_units.cable_array.dilatation_coefficient": "1/K",
    "input_units.cable_array.temperature_reference": "°C",
    "input_units.cable_array.a0": "MPa",
    "input_units.cable_array.a1": "MPa",
    "input_units.cable_array.a2": "MPa",
    "input_units.cable_array.a3": "MPa",
    "input_units.cable_array.a4": "MPa",
    "input_units.cable_array.b0": "MPa",
    "input_units.cable_array.b1": "MPa",
    "input_units.cable_array.b2": "MPa",
    "input_units.cable_array.b3": "MPa",
    "input_units.cable_array.b4": "MPa",
    "input_units.cable_array.diameter_heart": "mm",
    "input_units.cable_array.section_conductor": "mm^2",
    "input_units.cable_array.section_heart": "mm^2",
    "input_units.cable_array.electric_resistance_20": "ohm/km",
    "input_units.cable_array.linear_resistance_temperature_coef": "1/K",
    "input_units.cable_array.radial_thermal_conductivity": "W/m/K",
    "input_units.cable_array.rts_cable": "N",
    "input_units.cable_array.rts_layer_1": "N",
    "input_units.cable_array.rts_layer_2": "N",
    "input_units.cable_array.rts_layer_3": "N",
    "input_units.cable_array.rts_layer_4": "N",
    "input_units.cable_array.rts_layer_5": "N",
    "input_units.cable_array.rts_layer_6": "N",
    "input_units.cable_array.rts_layer_7": "N",
    "input_units.cable_array.rts_layer_8": "N",
    "input_units.section_array.conductor_attachment_altitude": "m",
    "input_units.section_array.crossarm_length": "m",
    "input_units.section_array.line_angle": "grad",
    "input_units.section_array.insulator_length": "m",
    "input_units.section_array.span_length": "m",
    "input_units.section_array.insulator_mass": "kg",
    "input_units.section_array.x_offset": "m",
    "input_units.section_array.support_height": "m",
    "input_units.section_array.sagging_parameter": "m",
    "input_units.section_array.sagging_temperature": "°C",
    "data.sagging_temperature_default": 15.0,
    "data.safety_coefficient_default": 1.0,
    "data.safety_security_factor": 1.5,
    "data.rope_lineic_mass_default": 0.01,
    # Initial value only: the plot resolution is then set by the interface
    "graphics.resolution": 100,
    "graphics.marker_size": 3.0,
    "graphics.width": 8.0,
    "graphics.background_opacity": 0.3,
    "graphics.cable_trace_profile.name": "Cable",
    "graphics.cable_trace_profile.color": "dodgerblue",
    "graphics.support_trace_profile.name": "Support",
    "graphics.support_trace_profile.color": "indigo",
    "graphics.insulator_trace_profile.name": "Insulator",
    "graphics.insulator_trace_profile.color": "red",
    "graphics.insulator_trace_profile.size": 5.0,
    "graphics.aspect_epsilon": 1e-4,
    "solver.acceleration.banded_jacobian.node_band_size": 3,
    "solver.acceleration.banded_jacobian.load_band_size": 1,
    "solver.acceleration.banded_jacobian.active": True,
    "solver.sagtension_zeta": 10.0,
    "solver.param_calibration_zeta": 1.0,
    "solver.papoto_zeta": 1.0,
    "solver.deformation_imag_thresh": 1e-5,
    "solver.cubic_solver": "analytical_real",
    "solver.balance_solver_change_state_params.perturb": 1e-4,
    "solver.balance_solver_change_state_params.stop_condition": 1e-2,
    "solver.balance_solver_change_state_params.relax_ratio": 0.95,
    "solver.balance_solver_change_state_params.relax_power": 3,
    "solver.balance_solver_change_state_params.max_iter": 100,
    "solver.balance_solver_adjustment_params.perturb": 1e-4,
    "solver.balance_solver_adjustment_params.stop_condition": 1e-2,
    "solver.balance_solver_adjustment_params.relax_ratio": 0.9,
    "solver.balance_solver_adjustment_params.relax_power": 1,
    "solver.balance_solver_adjustment_params.max_iter": 100,
    "solver.balance_solver_load_params.perturb": 1e-3,
    "solver.balance_solver_load_params.stop_condition": 1.0,
    "solver.balance_solver_load_params.relax_ratio": 0.5,
    "solver.balance_solver_load_params.relax_power": 3,
    "solver.balance_solver_load_params.max_iter": 100,
    "compute.span_model": "CatenarySpan",
    "compute.deformation_model": "DeformationRte",
    "precision.dtype_float": np.dtype("float64"),
    "precision.dtype_int": np.dtype("int64"),
    "log.perfs": True,
    "measure_uncertainty.step_for_approx_derivative": 1e-6,
    # 0.01 grad
    "measure_uncertainty.angle_uncertainty": 0.01 * math.pi / 200,
    "measure_uncertainty.span_length_uncertainty": 0.5,
    "measure_uncertainty.input_length_uncertainty": 0.1,
    "measure_uncertainty.distance_uncertainty": 0.5,
    "measure_uncertainty.max_accepted_uncertainty": 0.01,
    "measure_uncertainty.papoto.threshold_value": 0.01,
    "measure_uncertainty.papoto.threshold_active": False,
    "measure_uncertainty.papoto.draw_number": 1000,
    "measure_uncertainty.papoto.angle_error": 0.01,
    "measure_uncertainty.papoto.seed": 42,
    "measure_uncertainty.tangential_sighting.threshold_value": 0.01,
    "measure_uncertainty.tangential_sighting.threshold_active": False,
}


def _boolean(value) -> str | None:
    return None if isinstance(value, bool) else "expected a boolean"


def _number(
    low: float = -math.inf,
    high: float = math.inf,
    *,
    integer: bool = False,
    open_low: bool = False,
    open_high: bool = False,
):
    """Build a check accepting a finite number (bool excluded) in an interval."""
    kind = "an integer" if integer else "a number"
    interval = (
        f"{']' if open_low or low == -math.inf else '['}{low}, "
        f"{high}{'[' if open_high or high == math.inf else ']'}"
    )
    message = f"expected {kind} in {interval}"

    def check(value) -> str | None:
        expected_type = int if integer else (int, float)
        if (
            isinstance(value, bool)
            or not isinstance(value, expected_type)
            or not math.isfinite(value)
        ):
            return message
        too_low = value <= low if open_low else value < low
        too_high = value >= high if open_high else value > high
        return message if too_low or too_high else None

    return check


_BALANCE_SOLVER_PARAMS_CHECKS = {
    "perturb": _number(0, open_low=True),
    "stop_condition": _number(0, open_low=True),
    # At 1 the correction factor (1 - relax_ratio ** ...) is 0: no progress
    "relax_ratio": _number(0, 1, open_high=True),
    "relax_power": _number(0, integer=True),
}

# Options overloadable at runtime from the browser console: dotted path ->
# value check returning an error message, or None when the value is valid.
# Every key must also be in ENGINE_CONFIG_CONSTANTS.
ENGINE_CONFIG_VALIDATORS = {
    "solver.acceleration.banded_jacobian.active": _boolean,
    "log.perfs": _boolean,
    **{
        f"solver.{params}.{name}": check
        for params in (
            "balance_solver_change_state_params",
            "balance_solver_adjustment_params",
            "balance_solver_load_params",
        )
        for name, check in _BALANCE_SOLVER_PARAMS_CHECKS.items()
    },
    "measure_uncertainty.papoto.threshold_value": _number(0, 1),
    "measure_uncertainty.papoto.threshold_active": _boolean,
    "measure_uncertainty.tangential_sighting.threshold_value": _number(0, 1),
    "measure_uncertainty.tangential_sighting.threshold_active": _boolean,
}


class EngineConfigWarning(UserWarning):
    """Hidden engine options were overloaded.

    The class name is matched on the frontend (PythonErrorCode) to surface the
    warning to the user.
    """


_MISSING = object()


def _children(node) -> list[str] | None:
    """Names of the sub-options of a node, None when it is a leaf value."""
    if isinstance(node, dict):
        return list(node)
    cls = type(node)
    if cls.__module__ != config.__name__:
        return None
    names = [n for n, v in vars(cls).items() if isinstance(v, property)]
    if dataclasses.is_dataclass(node):
        return names + [f.name for f in dataclasses.fields(node)]
    return names + list(inspect.get_annotations(cls))


def option_keys(node=options, prefix: str = "") -> list[str]:
    """Dotted path of every leaf option currently defined by mechaphlowers."""
    names = _children(node)
    if names is None:
        return [prefix]
    keys = []
    for name in names:
        child = node[name] if isinstance(node, dict) else getattr(node, name)
        keys += option_keys(child, f"{prefix}.{name}" if prefix else name)
    return keys


def _get(key: str):
    node = options
    for part in key.split("."):
        if isinstance(node, dict):
            node = node.get(part, _MISSING)
        else:
            node = getattr(node, part, _MISSING)
        if node is _MISSING:
            break
    return node


def _set(key: str, value) -> bool:
    """Set an existing option; log and return False if mechaphlowers refuses it."""
    *path, name = key.split(".")
    parent = _get(".".join(path))
    try:
        if isinstance(parent, dict):
            parent[name] = value
        else:
            setattr(parent, name, value)
    except Exception as error:
        logger.warning(f"Engine option {key}={value!r} refused: {error}")
        return False
    return True


def init_engine_config() -> None:
    """Pin every mechaphlowers option to its Stellar constant.

    Options defined only in mechaphlowers keep their mechaphlowers default and
    options defined only in Stellar are ignored, both with a console warning.
    """
    existing = set(option_keys())
    for key in sorted(existing - ENGINE_CONFIG_CONSTANTS.keys()):
        logger.warning(
            f"mechaphlowers option not declared in Stellar, default kept: "
            f"{key}={_get(key)!r}"
        )
    for key in sorted(ENGINE_CONFIG_CONSTANTS.keys() - existing):
        logger.warning(
            f"Stellar engine option not found in mechaphlowers: {key}"
        )
    for key, value in ENGINE_CONFIG_CONSTANTS.items():
        if key in existing:
            _set(key, value)


def get_engine_config() -> dict:
    """Return the live value of every overloadable option."""
    values = {key: _get(key) for key in ENGINE_CONFIG_VALIDATORS}
    return {
        key: value for key, value in values.items() if value is not _MISSING
    }


def _validation_error(key, value) -> str | None:
    validator = ENGINE_CONFIG_VALIDATORS.get(key)
    if validator is None:
        return "unknown or not overloadable option"
    if _get(key) is _MISSING:
        return "option not found in mechaphlowers"
    return validator(value)


def set_engine_config(inputs: dict) -> dict:
    """Overload mechaphlowers options with the validated entries of inputs.

    Every overloadable option is first restored to its Stellar constant, so
    the result only depends on inputs.

    Args:
        inputs: Dotted option path -> value. Entries whose key is unknown or
            whose value is invalid are ignored with a warning log.

    Returns:
        The overloaded options, empty when nothing was applied.
    """
    for key in get_engine_config():
        _set(key, ENGINE_CONFIG_CONSTANTS[key])

    if not isinstance(inputs, dict):
        logger.warning(
            f"Wrong engine configuration loaded: {inputs!r} is not an object, "
            "check or reset it"
        )
        return {}
    if not inputs:
        logger.info("No engine configuration overload")
        return {}

    validated = {}
    for key, value in inputs.items():
        error = _validation_error(key, value)
        if error is not None:
            logger.warning(
                f"Wrong engine configuration loaded: {key}={value!r} "
                f"({error}), check or reset it"
            )
        elif _set(key, value):
            validated[key] = value
            logger.warning(f"Engine configuration overloaded: {key}={value!r}")

    if validated:
        details = ", ".join(f"{k}={v!r}" for k, v in validated.items())
        warnings.warn(
            f"Engine configuration overloaded: {details}",
            EngineConfigWarning,
            stacklevel=2,
        )
    return validated
