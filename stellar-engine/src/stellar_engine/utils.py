# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import copy
import json
import logging
import math
import uuid
from dataclasses import dataclass, field
from functools import wraps
from pathlib import Path
from typing import Any

from mechaphlowers import SectionArray, SectionStudy

STELLAR_SECTION_FORMAT = "stellar-section"
STELLAR_SECTION_VERSION = 2
SECTION_CRS_VALUES = ("LAMBERT93", "WGS84")

# Support defaults of the TypeScript ``createEmptySupport``.
EMPTY_SUPPORT: dict[str, Any] = {
    "number": None,
    "name": None,
    "spanLength": None,
    "spanAngle": 0,
    "attachmentSet": None,
    "attachmentHeight": None,
    "heightBelowConsole": None,
    "towerModel": None,
    "cableType": None,
    "armLength": 0,
    "chainName": None,
    "chainLength": 0,
    "chainWeight": 0,
    "chainV": False,
    "counterWeight": 0,
    "supportFootAltitude": None,
    "attachmentPosition": None,
    "chainSurface": 0,
    "spanAzimut": None,
    "footLongitude": None,
    "footLatitude": None,
}

# Section defaults of the TypeScript ``createEmptySection`` (without the
# generated fields: uuid, supports, dates).
EMPTY_SECTION: dict[str, Any] = {
    "uuid": "",
    "name": "",
    "type": "phase",
    "electric_phase_number": 0,
    "cables_amount": 1,
    "cable_name": None,
    "regional_team_id": None,
    "maintenance_team_id": None,
    "maintenance_center_id": None,
    "supports": [],
    "obstacles": [],
    "floors": [],
    "internal_id": "",
    "short_name": "",
    "created_at": None,
    "updated_at": None,
    "internal_catalog_id": "",
    "cable_short_name": "",
    "optical_fibers_amount": 0,
    "spans_amount": 0,
    "begin_span_name": "",
    "last_span_name": "",
    "first_support_number": 0,
    "last_support_number": 0,
    "first_attachment_set": "",
    "last_attachment_set": "",
    "link_idr": None,
    "link_adr": None,
    "lit_idr": None,
    "lit_adr": None,
    "branch_adr": None,
    "branch_idr": None,
    "voltage_idr": None,
    "voltage_adr": None,
    "cm_designation": None,
    "gmr_designation": None,
    "eel_designation": None,
    "comment": None,
    "supports_comment": None,
    "initial_conditions": [],
    "selected_initial_condition_uuid": None,
    "charges": [],
    "selected_charge_uuid": None,
    "field_measures": [],
    "selected_field_measure_uuid": None,
    "vtl_and_guying": None,
    "cable_modifications": [],
    "selected_cable_modification_uuid": None,
    "cable_span_manipulations": [],
    "selected_cable_span_manipulation_uuid": None,
    "cable_support_manipulations": [],
    "selected_cable_support_manipulation_uuid": None,
    "start_azimuth": None,
    "position_error_meters": None,
    "data_version": STELLAR_SECTION_VERSION,
}


class StsecImportError(ValueError):
    """The ``.stsec`` content is not a valid Stellar section file."""


logger = logging.getLogger(__name__)

ZERO_SPAN_LOAD: dict[str, Any] = {
    "loadPosition": 0,
    "loadWeight": 0,
    "type": "punctual",
    "referenceSupport": "LEFT",
}
_MANIP_DROPPED_KEYS = ("uuid", "spanUuid", "supportUuid", "chargeUuid")


@dataclass
class SaggingCondition:
    """Initial condition (``section["initial_conditions"]`` entry).

    Attributes:
        uuid: Identifier of the initial condition.
        name: Label, used to select it in ``StsecImport.generate_study``.
        sagging_parameter: Sagging parameter in m (``base_parameters``).
        sagging_temperature: Sagging temperature in °C
            (``base_temperature``).
    """

    uuid: str
    name: str
    sagging_parameter: float | None
    sagging_temperature: float | None


