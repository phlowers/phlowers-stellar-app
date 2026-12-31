# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import numpy as np
import pytest
from mechaphlowers import TangentialSightingParameterMeasure
from mechaphlowers.config import options as cfg
from mechaphlowers.entities.errors import (
    ConvergenceError,
    MechaphlowersValueError,
)

from stellar_engine.tools.tangent_aiming import calculate_tangent_aiming

# Synthetic flat span of 400 m, catenary parameter 2000 m, angles in grad.
SUPPORT_INPUTS = {
    "spanLength": 400.0,
    "angleToCableTangent": 100.003,
    "angleToLeftSupport": 0.0,
    "angleToRightSupport": 98.409,
    "inputHeight": 10.0,
    "distance": 0.0,
}

EXTERIOR_INPUTS = {
    "spanLength": 400.0,
    "angleToCableTangent": 101.398,
    "angleToLeftSupport": 93.655,
    "angleToRightSupport": 99.293,
    "inputHeight": 0.0,
    "distance": -50.0,
}


@pytest.fixture
def tangential_sighting_threshold():
    options = cfg.measure_uncertainty.tangential_sighting
    initial = (options.threshold_active, options.threshold_value)
    yield options
    options.threshold_active, options.threshold_value = initial


# Cases derived from the mechaphlowers tangential sighting tests (H. Ducloux prototype):
# parameter -> angle to the cable tangent, angles in grad.
PARAMETER_TO_TANGENT_CASES = [
    pytest.param(
        {
            "parameter": 1200,
            "angleToLeftSupport": 0.0,
            "angleToRightSupport": 96.82,
            "spanLength": 400.0,
            "inputHeight": 20.0,
            "distance": 0.0,
        },
        98.999,
        id="at-support",
    ),
    pytest.param(
        {
            "parameter": 2200,
            "angleToLeftSupport": 75.776,
            "angleToRightSupport": 94.228,
            "spanLength": 500.0,
            "inputHeight": 0.0,
            "distance": -50.0,
        },
        95.621,
        id="exterior",
    ),
    pytest.param(
        {
            "parameter": 1000,
            "angleToLeftSupport": 91.562,
            "angleToRightSupport": 91.562,
            "spanLength": 300.0,
            "inputHeight": 0.0,
            "distance": 150.0,
        },
        91.631,
        id="interior",
    ),
]


def _expected_parameter(inputs):
    measure = TangentialSightingParameterMeasure()
    measure.measure_method(
        angle_to_cable_tangent=inputs["angleToCableTangent"],
        angle_to_left_support=inputs["angleToLeftSupport"],
        angle_to_right_support=inputs["angleToRightSupport"],
        span_length=inputs["spanLength"],
        input_height=inputs["inputHeight"],
        distance=inputs["distance"],
    )
    return measure.parameter


def test_tangent_aiming_support():
    result = calculate_tangent_aiming(SUPPORT_INPUTS)

    np.testing.assert_allclose(
        result["parameter"], _expected_parameter(SUPPORT_INPUTS), atol=0.1
    )
    np.testing.assert_allclose(result["parameter"], 2000, atol=5.0)
    assert result["checkValidity"]


def test_tangent_aiming_exterior():
    result = calculate_tangent_aiming(EXTERIOR_INPUTS)

    np.testing.assert_allclose(
        result["parameter"], _expected_parameter(EXTERIOR_INPUTS), atol=0.1
    )
    np.testing.assert_allclose(result["parameter"], 2000, atol=5.0)
    assert result["checkValidity"]


def test_tangent_aiming_output_shape():
    result = calculate_tangent_aiming(SUPPORT_INPUTS)

    assert set(result.keys()) == {
        "parameter",
        "uncertainty",
        "criterion",
        "checkValidity",
    }
    assert isinstance(result["parameter"], float)
    assert isinstance(result["uncertainty"], float)
    assert isinstance(result["criterion"], float)
    assert isinstance(result["checkValidity"], bool)
    assert result["uncertainty"] > 0
    assert result["criterion"] == pytest.approx(
        cfg.measure_uncertainty.max_accepted_uncertainty * 100
    )


def test_tangent_aiming_without_distance_nor_height_raises():
    inputs = {**SUPPORT_INPUTS, "inputHeight": 0.0, "distance": 0.0}

    with pytest.raises(MechaphlowersValueError):
        calculate_tangent_aiming(inputs)


@pytest.mark.parametrize("inputs", [SUPPORT_INPUTS, EXTERIOR_INPUTS])
@pytest.mark.parametrize("threshold_value", [0.01, 0.05])
def test_tangent_aiming_with_threshold_uncertainty_active(
    tangential_sighting_threshold, inputs, threshold_value
):
    tangential_sighting_threshold.threshold_active = True
    tangential_sighting_threshold.threshold_value = threshold_value

    result = calculate_tangent_aiming(inputs)

    # Static uncertainty: threshold_value * parameter
    np.testing.assert_allclose(
        result["uncertainty"], threshold_value * result["parameter"], atol=0.1
    )


