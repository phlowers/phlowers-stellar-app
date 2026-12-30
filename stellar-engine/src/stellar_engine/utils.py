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
from dataclasses import dataclass
from functools import wraps
from pathlib import Path
from typing import Any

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


@dataclass
class StsecImport:
    """Content of a ``.stsec`` file, as read by ``import_stsec``."""

    section: dict[str, Any]
    coordinates: dict[str, Any] | None = None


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


def import_stsec(source: str | Path | dict[str, Any]) -> StsecImport:
    """Read a version 2 Stellar section file (``.stsec``).

    Python counterpart of the TypeScript ``StellarJsonAdapter``: it accepts
    only the latest versioned envelope
    ``{format, version, section, coordinates?}``. The section is merged onto
    the defaults of an empty section and its supports onto the defaults of an
    empty support.

    Args:
        source: Path of the file, JSON text, or already parsed JSON.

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
    return StsecImport(section=section, coordinates=coordinates)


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
