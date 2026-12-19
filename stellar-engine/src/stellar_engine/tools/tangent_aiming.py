# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0


import logging

import numpy as np
from mechaphlowers import (
    TangentialSightingParameterMeasure,
    compute_tangent_angle__scalar,
)
from mechaphlowers.config import options as cfg
from mechaphlowers.data.units import Q_, convert_angle_to_rad

logger = logging.getLogger("stellar_engine")

DECIMAL_PRECISION = 1
ANGLE_DECIMAL_PRECISION = 3


def calculate_tangent_aiming(inputs):
    """Tangent aiming calculation, angles in grad and lengths in meters.

    `calculationType` selects the direction (defaults to `tangente`):
    - `tangente`: from the measured `angleToCableTangent` to the parameter.
    - `parametre`: from the known `parameter` to the expected `angleToCableTangent`
      (returned as `tangentAngle`, in grad).

    Both directions return the parameter, its uncertainty, the criterion (percent) and the validity.
    """
    logger.debug("Inputs: %s", inputs)
    if inputs.get("calculationType", "tangente") == "parametre":
        logger.info("Calculation type: parametre")
        return _calculate_tangent_angle(inputs)
    logger.info("Calculation type: tangente")
    return _calculate_parameter(inputs, inputs["angleToCableTangent"])


def _calculate_parameter(inputs, angle_to_cable_tangent):
    measure = TangentialSightingParameterMeasure()
    measure.measure_method(
        angle_to_cable_tangent=angle_to_cable_tangent,
        angle_to_left_support=inputs["angleToLeftSupport"],
        angle_to_right_support=inputs["angleToRightSupport"],
        span_length=inputs["spanLength"],
        input_height=inputs["inputHeight"],
        distance=inputs["distance"],
    )
    return _build_result(measure)


def _calculate_tangent_angle(inputs):
    tangent_angle_rad = compute_tangent_angle__scalar(
        inputs["parameter"],
        convert_angle_to_rad(inputs["angleToLeftSupport"]),
        convert_angle_to_rad(inputs["angleToRightSupport"]),
        inputs["spanLength"],
        inputs["inputHeight"],
        inputs["distance"],
    )
    tangent_angle = float(Q_(tangent_angle_rad, "rad").to("grad").magnitude)
    # The uncertainty and the validity only depend on the sighting geometry: they come from the measure
    # that the computed tangent angle would give.
    result = _calculate_parameter(inputs, tangent_angle)
    return {
        **result,
        "parameter": float(np.round(inputs["parameter"], DECIMAL_PRECISION)),
        "tangentAngle": float(
            np.round(tangent_angle, ANGLE_DECIMAL_PRECISION)
        ),
    }


def _build_result(measure):
    return {
        "parameter": float(np.round(measure.parameter, DECIMAL_PRECISION)),
        "uncertainty": float(
            np.round(measure.uncertainty(), DECIMAL_PRECISION)
        ),
        # Expressed in percent, like the criterion displayed by the UI
        "criterion": float(
            cfg.measure_uncertainty.max_accepted_uncertainty * 100
        ),
        "checkValidity": bool(measure.check_validity()),
    }
