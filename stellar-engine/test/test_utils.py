# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import json
from pathlib import Path

import numpy as np
import pytest

from stellar_engine.utils import (
    STELLAR_SECTION_FORMAT,
    STELLAR_SECTION_VERSION,
    StsecImportError,
    import_stsec,
    stsec_to_study_inputs,
)


def envelope(section: dict | None = None, **extra) -> dict:
    return {
        "format": STELLAR_SECTION_FORMAT,
        "version": STELLAR_SECTION_VERSION,
        "section": {"uuid": " abc ", "supports": [{"uuid": "s1"}, {}]}
        if section is None
        else section,
        **extra,
    }


@pytest.fixture
def section_file(tmp_path: Path) -> Path:
    section = {
        "uuid": "section-uuid",
        "name": "aa",
        "supports": [{"uuid": f"support-{index}"} for index in range(3)],
        "obstacles": [
            {"uuid": f"obstacle-{name}", "name": name}
            for name in ("ttt", "aaa", "ppp")
        ],
    }
    path = tmp_path / "section.stsec"
    path.write_text(json.dumps(envelope(section)), encoding="utf-8")
    return path


def test_import_stsec_file(section_file: Path):
    section_import = import_stsec(section_file)

    section = section_import.section
    assert section["name"] == "aa"
    assert len(section["supports"]) == 3
    assert [obstacle["name"] for obstacle in section["obstacles"]] == [
        "ttt",
        "aaa",
        "ppp",
    ]
    assert section_import.coordinates is None


def test_import_stsec_accepts_text_and_path_as_str(section_file: Path):
    text = section_file.read_text(encoding="utf-8")

    from_text = import_stsec(text)
    from_str_path = import_stsec(str(section_file))

    assert from_text.section == from_str_path.section


def test_import_stsec_fills_defaults_and_trims_uuid():
    section = import_stsec(envelope()).section

    assert section["uuid"] == "abc"
    assert section["obstacles"] == []
    assert section["cables_amount"] == 1
    first, second = section["supports"]
    assert first["uuid"] == "s1"
    assert second["uuid"]
    assert second["spanAngle"] == 0
    assert second["spanLength"] is None


def test_import_stsec_does_not_share_default_lists_between_imports():
    first = import_stsec(envelope()).section
    for key in ("obstacles", "floors", "charges", "cable_modifications"):
        first[key].append({"uuid": "leak"})

    second = import_stsec(envelope()).section

    for key in ("obstacles", "floors", "charges", "cable_modifications"):
        assert second[key] == []


@pytest.mark.parametrize("field_measures", [1, True, "x", {"a": 1}, None])
def test_import_stsec_ignores_non_list_field_measures(field_measures):
    section = import_stsec(
        envelope({"supports": [], "field_measures": field_measures})
    ).section

    assert section["field_measures"] == []


def test_import_stsec_keeps_only_plain_object_field_measures():
    section = import_stsec(
        envelope({"supports": [], "field_measures": [{"id": 1}, 3, None]})
    ).section

    assert section["field_measures"] == [{"id": 1}]


def test_import_stsec_generates_missing_section_uuid():
    section = import_stsec(envelope({"supports": []})).section

    assert section["uuid"]
    assert section["data_version"] == STELLAR_SECTION_VERSION


def test_import_stsec_rejects_raw_section_without_envelope():
    with pytest.raises(StsecImportError):
        import_stsec({"uuid": "raw", "supports": [{}]})


@pytest.mark.parametrize("version", [1, 3, STELLAR_SECTION_VERSION + 1])
def test_import_stsec_rejects_not_latest_version(version):
    with pytest.raises(StsecImportError):
        import_stsec({**envelope(), "version": version})


def test_import_stsec_coordinates():
    coordinates = {"crs": "WGS84", "x": [1.0, None], "y": [2.0, 3.0]}

    section_import = import_stsec(envelope(coordinates=coordinates))

    assert section_import.coordinates == coordinates


@pytest.mark.parametrize(
    "coordinates",
    [
        "nope",
        {"crs": "UTM", "x": [1, 2], "y": [1, 2]},
        {"crs": "WGS84", "x": [1], "y": [1, 2]},
        {"crs": "WGS84", "x": [1, float("nan")], "y": [1, 2]},
    ],
)
def test_import_stsec_rejects_malformed_coordinates(coordinates):
    with pytest.raises(StsecImportError):
        import_stsec(envelope(coordinates=coordinates))


