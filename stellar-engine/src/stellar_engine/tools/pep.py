# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0


from mechaphlowers.data.measures import (
  PepParameterMeasure,
)

DECIMAL_PRECISION = 1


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
    "parameter": round(pep.parameter, DECIMAL_PRECISION),
  }
