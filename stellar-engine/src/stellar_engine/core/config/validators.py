# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

"""Checks of the engine options overloadable at runtime."""

import math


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
# Every key must also be in ENGINE_CONFIG_CONSTANTS (constants.py).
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