@pytest.mark.parametrize(
    "content",
    [
        [],
        {"cantons": [], "uuid": "x"},
        {"format": "other", "uuid": "x"},
        {"name": "no uuid, no supports"},
        envelope(section=[]),
        {**envelope(), "version": STELLAR_SECTION_VERSION + 1},
        {**envelope(), "version": 0},
        {**envelope(), "version": True},
    ],
)
def test_import_stsec_rejects_invalid_content(content):
    with pytest.raises(StsecImportError):
        import_stsec(content)


def test_import_stsec_rejects_invalid_json():
    with pytest.raises(json.JSONDecodeError):
        import_stsec("{not json")


def test_stsec_to_study_inputs(section_file: Path):
    section_import = import_stsec(section_file)

    inputs = stsec_to_study_inputs(section_import, {"name": "ASTER600"})

    assert inputs["section"] is section_import.section
    assert inputs["cable"] == {"name": "ASTER600"}
    assert inputs["obstacles"] is section_import.section["obstacles"]


SUPPORT_UUIDS = ["sup-a", "sup-b", "sup-c"]


def study_section() -> dict:
    """Synthetic 3-support section with 2 initial conditions, 2 charges."""
    supports = [
        {
            "uuid": uuid,
            "number": uuid,
            "spanLength": length,
            "attachmentHeight": 30,
            "supportFootAltitude": 0,
            "chainLength": 3,
            "chainWeight": 100,
        }
        for uuid, length in zip(SUPPORT_UUIDS, [400, 350, None])
    ]
    rope = {
        "type": "rope",
        "vertDisplacement": 0,
        "anchoring": "with_chain",
        "lateralDistance": 0,
        "ropeLength": 1,
        "shiftingClampLength": None,
    }
    span_manip = {
        "uuid": "sm-1",
        "spanUuid": "sup-a",
        "chargeUuid": "ch-1",
        "referenceSupport": "LEFT",
        "cableManipType": "temporary_support",
        "cableManipMethod": "clamp",
        "distanceToRefSupport": 200,
        "longitudinalDistance": 10,
        "lateralDistance": 0,
        "altitude": 15,
        "anchoring": "with_sling",
        "slingLength": 1,
        "chainName": "x",
    }
    return {
        "uuid": "sec",
        "cable_name": "ASTER600",
        "supports": supports,
        "initial_conditions": [
            {
                "uuid": "ic-1",
                "name": "IC 1",
                "base_parameters": 1800,
                "base_temperature": 15,
            },
            {
                "uuid": "ic-2",
                "name": "IC 2",
                "base_parameters": 2000,
                "base_temperature": 20,
            },
        ],
        "charges": [
            {
                "uuid": "ch-1",
                "name": "Winter",
                "data": {
                    "climate": {
                        "windPressure": 0,
                        "cableTemperature": -5,
                        "symmetryType": "symmetric",
                        "iceThickness": 0,
                        "frontierSupportNumber": 1,
                        "iceThicknessBefore": 0,
                        "iceThicknessAfter": 0,
                    },
                    "spanLoads": [
                        {
                            "supportUuid": "unknown",
                            "loadPosition": 1,
                            "loadWeight": 9,
                            "type": "punctual",
                            "referenceSupport": "LEFT",
                        },
                        {
                            "supportUuid": "sup-b",
                            "loadPosition": 100,
                            "loadWeight": 50,
                            "type": "punctual",
                            "referenceSupport": "LEFT",
                        },
                    ],
                    "cableModifParams": [
                        {
                            "uuid": "cm-1",
                            "spanUuid": "sup-a",
                            "modificationType": "lengthening",
                            "modifiedLengthCable": 0.5,
                            "distanceSupportRef": 100,
                            "supportRef": "LEFT",
                        },
                        {"uuid": "cm-x", "spanUuid": "gone"},
                    ],
                    "supportManipParams": [
                        {
                            "uuid": "m-1",
                            "supportUuid": "sup-b",
                            "chargeUuid": "ch-1",
                            "manip1": rope,
                            "manip2": None,
                        },
                        {
                            "supportUuid": "sup-c",
                            "chargeUuid": "ch-2",
                            "manip1": rope,
                            "manip2": None,
                        },
                    ],
                    "spanManipParams": [],
                },
            },
            {"uuid": "ch-2", "name": "Summer", "data": {}},
        ],
        "cable_modifications": [
            {
                "uuid": "cm-2",
                "spanUuid": "sup-a",
                "modificationType": "shortening",
                "modifiedLengthCable": 0.3,
                "distanceSupportRef": 100,
                "supportRef": "LEFT",
            },
            {
                "uuid": "cm-3",
                "spanUuid": "sup-b",
                "modificationType": "shortening",
                "modifiedLengthCable": 0.2,
                "distanceSupportRef": 100,
                "supportRef": "LEFT",
            },
        ],
        "cable_support_manipulations": [
            {
                "supportUuid": "sup-b",
                "chargeUuid": "ch-1",
                "manip1": {**rope, "ropeLength": 99},
                "manip2": None,
            },
            {
                "supportUuid": "sup-a",
                "chargeUuid": "ch-1",
                "manip1": rope,
                "manip2": None,
            },
        ],
        "cable_span_manipulations": [
            span_manip,
            {**span_manip, "uuid": "sm-2", "spanUuid": "sup-c"},
            {**span_manip, "uuid": "sm-3", "chargeUuid": "ch-2"},
        ],
        "obstacles": [
            {
                "uuid": "obs-1",
                "supportUuid": "sup-b",
                "name": "building",
                "type": "accessible_building",
                "altitudeType": "absolute",
                "lateralDistanceType": "SPAN_AXIS",
                "referenceSupport": "LEFT",
                "positions": [{"x": 100, "y": 10, "z": 20}],
            }
        ],
        "floors": [
            {
                "uuid": "fl-1",
                "supportUuid": "sup-a",
                "referenceSupport": "LEFT",
                "points": [
                    {"distanceToRefSupport": 50, "altitude": 5},
                    {"distanceToRefSupport": 150, "altitude": 8},
                    {"distanceToRefSupport": 250, "altitude": 8},
                ],
            }
        ],
    }


