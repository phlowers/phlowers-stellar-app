# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import numpy as np
import pytest
from mechaphlowers.config import options

from stellar_engine.core.config import ENGINE_CONFIG_CONSTANTS
from stellar_engine.entities.errors import (
    PepParameterOutOfRangeError,
    PepPointNearSupportError,
    PepPointOutOfSpanError,
)
from stellar_engine.tools.pep import calculate_pep

FORBIDDEN_ZONE_OPTION = "measure_uncertainty.pep.forbidden_zone_percentage"
options.measure_uncertainty.pep.forbidden_zone_percentage = (
    ENGINE_CONFIG_CONSTANTS[FORBIDDEN_ZONE_OPTION]
)


EXPECTED_KEYS = {
    "parameter",
    "parameter_1",
    "parameter_2",
    "parameter_3",
    "uncertainty",
    "checkValidity",
}

VALID_INPUTS = {
    "spanLength": 466.07,
    "elevationDifference": -1.56,
    "x1": 198.33,
    "z1": -13.29,
    "x2": 205.04,
    "z2": -13.44,
    "x3": 298.82,
    "z3": -12.88,
}


def test_pep__ok():
    result = calculate_pep(VALID_INPUTS)
    assert EXPECTED_KEYS == set(result.keys())

    np.testing.assert_allclose(result["parameter"], 2104, atol=1.0)
    assert isinstance(result["checkValidity"], bool)
    assert result["checkValidity"]
    np.testing.assert_allclose(result["uncertainty"], 5.2, atol=0.1)


def test_pep__override_uncertainty_with_threshold(monkeypatch):
    monkeypatch.setattr(
        options.measure_uncertainty.pep,
        "threshold_active",
        True,
    )
    result = calculate_pep(VALID_INPUTS)
    np.testing.assert_allclose(
        result["uncertainty"],
        result["parameter"] * options.measure_uncertainty.pep.threshold_value,
        atol=0.1,
    )


def test_pep__not_valid():
    inputs = VALID_INPUTS.copy()
    inputs["x1"] += 50
    result = calculate_pep(inputs)
    assert EXPECTED_KEYS == set(result.keys())

    assert not result["checkValidity"]
    assert isinstance(result["checkValidity"], bool)
    np.testing.assert_allclose(result["uncertainty"], 72.5, atol=0.1)


@pytest.mark.parametrize("x1", [0, VALID_INPUTS["spanLength"]])
def test_pep__point_out_of_span(x1):
    inputs = {**VALID_INPUTS, "x1": x1}
    with pytest.raises(PepPointOutOfSpanError):
        calculate_pep(inputs)


def test_pep__point_near_left_support_accepted_with_stellar_config():
    result = calculate_pep(
        {**VALID_INPUTS, "x1": VALID_INPUTS["spanLength"] * 0.005}
    )
    assert result["parameter"] > 0


def test_pep__point_near_right_support_accepted_with_stellar_config():
    result = calculate_pep(
        {**VALID_INPUTS, "x1": VALID_INPUTS["spanLength"] * (1 - 0.005)}
    )
    assert result["parameter"] > 0


def test_pep__point_too_close_to_left_support():
    with pytest.raises(PepPointNearSupportError):
        calculate_pep(
            {**VALID_INPUTS, "x1": VALID_INPUTS["spanLength"] * (1 - 0.00499)}
        )


def test_pep__point_too_close_to_right_support():
    with pytest.raises(PepPointNearSupportError):
        calculate_pep(
            {**VALID_INPUTS, "x1": VALID_INPUTS["spanLength"] * (1 - 0.00499)}
        )


def test_pep__parameter_out_of_range():
    inputs = {
        "spanLength": 100.0,
        "elevationDifference": 0.0,
        "x1": 50,
        "z1": -200,
        "x2": 45,
        "z2": -180,
        "x3": 55,
        "z3": -180,
    }
    with pytest.raises(PepParameterOutOfRangeError):
        calculate_pep(inputs)
