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

logger = logging.getLogger("stellar_engine")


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