def study_import(cable: dict | None = None, section: dict | None = None):
    return import_stsec(
        envelope(study_section() if section is None else section), cable
    )


def test_import_stsec_converts_conditions():
    section_import = study_import()

    assert [
        (c.uuid, c.name, c.sagging_parameter, c.sagging_temperature)
        for c in section_import.sagging_conditions
    ] == [("ic-1", "IC 1", 1800, 15), ("ic-2", "IC 2", 2000, 20)]
    assert [(c.uuid, c.name) for c in section_import.loads_conditions] == [
        ("ch-1", "Winter"),
        ("ch-2", "Summer"),
    ]
    assert section_import.cable is None


def test_loads_condition_span_loads_ordered_by_support():
    winter = study_import().loads_conditions[0]

    assert [load["loadWeight"] for load in winter.span_loads] == [0, 50, 0]
    assert winter.span_loads[0]["type"] == "punctual"


def test_loads_condition_manipulations_merge(caplog):
    with caplog.at_level("WARNING"):
        winter = study_import().loads_conditions[0]
    manips = winter.manipulations

    cable_modifs = manips["cableModifParams"]
    assert [
        (m["spanIndex"], m["modifiedLengthCable"]) for m in cable_modifs
    ] == [
        (0, 0.5),
        (1, 0.2),
    ]
    assert all("uuid" not in m and "spanUuid" not in m for m in cable_modifs)
    # charge manip wins over the section one for the same support; the
    # manipulation of another charge is ignored
    assert [
        (m["supportIndex"], m["manip1"]["ropeLength"])
        for m in manips["supportManipParams"]
    ] == [(1, 1), (0, 1)]
    # last-support span manip and other charge's one are skipped
    assert [m["spanIndex"] for m in manips["spanManipParams"]] == [0]
    assert "chargeUuid" not in manips["spanManipParams"][0]
    assert "chainName" not in manips["spanManipParams"][0]
    assert "unknown support gone" in caplog.text


