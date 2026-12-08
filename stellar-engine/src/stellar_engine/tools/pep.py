# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0


import logging

from mechaphlowers.data.measures import (
    PepParameterMeasure,
)

from stellar_engine.utils import make_debug_log

logger = logging.getLogger("stellar_engine")
debug_log = make_debug_log(logger, prefix="API")


@debug_log
def calculate_pep(inputs):
    pep = PepParameterMeasure()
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
    return {
        "parameter": pep.parameter,
        "parameter_1": pep.p1,
        "parameter_2": pep.p2,
        "parameter_3": pep.p3,
        "uncertainty": pep.relative_error,
        # pep.check_validity() may return a boolean, np.True_ or np.False_, which may cause problems downstream
        # because np.True_ and np.False_ are converted to javascript [true] or [false] by pyodide,
        # and [false] evaluates to true (!)
        # That's why we need a type conversion here.
        "checkValidity": bool(pep.check_validity()),
    }