@dataclass
class LoadsCondition:
    """Load case (``section["charges"]`` entry), ready for the engine.

    Attributes:
        uuid: Identifier of the load case.
        name: Label, used to select it in ``StsecImport.generate_study``.
        climate: Climate of the load case (``ClimateCharge`` format), or
            ``None``.
        span_loads: One load per support, in support order; supports
            without a saved load get a zero load.
        manipulations: Input of ``core.manipulations.apply_manipulations``
            (``cableModifParams``, ``supportManipParams``,
            ``spanManipParams``), indices being positions in
            ``section["supports"]``.
    """

    uuid: str
    name: str
    climate: dict[str, Any] | None
    span_loads: list[dict[str, Any]]
    manipulations: dict[str, list[dict[str, Any]]]


@dataclass
class StsecImport:
    """Content of a ``.stsec`` file, as read by ``import_stsec``.

    Attributes:
        section: Section, merged onto the defaults of an empty section.
        coordinates: Optional validated ``coordinates`` block.
        sagging_conditions: One entry per initial condition of the file.
        loads_conditions: One entry per load case (charge) of the file.
        cable: Catalog cable (the file only stores ``cable_name``); needed
            by ``generate_study``.
    """

    section: dict[str, Any]
    coordinates: dict[str, Any] | None = None
    sagging_conditions: list[SaggingCondition] = field(default_factory=list)
    loads_conditions: list[LoadsCondition] = field(default_factory=list)
    cable: dict[str, Any] | None = None

    def generate_study(
        self, sagging_condition: str, loads_condition: str | None = None
    ) -> SectionStudy:
        """Build a mechaphlowers ``SectionStudy`` (debug helper only).

        Not used by the browser worker. Usage:
        ``import_stsec(path, cable).generate_study("IC 1", "Winter")``.
        The conditions are selected by label (``name``), not by the
        ``selected_*_uuid`` fields of the file. The call order is the one of
        the worker: adjustment, initial state, then manipulations, span
        loads and climate of the load case, then obstacles. Floors are
        registered as obstacles after the section obstacles; floors without
        points are skipped.

        Args:
            sagging_condition: Label of the initial condition.
            loads_condition: Label of the load case; ``None`` keeps the
                initial state.

        Raises:
            StsecImportError: If ``cable`` is missing, a label matches no
                or several conditions, or the initial condition has no
                sagging parameter / temperature. Engine errors propagate.
        """
        # core.loads imports make_debug_log from this module: import late
        from stellar_engine.core.loads import apply_span_loads
        from stellar_engine.core.manipulations import apply_manipulations
        from stellar_engine.core.study import (
            apply_climate_to_engine,
            build_cable_array,
            build_supports_dataframe,
        )
        from stellar_engine.entities.inputs import Cable
        from stellar_engine.plot import obstacles as obst

        if self.cable is None:
            raise StsecImportError("A cable is required to generate a study.")
        sagging = _find_by_name(
            self.sagging_conditions, sagging_condition, "sagging condition"
        )
        loads = (
            None
            if loads_condition is None
            else _find_by_name(
                self.loads_conditions, loads_condition, "loads condition"
            )
        )
        sagging_parameter = sagging.sagging_parameter
        sagging_temperature = sagging.sagging_temperature
        if sagging_parameter is None or sagging_temperature is None:
            raise StsecImportError(
                f"The sagging condition {sagging.name!r} has no sagging "
                "parameter or temperature."
            )

        section_array = SectionArray(
            build_supports_dataframe(self.section),
            sagging_parameter=sagging_parameter,
            sagging_temperature=sagging_temperature,
            bundle_number=self.section["cables_amount"],
        )
        section_array.angle_direction = "clockwise"
        study = SectionStudy(
            cable_array=build_cable_array(Cable(**self.cable)),
            section_array=section_array,
        )
        study.solve_adjustment()
        study.solve_change_state(
            new_temperature=sagging_temperature,
            wind_pressure=0,
            ice_thickness=0,
            wind_direction="clockwise",
        )

        if loads is not None:
            if any(loads.manipulations.values()):
                apply_manipulations(loads.manipulations, study)
            if any(load["loadWeight"] for load in loads.span_loads):
                apply_span_loads(study, loads.span_loads)
            if loads.climate:
                apply_climate_to_engine(
                    study, loads.climate, len(study.balance_engine)
                )
            else:
                study.solve_change_state(
                    new_temperature=sagging_temperature,
                    wind_direction="clockwise",
                )

        supports_uuid = [s["uuid"] for s in self.section["supports"]]
        obstacles = [
            {
                "supportIndex": supports_uuid.index(o["supportUuid"]),
                **o,
            }
            if "supportIndex" not in o
            and o.get("supportUuid") in supports_uuid
            else o
            for o in self.section["obstacles"]
        ]
        # Floors are registered as obstacles, as the browser worker does.
        obstacles += [
            _floor_to_obstacle(floor, supports_uuid)
            for floor in self.section["floors"]
            if floor.get("points")
        ]
        if obstacles:
            obst.add_bulk_obstacles(
                inputs={"obstacles": obstacles}, study=study
            )
        return study