def test_loads_condition_null_charge_span_manip_belongs_to_each_charge():
    section = study_section()
    section["cable_span_manipulations"] = [
        {**section["cable_span_manipulations"][0], "chargeUuid": None}
    ]

    summer = study_import(section=section).loads_conditions[1]

    assert [
        m["spanIndex"] for m in summer.manipulations["spanManipParams"]
    ] == [0]


def test_generate_study_uses_chosen_sagging_condition(cable_AM600):
    study = study_import(cable_AM600).generate_study("IC 2")

    data = study.balance_engine.section_array.data
    assert data["sagging_parameter"].iloc[0] == 2000
    assert data["sagging_temperature"].iloc[0] == 20
    assert not np.any(study.balance_engine.span_loads.load_mass)
    assert not study.manipulation.has_virtual_support


def test_generate_study_applies_loads_condition(cable_AM600):
    section_import = study_import(cable_AM600)
    base = section_import.generate_study("IC 1")

    study = section_import.generate_study("IC 1", "Winter")

    load_mass = study.balance_engine.span_loads.load_mass
    assert load_mass.sum() > 0
    assert study.manipulation.has_virtual_support
    assert len(study.balance_engine.L_ref) == (
        len(base.balance_engine.L_ref) + 1
    )


def test_generate_study_applies_cable_lengthening(cable_AM600):
    section = study_section()
    section["cable_span_manipulations"] = []
    section_import = study_import(cable_AM600, section)
    base = section_import.generate_study("IC 1", "Summer")

    study = section_import.generate_study("IC 1", "Winter")

    assert study.balance_engine.L_ref[0] != base.balance_engine.L_ref[0]


def test_generate_study_without_manipulations_nor_loads(cable_AM600):
    section = study_section()
    for key in (
        "cable_modifications",
        "cable_support_manipulations",
        "cable_span_manipulations",
    ):
        section[key] = []

    study = study_import(cable_AM600, section).generate_study("IC 1", "Summer")

    assert not np.any(study.balance_engine.span_loads.load_mass)
    assert not study.manipulation.has_virtual_support


@pytest.mark.parametrize(
    ("sagging", "loads"),
    [("nope", None), ("IC 1", "nope"), ("IC 1", "")],
)
def test_generate_study_rejects_unknown_label(cable_AM600, sagging, loads):
    with pytest.raises(StsecImportError, match="available"):
        study_import(cable_AM600).generate_study(sagging, loads)


def test_generate_study_rejects_duplicated_label(cable_AM600):
    section = study_section()
    section["initial_conditions"][1]["name"] = "IC 1"

    with pytest.raises(StsecImportError, match="Several"):
        study_import(cable_AM600, section).generate_study("IC 1")


def test_generate_study_requires_cable():
    with pytest.raises(StsecImportError, match="cable"):
        study_import().generate_study("IC 1")


def test_generate_study_requires_sagging_values(cable_AM600):
    section = study_section()
    section["initial_conditions"][0]["base_parameters"] = None

    with pytest.raises(StsecImportError, match="sagging"):
        study_import(cable_AM600, section).generate_study("IC 1")


def obstacle_points(study) -> dict:
    return study.position_engine.get_group_points().obstacles.dict_coords()


def test_generate_study_registers_obstacles_and_floors(cable_AM600):
    study = study_import(cable_AM600).generate_study("IC 1")

    points = obstacle_points(study)
    assert set(points) == {"obs-1", "fl-1"}
    assert len(points["obs-1"]) == 1
    assert len(points["fl-1"]) == 3


@pytest.mark.parametrize(
    ("sagging", "loads"),
    [
        ("IC 1", None),
        ("IC 2", None),
        ("IC 1", "Winter"),
        ("IC 2", "Winter"),
    ],
)
def test_generate_study_sagging_and_loads_combinations(
    cable_AM600, sagging, loads
):
    section_import = study_import(cable_AM600)

    study = section_import.generate_study(sagging, loads)

    expected = {"IC 1": 1800, "IC 2": 2000}[sagging]
    assert (
        study.balance_engine.section_array.data["sagging_parameter"].iloc[0]
        == expected
    )
    assert np.any(study.balance_engine.span_loads.load_mass) == (
        loads == "Winter"
    )
    assert set(obstacle_points(study)) == {"obs-1", "fl-1"}