def test_tangent_aiming_threshold_inactive_ignores_threshold_value(
    tangential_sighting_threshold,
):
    tangential_sighting_threshold.threshold_active = False
    tangential_sighting_threshold.threshold_value = 0.05

    result = calculate_tangent_aiming(SUPPORT_INPUTS)

    # Computed uncertainty, far below the static 0.05 * parameter
    assert result["uncertainty"] < 0.05 * result["parameter"] / 2


def test_tangent_aiming_threshold_does_not_change_parameter(
    tangential_sighting_threshold,
):
    reference = calculate_tangent_aiming(SUPPORT_INPUTS)
    tangential_sighting_threshold.threshold_active = True

    result = calculate_tangent_aiming(SUPPORT_INPUTS)

    assert result["parameter"] == reference["parameter"]
    assert result["criterion"] == reference["criterion"]
    assert result["checkValidity"] == reference["checkValidity"]


@pytest.mark.parametrize(
    "inputs, expected_tangent_angle", PARAMETER_TO_TANGENT_CASES
)
def test_tangent_aiming_parameter_to_tangent_angle(
    inputs, expected_tangent_angle
):
    result = calculate_tangent_aiming(
        {**inputs, "calculationType": "tangente"}
    )

    np.testing.assert_allclose(
        result["tangentAngle"], expected_tangent_angle, atol=1e-3
    )
    assert result["parameter"] == inputs["parameter"]
    assert set(result.keys()) == {
        "parameter",
        "tangentAngle",
        "uncertainty",
        "criterion",
        "checkValidity",
    }
    assert result["uncertainty"] > 0
    assert isinstance(result["checkValidity"], bool)


@pytest.mark.parametrize("inputs, _expected", PARAMETER_TO_TANGENT_CASES)
def test_tangent_aiming_tangent_angle_round_trip(inputs, _expected):
    tangent_result = calculate_tangent_aiming(
        {**inputs, "calculationType": "tangente"}
    )
    tangent_inputs = {
        key: value for key, value in inputs.items() if key != "parameter"
    }

    parameter_result = calculate_tangent_aiming(
        {
            **tangent_inputs,
            "calculationType": "parametre",
            "angleToCableTangent": tangent_result["tangentAngle"],
        }
    )

    # The tangent angle is rounded to 0.001 grad, hence the loose tolerance on the parameter
    np.testing.assert_allclose(
        parameter_result["parameter"], inputs["parameter"], rtol=0.01
    )


def test_tangent_aiming_explicit_parametre_type_computes_parameter():
    result = calculate_tangent_aiming(
        {**SUPPORT_INPUTS, "calculationType": "parametre"}
    )

    assert "tangentAngle" not in result
    np.testing.assert_allclose(result["parameter"], 2000, atol=5.0)


def test_tangent_aiming_parameter_without_distance_nor_height_raises():
    inputs = {
        **PARAMETER_TO_TANGENT_CASES[0].values[0],
        "calculationType": "tangente",
        "inputHeight": 0.0,
        "distance": 0.0,
    }

    with pytest.raises(MechaphlowersValueError):
        calculate_tangent_aiming(inputs)


def test_tangent_aiming_parameter_non_convergent_case_raises():
    inputs = {
        "calculationType": "tangente",
        "parameter": 2400,
        "angleToLeftSupport": 81.445,
        "angleToRightSupport": 90.521,
        "spanLength": 600.0,
        "inputHeight": 0.0,
        "distance": 200.0,
    }

    with pytest.raises(ConvergenceError):
        calculate_tangent_aiming(inputs)


def test_tangent_aiming_parameter_input_sent_by_the_ui():
    # Task input captured from the Stellar UI (Tangent sights (Support), calculation type "Tangent": the parameter is
    # entered and the tangent angle is the result). Integers stay integers, as sent to the worker.
    ui_inputs = {
        "calculationType": "tangente",
        "parameter": 2000,
        "angleToLeftSupport": 0,
        "angleToRightSupport": 98.409,
        "spanLength": 400,
        "inputHeight": 10,
        "distance": 0,
    }

    result = calculate_tangent_aiming(ui_inputs)

    assert result == {
        "parameter": 2000.0,
        "tangentAngle": 100.003,
        "uncertainty": 13.9,
        "criterion": 1.0,
        "checkValidity": True,
    }
    # Same geometry as SUPPORT_INPUTS, whose tangent angle gives a parameter of 2000 m
    assert result["tangentAngle"] == SUPPORT_INPUTS["angleToCableTangent"]