def _floor_to_obstacle(
    floor: dict[str, Any], supports_uuid: list[str]
) -> dict:
    """Map a stsec floor to the obstacle payload of the engine (debug helper).

    Mirrors ``mapFloorToObstacle`` of the TypeScript app: each point sits on the
    span axis at its distance to the reference support (``x``) and its altitude
    (``z``). The floor keeps its own uuid.
    """
    support_uuid = floor.get("supportUuid")
    return {
        "uuid": floor["uuid"],
        "supportUuid": support_uuid,
        "supportIndex": (
            supports_uuid.index(support_uuid)
            if support_uuid in supports_uuid
            else -1
        ),
        "name": f"Floor {floor['uuid'][:8]}",
        "type": "floor",
        "altitudeType": "absolute",
        "referenceSupport": floor.get("referenceSupport"),
        "lateralDistanceType": "SPAN_AXIS",
        "positions": [
            {
                "x": point["distanceToRefSupport"],
                "y": 0,
                "z": point["altitude"],
            }
            for point in floor["points"]
        ],
    }


def _find_by_name(items: list, name: str, kind: str):
    """Single item whose ``name`` is ``name``.

    Raises:
        StsecImportError: If none or several items match; the message
            lists the available labels.
    """
    matches = [item for item in items if item.name == name]
    if len(matches) != 1:
        available = [item.name for item in items]
        problem = "No" if not matches else "Several"
        raise StsecImportError(
            f"{problem} {kind} labelled {name!r}; available: {available}."
        )
    return matches[0]


def get_section_middle_span(start_support: int, end_support: int):
    return (start_support + end_support) // 2


def make_debug_log(log: logging.Logger, prefix: str = ""):
    """Create a debug_log decorator bound to a specific logger and prefix."""
    tag = f"[{prefix}] " if prefix else ""

    def debug_log(func):
        @wraps(func)
        def wrapper(*args, **kwargs):
            func_name = func.__name__
            log.debug(f">>{tag}| {func_name} triggered")
            result = func(*args, **kwargs)
            log.debug(f">>{tag}| {func_name} completed")
            return result

        return wrapper

    return debug_log


def _is_plain_object(value: object) -> bool:
    return isinstance(value, dict)


def _is_coordinate_array(value: object, supports_count: int) -> bool:
    return (
        isinstance(value, list)
        and len(value) == supports_count
        and all(
            item is None
            or (
                isinstance(item, (int, float))
                and not isinstance(item, bool)
                and math.isfinite(item)
            )
            for item in value
        )
    )


def _parse_envelope_coordinates(
    raw: object, supports_count: int
) -> dict[str, Any] | None:
    """Validate the optional ``coordinates`` block of an envelope.

    Raises:
        StsecImportError: If the block is present but malformed.
    """
    if raw is None:
        return None
    if (
        not isinstance(raw, dict)
        or raw.get("crs") not in SECTION_CRS_VALUES
        or not _is_coordinate_array(raw.get("x"), supports_count)
        or not _is_coordinate_array(raw.get("y"), supports_count)
    ):
        raise StsecImportError("Invalid coordinates block.")
    return {"crs": raw["crs"], "x": raw["x"], "y": raw["y"]}


def _map_raw_supports(raw_supports: object) -> list[dict[str, Any]]:
    if not isinstance(raw_supports, list):
        return []
    return [
        {"uuid": str(uuid.uuid4()), **EMPTY_SUPPORT, **support}
        for support in raw_supports
        if _is_plain_object(support)
    ]


