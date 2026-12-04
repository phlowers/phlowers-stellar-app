# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import logging
import math

import pytest
from mechaphlowers.config import options

from stellar_engine.core.config import engine as engine_config
from stellar_engine.entities.errors import EngineConfigWarning
from stellar_engine.tools.papoto import calculate_papoto
from stellar_engine.tools.tangent_aiming import calculate_tangent_aiming

BANDED_JACOBIAN = "solver.acceleration.banded_jacobian.active"
RELAX_RATIO = "solver.balance_solver_load_params.relax_ratio"
RELAX_POWER = "solver.balance_solver_load_params.relax_power"

PAPOTO_INPUTS = {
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

TANGENT_AIMING_INPUTS = {
    "spanLength": 400.0,
    "angleToCableTangent": 100.003,
    "angleToLeftSupport": 0.0,
    "angleToRightSupport": 98.409,
    "inputHeight": 10.0,
    "distance": 0.0,
}


@pytest.fixture(autouse=True)
def restore_options():
    initial = {
        key: engine_config._get_node(key)
        for key in engine_config.option_keys()
    }
    yield
    for key, value in initial.items():
        engine_config._set_option(key, value)
    options.graphics.cable_trace_profile.pop("added", None)


def test_constants_match_mechaphlowers_options():
    # Fails on a mechaphlowers bump that adds, removes or renames an option
    assert sorted(engine_config.ENGINE_CONFIG_CONSTANTS) == sorted(
        engine_config.option_keys()
    )


@pytest.mark.parametrize("key", list(engine_config.ENGINE_CONFIG_VALIDATORS))
def test_overloadable_option_has_a_valid_constant(key):
    constant = engine_config.ENGINE_CONFIG_CONSTANTS[key]

    assert engine_config.ENGINE_CONFIG_VALIDATORS[key](constant) is None


def test_init_pins_every_option_to_its_constant():
    options.data.safety_coefficient_default = 3.0
    options.solver.balance_solver_load_params["max_iter"] = 1

    engine_config.init_engine_config()

    assert options.data.safety_coefficient_default == 1.0
    assert options.solver.balance_solver_load_params["max_iter"] == 100


def test_init_logs_drift_in_console_only(monkeypatch, caplog, recwarn):
    constants = dict(engine_config.ENGINE_CONFIG_CONSTANTS)
    del constants["graphics.width"]
    constants["graphics.removed"] = 1.0
    monkeypatch.setattr(engine_config, "ENGINE_CONFIG_CONSTANTS", constants)
    options.graphics.cable_trace_profile["added"] = "x"

    with caplog.at_level(logging.WARNING, logger="stellar_engine"):
        engine_config.init_engine_config()

    assert (
        "not declared in Stellar, default kept: graphics.width=" in caplog.text
    )
    assert (
        "not declared in Stellar, default kept: "
        "graphics.cable_trace_profile.added='x'" in caplog.text
    )
    assert "not found in mechaphlowers: graphics.removed" in caplog.text
    assert not hasattr(options.graphics, "removed")
    assert not recwarn.list


def test_empty_inputs_change_nothing_and_log_info(caplog):
    with caplog.at_level(logging.INFO, logger="stellar_engine"):
        result = engine_config.set_engine_config({})

    assert result == {}
    assert "No engine configuration overload" in caplog.text


@pytest.mark.parametrize(
    ("key", "value"),
    [
        (BANDED_JACOBIAN, False),
        ("log.perfs", False),
        (RELAX_RATIO, 0),
        (RELAX_POWER, 0),
        ("solver.balance_solver_adjustment_params.perturb", 1e-6),
        ("solver.balance_solver_change_state_params.stop_condition", 2),
        ("measure_uncertainty.papoto.threshold_value", 1),
        ("measure_uncertainty.tangential_sighting.threshold_active", True),
    ],
)
def test_valid_entry_is_applied_and_warns(key, value, caplog):
    with caplog.at_level(logging.WARNING, logger="stellar_engine"):
        with pytest.warns(EngineConfigWarning, match=key):
            result = engine_config.set_engine_config({key: value})

    assert result == {key: value}
    assert engine_config.get_engine_config()[key] == value
    assert f"Engine configuration overloaded: {key}" in caplog.text


@pytest.mark.parametrize(
    ("tool", "inputs", "prefix"),
    [
        (calculate_papoto, PAPOTO_INPUTS, "measure_uncertainty.papoto"),
        (
            calculate_tangent_aiming,
            TANGENT_AIMING_INPUTS,
            "measure_uncertainty.tangential_sighting",
        ),
    ],
)
def test_threshold_overload_drives_the_measure_uncertainty(
    tool, inputs, prefix
):
    with pytest.warns(EngineConfigWarning):
        engine_config.set_engine_config(
            {
                f"{prefix}.threshold_active": True,
                f"{prefix}.threshold_value": 0.03,
            }
        )

    result = tool(inputs)

    assert result["uncertainty"] == pytest.approx(
        0.03 * result["parameter"], abs=0.1
    )


@pytest.mark.parametrize(
    ("inputs", "reason"),
    [
        ({BANDED_JACOBIAN: "yes"}, "expected a boolean"),
        ({BANDED_JACOBIAN: 1}, "expected a boolean"),
        ({RELAX_RATIO: 1}, "expected a number in [0, 1["),
        ({RELAX_RATIO: -0.1}, "expected a number in [0, 1["),
        ({RELAX_RATIO: True}, "expected a number"),
        ({RELAX_RATIO: math.nan}, "expected a number"),
        ({RELAX_RATIO: "0.5"}, "expected a number"),
        ({RELAX_POWER: 1.5}, "expected an integer in [0, inf["),
        ({"solver.balance_solver_load_params.perturb": 0}, "]0, inf["),
        ({"solver.balance_solver_load_params.stop_condition": math.inf}, "]0"),
        ({"measure_uncertainty.papoto.threshold_value": 1.5}, "[0, 1]"),
        ({"solver.unknown": True}, "unknown or not overloadable option"),
        (
            {"solver.balance_solver_load_params.max_iter": 10},
            "not overloadable",
        ),
    ],
)
def test_invalid_entries_are_ignored_with_warning_log(
    inputs, reason, recwarn, caplog
):
    before = engine_config.get_engine_config()

    with caplog.at_level(logging.WARNING, logger="stellar_engine"):
        result = engine_config.set_engine_config(inputs)

    assert result == {}
    assert engine_config.get_engine_config() == before
    assert "Wrong engine configuration loaded" in caplog.text
    assert reason in caplog.text
    assert not recwarn.list


def test_non_object_inputs_are_ignored(caplog):
    with caplog.at_level(logging.WARNING, logger="stellar_engine"):
        result = engine_config.set_engine_config([BANDED_JACOBIAN])

    assert result == {}
    assert "is not an object" in caplog.text


def test_entry_missing_in_mechaphlowers_is_ignored(monkeypatch, caplog):
    validators = {
        **engine_config.ENGINE_CONFIG_VALIDATORS,
        "log.removed": bool,
    }
    monkeypatch.setattr(engine_config, "ENGINE_CONFIG_VALIDATORS", validators)

    with caplog.at_level(logging.WARNING, logger="stellar_engine"):
        result = engine_config.set_engine_config({"log.removed": True})

    assert result == {}
    assert "option not found in mechaphlowers" in caplog.text


def test_entry_refused_by_mechaphlowers_is_ignored(monkeypatch, caplog):
    validators = {
        **engine_config.ENGINE_CONFIG_VALIDATORS,
        "solver.acceleration.banded_jacobian.node_band_size": lambda value: (
            None
        ),
    }
    monkeypatch.setattr(engine_config, "ENGINE_CONFIG_VALIDATORS", validators)

    with caplog.at_level(logging.WARNING, logger="stellar_engine"):
        result = engine_config.set_engine_config(
            {"solver.acceleration.banded_jacobian.node_band_size": 1}
        )

    assert result == {}
    assert "refused" in caplog.text
    assert options.solver.acceleration.banded_jacobian.node_band_size == 3


def test_valid_entry_is_kept_next_to_an_invalid_one():
    with pytest.warns(EngineConfigWarning):
        result = engine_config.set_engine_config(
            {BANDED_JACOBIAN: False, "solver.unknown": 1}
        )

    assert result == {BANDED_JACOBIAN: False}


def test_new_config_restores_constants_first():
    with pytest.warns(EngineConfigWarning):
        engine_config.set_engine_config(
            {BANDED_JACOBIAN: False, RELAX_RATIO: 0.1}
        )

    engine_config.set_engine_config({})

    assert options.solver.acceleration.banded_jacobian.active is True
    assert (
        options.solver.balance_solver_load_params[RELAX_RATIO.split(".")[-1]]
        == 0.5
    )


def test_overload_does_not_reset_non_overloadable_options():
    options.graphics.resolution = 42

    engine_config.set_engine_config({})

    assert options.graphics.resolution == 42
