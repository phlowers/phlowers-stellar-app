# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0


from mechaphlowers.data.measures import (
    PepParameterMeasure,
)
from mechaphlowers.entities.errors import MechaphlowersValueError

from stellar_engine.entities.errors import (
    PepParameterOutOfRangeError,
    PepPointNearSupportError,
    PepPointOutOfSpanError,
)

# Accepted range of the PEP parameters, in meters (RG.PEP.PAR-RES.1).
# Single source of truth: not duplicated on the TypeScript side.
PEP_PARAMETER_MIN = 20
PEP_PARAMETER_MAX = 4000

# Decimals kept on the absolute uncertainty (RG.PEP.INC-RES.1).
PEP_UNCERTAINTY_DECIMALS = 1


def calculate_pep(inputs):
    """Calculate the PEP parameter from three points measured on the cable.

    Args:
        inputs: dict with `spanLength`, `elevationDifference` and the measured
            points `x1`, `z1`, `x2`, `z2`, `x3`, `z3` (meters).

    Returns:
        dict with `parameter`, `parameter_1`, `parameter_2`, `parameter_3`,
        `uncertainty` (absolute, in meters, one decimal) and `checkValidity`.

    Raises:
        PepPointOutOfSpanError: a measured point is not strictly inside the span.
        PepPointNearSupportError: a measured point is in the forbidden zone
            near a support.
        PepParameterOutOfRangeError: a parameter is outside
            [PEP_PARAMETER_MIN, PEP_PARAMETER_MAX].
    """
    pep = PepParameterMeasure()
    try:
        pep(
            span_length=inputs['spanLength'],
            elevation_difference=inputs['elevationDifference'],
            x1=inputs['x1'],
            z1=inputs['z1'],
            x2=inputs['x2'],
            z2=inputs['z2'],
            x3=inputs['x3'],
            z3=inputs['z3'],
        )
    except MechaphlowersValueError as error:
        # mechaphlowers raises it only when a measured point is not strictly inside the span.
        raise PepPointOutOfSpanError(str(error)) from error
    except UserWarning as error:
        # mechaphlowers raises (not warns) a UserWarning for a point in the forbidden zone.
        raise PepPointNearSupportError(str(error)) from error

    parameters = {
        "parameter": pep.parameter,
        "p1": pep.p1,
        "p2": pep.p2,
        "p3": pep.p3,
    }
    # Negated chained comparison so that NaN is rejected too.
    if any(
        not (PEP_PARAMETER_MIN <= value <= PEP_PARAMETER_MAX)
        for value in parameters.values()
    ):
        raise PepParameterOutOfRangeError(
            f"PEP parameters must be between {PEP_PARAMETER_MIN} and "
            f"{PEP_PARAMETER_MAX}, got {parameters}"
        )

    return {
        "parameter": pep.parameter,
        "parameter_1": pep.p1,
        "parameter_2": pep.p2,
        "parameter_3": pep.p3,
        # PepParameterMeasure.uncertainty() is not implemented in mechaphlowers: the absolute
        # uncertainty is derived from its relative error (max gap between p1, p2 and p3).
        "uncertainty": round(
            float(pep.relative_error * pep.parameter), PEP_UNCERTAINTY_DECIMALS
        ),
        # pep.check_validity() may return a boolean, np.True_ or np.False_, which may cause problems downstream
        # because np.True_ and np.False_ are converted to javascript [true] or [false] by pyodide,
        # and [false] evaluates to true (!)
        # That's why we need a type conversion here.
        "checkValidity": bool(pep.check_validity()),
    }