def _map_raw_plain_objects(raw_items: object) -> list[Any]:
    """Keep the plain objects of a list; any other value gives an empty list."""
    if not isinstance(raw_items, list):
        return []
    return [item for item in raw_items if _is_plain_object(item)]


def _map_raw_section(raw: dict[str, Any]) -> dict[str, Any]:
    """Merge a raw section onto the defaults so missing fields are filled.

    The defaults are deep-copied so the lists they hold are never shared
    between imported sections.
    """
    raw_uuid = raw.get("uuid")
    section_uuid = (
        raw_uuid.strip() if isinstance(raw_uuid, str) else ""
    ) or str(uuid.uuid4())
    return {
        **copy.deepcopy(EMPTY_SECTION),
        **raw,
        "uuid": section_uuid,
        "supports": _map_raw_supports(raw.get("supports")),
        "field_measures": _map_raw_plain_objects(raw.get("field_measures")),
        "obstacles": _map_raw_plain_objects(raw.get("obstacles")),
        "floors": _map_raw_plain_objects(raw.get("floors")),
        "initial_conditions": _map_raw_plain_objects(
            raw.get("initial_conditions")
        ),
        "charges": _map_raw_plain_objects(raw.get("charges")),
        "cable_modifications": _map_raw_plain_objects(
            raw.get("cable_modifications")
        ),
        "cable_span_manipulations": _map_raw_plain_objects(
            raw.get("cable_span_manipulations")
        ),
        "cable_support_manipulations": _map_raw_plain_objects(
            raw.get("cable_support_manipulations")
        ),
        "data_version": STELLAR_SECTION_VERSION,
    }


def _to_sagging_condition(condition: dict[str, Any]) -> SaggingCondition:
    return SaggingCondition(
        uuid=condition.get("uuid", ""),
        name=condition.get("name", ""),
        sagging_parameter=condition.get("base_parameters"),
        sagging_temperature=condition.get("base_temperature"),
    )


