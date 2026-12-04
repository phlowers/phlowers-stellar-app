# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

"""Pin mechaphlowers options to the Stellar constants and overload some of them.

The values live in `constants.py` and the runtime checks in `validators.py`.
"""

import dataclasses
import inspect
import logging
import warnings

from mechaphlowers import config
from mechaphlowers.config import options

from stellar_engine.core.config.constants import ENGINE_CONFIG_CONSTANTS
from stellar_engine.core.config.validators import ENGINE_CONFIG_VALIDATORS
from stellar_engine.entities.errors import EngineConfigWarning

logger = logging.getLogger("stellar_engine")

_MISSING = object()


def _children(node) -> list[str] | None:
    """Names of the sub-options of a node, None when it is a leaf value."""
    if isinstance(node, dict):
        return list(node)
    node_class = type(node)
    if node_class.__module__ != config.__name__:
        return None
    names = [
        attr_name
        for attr_name, attr_value in vars(node_class).items()
        if isinstance(attr_value, property)
    ]
    if dataclasses.is_dataclass(node):
        return names + [field.name for field in dataclasses.fields(node)]
    return names + list(inspect.get_annotations(node_class))


def option_keys(node=options, prefix: str = "") -> list[str]:
    """Dotted path of every leaf option currently defined by mechaphlowers."""
    names = _children(node)
    if names is None:
        return [prefix]
    option_paths = []
    for name in names:
        child = node[name] if isinstance(node, dict) else getattr(node, name)
        option_paths += option_keys(
            child, f"{prefix}.{name}" if prefix else name
        )
    return option_paths


def _get_node(option_path: str):
    """Value at a dotted path of the mechaphlowers options, _MISSING if absent."""
    node = options
    for part in option_path.split("."):
        if isinstance(node, dict):
            node = node.get(part, _MISSING)
        else:
            node = getattr(node, part, _MISSING)
        if node is _MISSING:
            break
    return node


def _set_option(option_path: str, option_value) -> bool:
    """Set an existing option; log and return False if mechaphlowers refuses it."""
    *parent_path, name = option_path.split(".")
    parent = _get_node(".".join(parent_path))
    try:
        if isinstance(parent, dict):
            parent[name] = option_value
        else:
            setattr(parent, name, option_value)
    except Exception as error:
        logger.warning(
            f"Engine option {option_path}={option_value!r} refused: {error}"
        )
        return False
    return True


def init_engine_config() -> None:
    """Pin every mechaphlowers option to its Stellar constant.

    Options defined only in mechaphlowers keep their mechaphlowers default and
    options defined only in Stellar are ignored, both with a console warning.
    """
    existing_paths = set(option_keys())
    for option_path in sorted(existing_paths - ENGINE_CONFIG_CONSTANTS.keys()):
        logger.warning(
            f"mechaphlowers option not declared in Stellar, default kept: "
            f"{option_path}={_get_node(option_path)!r}"
        )
    for option_path in sorted(ENGINE_CONFIG_CONSTANTS.keys() - existing_paths):
        logger.warning(
            f"Stellar engine option not found in mechaphlowers: {option_path}"
        )
    for option_path, constant in ENGINE_CONFIG_CONSTANTS.items():
        if option_path in existing_paths:
            _set_option(option_path, constant)


def get_engine_config() -> dict:
    """Return the live value of every overloadable option."""
    live_values = {
        option_path: _get_node(option_path)
        for option_path in ENGINE_CONFIG_VALIDATORS
    }
    return {
        option_path: live_value
        for option_path, live_value in live_values.items()
        if live_value is not _MISSING
    }


def _validation_error(option_path: str, option_value) -> str | None:
    """Warning message explaining why an overload is refused, None if valid."""
    validator = ENGINE_CONFIG_VALIDATORS.get(option_path)
    if validator is None:
        reason = "unknown or not overloadable option"
    elif _get_node(option_path) is _MISSING:
        reason = "option not found in mechaphlowers"
    else:
        reason = validator(option_value)
    if reason is None:
        return None
    return (
        f"Wrong engine configuration loaded: {option_path}={option_value!r} "
        f"({reason}), check or reset it"
    )


def set_engine_config(inputs: dict) -> dict:
    """Overload mechaphlowers options with the validated entries of inputs.

    Every overloadable option is first restored to its Stellar constant, so
    the result only depends on inputs.

    Args:
        inputs: Dotted option path -> value, for instance
            `{"log.perfs": True, "solver.acceleration.banded_jacobian.active": False}`.
            Entries whose path is unknown or whose value is invalid are
            ignored with a warning log.

    Returns:
        The overloaded options, empty when nothing was applied.
    """
    for option_path in get_engine_config():
        _set_option(option_path, ENGINE_CONFIG_CONSTANTS[option_path])

    if not isinstance(inputs, dict):
        logger.warning(
            f"Wrong engine configuration loaded: {inputs!r} is not an object, "
            "check or reset it"
        )
        return {}
    if not inputs:
        logger.info("No engine configuration overload")
        return {}

    overloaded = {}
    for option_path, option_value in inputs.items():
        error_message = _validation_error(option_path, option_value)
        if error_message is not None:
            logger.warning(error_message)
        elif _set_option(option_path, option_value):
            overloaded[option_path] = option_value
            logger.warning(
                f"Engine configuration overloaded: {option_path}={option_value!r}"
            )

    if overloaded:
        details = ", ".join(
            f"{option_path}={option_value!r}"
            for option_path, option_value in overloaded.items()
        )
        warnings.warn(
            f"Engine configuration overloaded: {details}",
            EngineConfigWarning,
            stacklevel=2,
        )
    return overloaded
