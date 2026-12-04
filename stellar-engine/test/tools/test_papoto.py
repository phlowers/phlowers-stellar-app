# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import numpy as np
import pytest
from mechaphlowers.config import options

from stellar_engine.tools.papoto import calculate_papoto

INPUTS = {
    "spanLength": 498.565922913587,
    "HL": 0.0,
    "VL": 97.4327311161033,
    "HR": 162.614599621714,
    "VR": 88.6907631859419,
    "H1": 5.1134354937127,
    "V1": 98.4518011880176,
    "H2": 19.6314054626454,
    "V2": 97.6289296721015,
    "H3": 97.1475339907774,
    "V3": 87.9335010245142,
}


@pytest.fixture
def papoto_threshold():
    papoto_options = options.measure_uncertainty.papoto
    initial = (papoto_options.threshold_active, papoto_options.threshold_value)
    yield papoto_options
    papoto_options.threshold_active, papoto_options.threshold_value = initial


def test_papoto():
    result = calculate_papoto(INPUTS)
    expected_keys = {
        "parameter",
        "parameter_1_2",
        "parameter_2_3",
        "parameter_1_3",
        "checkValidity",
        "uncertainty",
    }
    assert expected_keys == set(result.keys())

    np.testing.assert_allclose(result["parameter"], 2000, atol=1.0)
    assert result["checkValidity"]
    assert isinstance(result["uncertainty"], float)


@pytest.mark.parametrize("threshold_value", [0.01, 0.05])
def test_papoto_with_threshold_uncertainty_active(
    papoto_threshold, threshold_value
):
    papoto_threshold.threshold_active = True
    papoto_threshold.threshold_value = threshold_value

    result = calculate_papoto(INPUTS)

    assert isinstance(result["uncertainty"], float)
    # Static uncertainty: threshold_value * parameter
    np.testing.assert_allclose(
        result["uncertainty"], threshold_value * result["parameter"], atol=0.1
    )


def test_papoto_threshold_inactive_ignores_threshold_value(papoto_threshold):
    papoto_threshold.threshold_active = False
    papoto_threshold.threshold_value = 0.05

    result = calculate_papoto(INPUTS)

    # Monte Carlo uncertainty, far below the static 0.05 * parameter
    assert result["uncertainty"] < 0.05 * result["parameter"] / 2


def test_papoto_threshold_does_not_change_parameter(papoto_threshold):
    reference = calculate_papoto(INPUTS)
    papoto_threshold.threshold_active = True

    result = calculate_papoto(INPUTS)

    assert result["parameter"] == reference["parameter"]
    assert result["checkValidity"] == reference["checkValidity"]