def _order_span_loads(
    span_loads: list[dict[str, Any]], supports: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """One load per support, in support order; unknown supports dropped."""
    by_support = {load.get("supportUuid"): load for load in span_loads}
    return [
        by_support.get(support["uuid"], {**ZERO_SPAN_LOAD})
        for support in supports
    ]


def _manip_inputs(
    manip: dict[str, Any], index_key: str, index: int
) -> dict[str, Any]:
    kept = {
        key: value
        for key, value in manip.items()
        if key not in (*_MANIP_DROPPED_KEYS, "chainName")
        or (key == "chainName" and index_key == "supportIndex")
    }
    return {**kept, index_key: index}


def _resolve_manipulations(
    charge_uuid: str, data: dict[str, Any], section: dict[str, Any]
) -> dict[str, list[dict[str, Any]]]:
    """Merge the manipulations of a charge like ``initTemporaryLoadData``.

    The ones saved with the charge win over the section records of the same
    span / support. Unknown uuids and span manipulations on the last support
    are skipped with a warning.
    """
    supports = [support["uuid"] for support in section["supports"]]
    span_count = len(supports) - 1

    def index_of(item_uuid: str | None, what: str) -> int | None:
        if item_uuid in supports:
            return supports.index(item_uuid)
        logger.warning("Skipped %s: unknown support %s", what, item_uuid)
        return None

    charge_cable = data.get("cableModifParams") or []
    cable_modifs = [
        *charge_cable,
        *(
            modif
            for modif in section["cable_modifications"]
            if not any(
                p.get("spanUuid") == modif.get("spanUuid")
                for p in charge_cable
            )
        ),
    ]

    charge_support = [
        m
        for m in data.get("supportManipParams") or []
        if m.get("chargeUuid") == charge_uuid
    ]
    support_manips = [
        *charge_support,
        *(
            m
            for m in section["cable_support_manipulations"]
            if m.get("chargeUuid") == charge_uuid
            and not any(
                c.get("supportUuid") == m.get("supportUuid")
                for c in charge_support
            )
        ),
    ]

    charge_span = [
        m
        for m in data.get("spanManipParams") or []
        if m.get("chargeUuid") == charge_uuid
    ]
    span_manips = [
        *charge_span,
        *(
            m
            for m in section["cable_span_manipulations"]
            if (m.get("chargeUuid") or charge_uuid) == charge_uuid
            and not any(
                c.get("spanUuid") == m.get("spanUuid") for c in charge_span
            )
        ),
    ]

    result: dict[str, list[dict[str, Any]]] = {
        "cableModifParams": [],
        "supportManipParams": [],
        "spanManipParams": [],
    }
    for modif in cable_modifs:
        index = index_of(modif.get("spanUuid"), "cable modification")
        if index is not None and index < span_count:
            result["cableModifParams"].append(
                _manip_inputs(modif, "spanIndex", index)
            )
    for manip in support_manips:
        index = index_of(manip.get("supportUuid"), "support manipulation")
        if index is not None:
            result["supportManipParams"].append(
                _manip_inputs(manip, "supportIndex", index)
            )
    for manip in span_manips:
        index = index_of(manip.get("spanUuid"), "span manipulation")
        if index is not None and index < span_count:
            result["spanManipParams"].append(
                _manip_inputs(manip, "spanIndex", index)
            )
    return result


def _to_loads_condition(
    charge: dict[str, Any], section: dict[str, Any]
) -> LoadsCondition:
    data = charge.get("data") or {}
    charge_uuid = charge.get("uuid", "")
    return LoadsCondition(
        uuid=charge_uuid,
        name=charge.get("name", ""),
        climate=data.get("climate"),
        span_loads=_order_span_loads(
            data.get("spanLoads") or [], section["supports"]
        ),
        manipulations=_resolve_manipulations(charge_uuid, data, section),
    )


def import_stsec(
    source: str | Path | dict[str, Any], cable: dict[str, Any] | None = None
) -> StsecImport:
    """Read a version 2 Stellar section file (``.stsec``).

    Python counterpart of the TypeScript ``StellarJsonAdapter``: it accepts
    only the latest versioned envelope
    ``{format, version, section, coordinates?}``. The section is merged onto
    the defaults of an empty section and its supports onto the defaults of an
    empty support.

    Args:
        source: Path of the file, JSON text, or already parsed JSON.
        cable: Catalog cable (``Cable`` fields), kept on the result for
            ``StsecImport.generate_study``; the file only stores its name.

    Every initial condition and charge of the section is also converted into
    a ``SaggingCondition`` / ``LoadsCondition`` (see ``generate_study``).

    Raises:
        StsecImportError: If the content is not a valid section file or its
            version is not supported.
    """
    json_content: Any = source
    if isinstance(source, Path) or (
        isinstance(source, str) and not source.lstrip().startswith("{")
    ):
        json_content = json.loads(Path(source).read_text(encoding="utf-8"))
    elif isinstance(source, str):
        json_content = json.loads(source)

    if not _is_plain_object(json_content):
        raise StsecImportError("The file is not a JSON object.")

    if json_content.get("format") != STELLAR_SECTION_FORMAT:
        raise StsecImportError("The file is not a Stellar section.")

    version = json_content.get("version")
    if (
        isinstance(version, bool)
        or not isinstance(version, int)
        or version != STELLAR_SECTION_VERSION
    ):
        raise StsecImportError(
            f"Unsupported version {version!r}; "
            f"expected: {STELLAR_SECTION_VERSION}."
        )

    raw_section = json_content.get("section")
    if not _is_plain_object(raw_section):
        raise StsecImportError("The envelope has no section object.")
    section = _map_raw_section(raw_section)
    coordinates = _parse_envelope_coordinates(
        json_content.get("coordinates"), len(section["supports"])
    )
    return StsecImport(
        section=section,
        coordinates=coordinates,
        sagging_conditions=[
            _to_sagging_condition(c) for c in section["initial_conditions"]
        ],
        loads_conditions=[
            _to_loads_condition(c, section) for c in section["charges"]
        ],
        cable=cable,
    )


def stsec_to_study_inputs(
    section_import: StsecImport, cable: dict[str, Any]
) -> dict[str, Any]:
    """Inputs of ``initialize_study`` for an imported section.

    The cable comes from the catalog (the file only stores its name).
    """
    section = section_import.section
    return {
        "section": section,
        "cable": cable,
        "obstacles": section["obstacles"],
    }
