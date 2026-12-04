# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0


import numpy as np
import pandas as pd
import pytest
from mechaphlowers import CableArray, SectionArray, SectionStudy
from mechaphlowers.data.catalog.catalog import (
    sample_cable_catalog,
)

from stellar_engine.core import manipulations
from stellar_engine.plot.plot_2d import refresh_projection


@pytest.fixture
def cable_array_AM600() -> CableArray:
    return sample_cable_catalog.get_as_object(["ASTER600"])


@pytest.fixture
def section_array_arm() -> SectionArray:
    section_array = SectionArray(
        pd.DataFrame(
            {
                "name": ["1", "2", "3", "4"],
                "suspension": [False, True, True, False],
                "conductor_attachment_altitude": [30, 50, 60, 65],
                "crossarm_length": [0, 10, -10, 0],
                "line_angle": [0, 0, 0, 0],
                "insulator_length": [0, 3, 3, 0],
                "span_length": [500, 300, 400, np.nan],
                "insulator_mass": [1000, 500, 500, 1000],
                "load_mass": [0, 0, 0, 0],
                "load_position": [0, 0, 0, 0],
            }
        ),
        sagging_parameter=2000,
        sagging_temperature=15,
    )
    section_array.add_units({"line_angle": "grad"})
    return section_array


@pytest.fixture
def section_study_simple(cable_array_AM600: CableArray) -> SectionStudy:
    section_array = SectionArray(
        pd.DataFrame(
            {
                "name": ["1", "2", "3"],
                "suspension": [False, True, False],
                "conductor_attachment_altitude": [1900, 1950, 1960],
                "crossarm_length": [0, 0, 0],
                "line_angle": [0, 0, 0],
                "insulator_length": [3, 3, 3],
                "span_length": [500, 300, np.nan],
                "insulator_mass": [1000, 500, 500],
                "load_mass": [0, 0, 0],
                "load_position": [0, 0, 0],
            }
        ),
        sagging_parameter=2000,
        sagging_temperature=15,
    )
    section_array.add_units({"line_angle": "grad"})
    return SectionStudy(
        cable_array=cable_array_AM600, section_array=section_array
    )


def test_refresh_projection(section_study_simple: SectionStudy):
    inputs = {'startSupport': 1, 'endSupport': 2, 'view': '3d'}
    section_study_simple.balance_engine.solve_adjustment()
    refresh_projection(
        inputs,
        section_study_simple,
    )


def test_apply_manipulations_span_manip(study_base: SectionStudy):
    study_base.solve_adjustment()

    inputs = {
        'cableModifParams': [],
        "supportManipParams": [],
        "spanManipParams": [
            {
                'referenceSupport': 'LEFT',
                'distanceToRefSupport': 100,
                'cableManipType': 'with_a_crane',
                'cableManipMethod': 'clamp',
                'longitudinalDistance': 100,
                'lateralDistance': 2,
                'altitude': 30,
                'anchoring': 'with_sling',
                'chainLength': None,
                'chainWeight': None,
                'chainSurface': None,
                'counterWeight': None,
                'slingLength': 5,
                'spanIndex': 0,
            }
        ],
    }

    manipulations.apply_manipulations(inputs, study_base)
    study_base.solve_change_state()
    result = refresh_projection(
        {'startSupport': 0, 'endSupport': 3, 'view': '3d'}, study_base
    )
    coords = result["sectionOutput"]["current"]["coords"]
    assert "virtual_supports" in coords
    assert coords["virtual_supports"] is not None
    assert "virtual_insulators" in coords
    assert coords["virtual_insulators"] is not None
    assert coords["virtual_supports_span_indices"] == [0]


def _span_manip(span_index: int, altitude: float) -> dict:
    return {
        'referenceSupport': 'LEFT',
        'distanceToRefSupport': 100,
        'cableManipType': 'with_a_crane',
        'cableManipMethod': 'clamp',
        'longitudinalDistance': 100,
        'lateralDistance': 2,
        'altitude': altitude,
        'anchoring': 'with_sling',
        'chainLength': None,
        'chainWeight': None,
        'chainSurface': None,
        'counterWeight': None,
        'slingLength': 5,
        'spanIndex': span_index,
    }


def test_virtual_supports_span_indices_follow_virtual_supports_order(
    study_base: SectionStudy,
):
    study_base.solve_adjustment()
    inputs = {
        'cableModifParams': [],
        "supportManipParams": [],
        "spanManipParams": [_span_manip(2, 30), _span_manip(0, 30)],
    }

    manipulations.apply_manipulations(inputs, study_base)
    study_base.solve_change_state()
    result = refresh_projection(
        {'startSupport': 0, 'endSupport': 3, 'view': '3d'}, study_base
    )

    coords = result["sectionOutput"]["current"]["coords"]
    assert coords["virtual_supports_span_indices"] == [0, 2]
    assert len(coords["virtual_supports"]) == 2
    assert len(coords["virtual_insulators"]) == 2


def test_virtual_supports_span_indices_none_without_span_manip(
    study_base: SectionStudy,
):
    study_base.solve_adjustment()
    result = refresh_projection(
        {'startSupport': 0, 'endSupport': 3, 'view': '3d'}, study_base
    )

    coords = result["sectionOutput"]["current"]["coords"]
    assert coords["virtual_supports_span_indices"] is None


def test_loads_coords_are_keyed_by_span_index_before_virtual_supports(
    study_base: SectionStudy,
):
    # The studio reads loads_coords by span index: a virtual support inserted in an earlier span must not shift it
    study_base.solve_adjustment()
    inputs = {
        'cableModifParams': [],
        "supportManipParams": [],
        "spanManipParams": [_span_manip(0, 30)],
    }
    manipulations.apply_manipulations(inputs, study_base)
    study_base.set_loads(np.array([0, 200, 0]), np.array([0, 500, 0]))
    study_base.solve_change_state()

    result = refresh_projection(
        {'startSupport': 0, 'endSupport': 3, 'view': '3d'}, study_base
    )

    coords = result["sectionOutput"]["current"]["coords"]
    output = result["sectionOutput"]["current"]["output_parameters"]
    assert list(coords["loads"].keys()) == [1]
    assert list(output["loads_coords"].keys()) == [1]
    assert output["loads_coords"][1][0] == pytest.approx(700, abs=5)


@pytest.mark.parametrize(
    ("span_manips", "expected_keys"),
    [
        ([], [1]),  # no virtual support: keys unchanged
        ([_span_manip(2, 30)], [1]),  # virtual support after the loaded span
        (
            [_span_manip(1, 30)],
            [],
        ),  # loaded span split: mechaphlowers drops the load
    ],
)
def test_loads_coords_keys_around_virtual_supports(
    study_base: SectionStudy, span_manips: list, expected_keys: list
):
    study_base.solve_adjustment()
    inputs = {
        'cableModifParams': [],
        "supportManipParams": [],
        "spanManipParams": span_manips,
    }
    manipulations.apply_manipulations(inputs, study_base)
    study_base.set_loads(np.array([0, 200, 0]), np.array([0, 500, 0]))
    study_base.solve_change_state()

    result = refresh_projection(
        {'startSupport': 0, 'endSupport': 3, 'view': '3d'}, study_base
    )

    output = result["sectionOutput"]["current"]["output_parameters"]
    assert list(output["loads_coords"].keys()) == expected_keys
