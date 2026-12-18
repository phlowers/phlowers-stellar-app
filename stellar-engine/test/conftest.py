# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from mechaphlowers import (
    BalanceEngine,
    CableArray,
    SectionArray,
    sample_cable_catalog,
)

from stellar_engine.entities.inputs import Cable

projet_dir: Path = Path(__file__).resolve().parents[1]
print("--conftest--")
print(projet_dir)
source_dir: Path = projet_dir / "src"
sys.path.append(str(source_dir))


@pytest.fixture
def cable_array_AM600() -> CableArray:
    return sample_cable_catalog.get_as_object(["ASTER600"])


@pytest.fixture
def cable_AM600() -> dict:
    cable = Cable(
        id="0",
        name="ASTER600",
        data_source="fictive",
        section=600.4,
        diameter=31.86,
        young_modulus=60000,
        linear_mass=1.8,
        dilatation_coefficient=2.3e-05,
        temperature_reference=15,
        stress_strain_a0=0,
        stress_strain_a1=60000,
        stress_strain_a2=0,
        stress_strain_a3=0,
        stress_strain_a4=0,
        stress_strain_b0=0,
        stress_strain_b1=0,
        stress_strain_b2=0,
        stress_strain_b3=0,
        stress_strain_b4=0,
        is_polynomial=False,
        diameter_heart=0,
        section_conductor=600.4,
        section_heart=0,
        solar_absorption=0.9,
        emissivity=0.8,
        electric_resistance_20=0.0554,
        linear_resistance_temperature_coef=0.0036,
        radial_thermal_conductivity=1,
        has_magnetic_heart=False,
        is_bimetallic=None,
        rts_cable=200000,
        rts_layer_1=3200,
        nb_strand_layer_1=24,
        rts_layer_2=3200,
        nb_strand_layer_2=18,
        rts_layer_3=3200,
        nb_strand_layer_3=12,
        rts_layer_4=3200,
        nb_strand_layer_4=6,
        rts_layer_5=3200,
        nb_strand_layer_5=1,
        rts_layer_6=0,
        nb_strand_layer_6=0,
        rts_layer_7=0,
        nb_strand_layer_7=0,
        rts_layer_8=0,
        nb_strand_layer_8=0,
        safety_coefficient=1.5,
    )
    return cable.__dict__


@pytest.fixture
def balance_engine_base(cable_array_AM600: CableArray) -> BalanceEngine:
    section_array = SectionArray(
        pd.DataFrame(
            {
                "name": ["1", "2", "3", "4"],
                "suspension": [False, True, True, False],
                "conductor_attachment_altitude": [50, 100, 50, 50],
                "crossarm_length": [10, 10, 10, 10],
                "line_angle": [0, 0, 0, 0],
                "insulator_length": [3, 3, 3, 3],
                "span_length": [500, 500, 500, np.nan],
                "insulator_mass": [100.0, 50.0, 5.0, 100.0],
                "load_mass": [0, 0, 0, 0],
                "load_position": [0, 0, 0, 0],
            }
        ),
        sagging_parameter=2000,
        sagging_temperature=15,
    )
    section_array.add_units({"line_angle": "grad"})
    return BalanceEngine(
        cable_array=cable_array_AM600, section_array=section_array
    )


@pytest.fixture
def balance_engine_no_anchor(cable_array_AM600: CableArray) -> BalanceEngine:
    section_array = SectionArray(
        pd.DataFrame(
            {
                "name": ["1", "2", "3", "4"],
                "suspension": [False, True, True, False],
                "conductor_attachment_altitude": [30, 50, 60, 65],
                "crossarm_length": [0, 10, 10, 0],
                "line_angle": [0, 0, 0, 0],
                "insulator_length": [0.01, 3, 3, 0.01],
                "span_length": [500, 300, 400, np.nan],
                "insulator_mass": [100.0, 50.0, 50.0, 100.0],
                "load_mass": [0, 0, 0, 0],
                "load_position": [0, 0, 0, 0],
            }
        ),
        sagging_parameter=2000,
        sagging_temperature=15,
    )
    section_array.add_units({"line_angle": "grad"})
    return BalanceEngine(
        cable_array=cable_array_AM600, section_array=section_array
    )


@pytest.fixture
def study_base(cable_array_AM600: CableArray):
    from stellar_engine.plot.obstacles import SectionStudy

    section_array = SectionArray(
        pd.DataFrame(
            {
                "name": ["1", "2", "3", "4"],
                "suspension": [False, True, True, False],
                "conductor_attachment_altitude": [50, 100, 50, 50],
                "crossarm_length": [10, 10, 10, 10],
                "line_angle": [0, 0, 0, 0],
                "insulator_length": [3, 3, 3, 3],
                "span_length": [500, 500, 500, np.nan],
                "insulator_mass": [100.0, 50.0, 5.0, 100.0],
                "load_mass": [0, 0, 0, 0],
                "load_position": [0, 0, 0, 0],
            }
        ),
        sagging_parameter=2000,
        sagging_temperature=15,
    )
    section_array.add_units({"line_angle": "grad"})

    return SectionStudy(
        cable_array=cable_array_AM600, section_array=section_array
    )
