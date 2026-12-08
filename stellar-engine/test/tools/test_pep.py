# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import numpy as np
import pytest

from stellar_engine.entities.errors import (
    PepParameterOutOfRangeError,
    PepPointNearSupportError,
    PepPointOutOfSpanError,
)
from stellar_engine.tools.pep import calculate_pep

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
    np.testing.assert_allclose(result["uncertainty"], 0.002487, atol=0.00001)


def test_pep__not_valid():
    inputs = VALID_INPUTS.copy()
    inputs["x1"] += 50
    result = calculate_pep(inputs)
    assert EXPECTED_KEYS == set(result.keys())

    assert not result["checkValidity"]
    assert isinstance(result["checkValidity"], bool)
    np.testing.assert_allclose(result["uncertainty"], 0.034082, atol=0.00001)


@pytest.mark.parametrize("x1", [0, VALID_INPUTS["spanLength"]])
def test_pep__point_out_of_span(x1):
    inputs = {**VALID_INPUTS, "x1": x1}
    with pytest.raises(PepPointOutOfSpanError):
        calculate_pep(inputs)


def test_pep__point_near_support():
    inputs = {**VALID_INPUTS, "x1": 10}
    with pytest.raises(PepPointNearSupportError):
        calculate_pep(inputs)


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
