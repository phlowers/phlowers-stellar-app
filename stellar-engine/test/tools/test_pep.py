# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import numpy as np

from stellar_engine.tools.pep import calculate_pep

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
    expected_keys = {
        "parameter",
        "parameter_1",
        "parameter_2",
        "parameter_3",
        "uncertainty",
        "checkValidity",
    }
    assert expected_keys == set(result.keys())

    np.testing.assert_allclose(result["parameter"], 2104, atol=1.0)
    assert isinstance(result["checkValidity"], bool)
    assert result["checkValidity"]
    np.testing.assert_allclose(result["uncertainty"], 0.002487, atol=0.00001)


def test_pep__not_valid():
    inputs = VALID_INPUTS.copy()
    inputs["x1"] += 50
    result = calculate_pep(inputs)
    expected_keys = {
        "parameter",
        "parameter_1",
        "parameter_2",
        "parameter_3",
        "uncertainty",
        "checkValidity",
    }
    assert expected_keys == set(result.keys())

    assert not result["checkValidity"]
    assert isinstance(result["checkValidity"], bool)
    np.testing.assert_allclose(result["uncertainty"], 0.034082, atol=0.00001)
