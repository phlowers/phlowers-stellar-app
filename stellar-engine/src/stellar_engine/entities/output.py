# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0


import logging

import numpy as np
from mechaphlowers import SectionStudy, units
from mechaphlowers.core.geometry.distances import DistanceResult
from mechaphlowers.core.geometry.points import Points, SparsePoints
from mechaphlowers.utils import ArrayTools

from stellar_engine.entities.errors import GeneratedPointsNoneError
from stellar_engine.utils import get_section_middle_span

logger = logging.getLogger("stellar_engine")


def to_serializable(obj):
    """Recursively convert numpy types and custom objects to JSON-serializable Python types."""
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    elif isinstance(obj, DistanceResult):
        return {
            "point_base": obj.point_base.tolist(),
            "point_target": obj.point_target.tolist(),
            "distance_3d": float(obj.distance_3d),
            "distance_projection_u": float(obj.signed_distance_projection_u),
            "distance_projection_v": float(obj.signed_distance_projection_v),
            "u_plane": obj.u_plane.tolist(),
            "v_plane": obj.v_plane.tolist(),
        }
    elif isinstance(obj, dict):
        return {
            int(k) if hasattr(k, 'item') else k: to_serializable(v)
            for k, v in obj.items()
        }
    elif isinstance(obj, list):
        return [to_serializable(item) for item in obj]
    elif hasattr(obj, 'item'):
        return obj.item()
    return obj


def get_coordinates(
    study: SectionStudy,
    project: bool = False,
    start_support: int = 0,
    end_support: int = 0,
):
    base_group_points = study.position_engine.get_group_points()
    # maybe split this in other functions
    # -------function 1: project and invert axis-----------
    middle_span = get_section_middle_span(start_support, end_support)

    if project:
        projected_group_points = base_group_points.change_frame(
            frame_index=middle_span
        )
    else:
        projected_group_points = base_group_points
    all_points_dict = projected_group_points.all_points_virtual_separated()
    span, supports, insulators = (
        all_points_dict["spans"],
        all_points_dict["supports"],
        all_points_dict["insulators"],
    )
    obstacles = projected_group_points.obstacles
    distances = projected_group_points.distances
    additional_points = projected_group_points.additional_points

    virtual_supports = (
        all_points_dict["virtual_supports"]
        if "virtual_supports" in all_points_dict
        else None
    )
    virtual_insulators = (
        all_points_dict["virtual_insulators"]
        if "virtual_insulators" in all_points_dict
        else None
    )
    # virtual_supports[k] belongs to the k-th sorted span index (span indexes
    # before the virtual supports are inserted)
    virtual_supports_span_indices = (
        sorted(projected_group_points.virtual_supports_list)
        if virtual_supports is not None
        else None
    )

    # -------function 2: get data-----------
    vtl_under_chain = list(
        study.balance_engine.balance_model.vhl_under_chain().vhl
    )
    vtl_under_console = list(
        study.balance_engine.balance_model.vhl_under_console().vhl
    )

    loads_coords = _key_loads_by_span(
        study,
        study.position_engine.get_loads_coords_group_points(
            project=project, frame_index=middle_span
        ),
        n_spans=study.supports_number()
        - 1
        - len(virtual_supports_span_indices or []),
    )

    line_angle_rad = (
        study.balance_engine.section_array.data.line_angle.to_numpy()
    )
    tension_max, _ = study.balance_engine.span_model.tensions_sup_inf()
    utilization_rate = study.balance_engine.cable_array.utilization_rate(
        tension_max
    )
    logger.debug("utilization rate: %s", utilization_rate)

    result = get_exchange_studio(
        study,
        span,
        supports,
        insulators,
        obstacles,
        distances,
        virtual_supports,
        virtual_insulators,
        vtl_under_chain,
        vtl_under_console,
        loads_coords,
        line_angle_rad,
        utilization_rate,
    )

    result["coords"]["virtual_supports_span_indices"] = (
        virtual_supports_span_indices
    )
    # Build structured obstacles and distances for the frontend renderer
    result["obstacles_formatted"] = format_sparse_points_for_plot(obstacles)
    result["distances_formatted"] = format_distances_for_plot(distances)
    result["distanceMeasuringPoints"] = format_sparse_points_for_plot(
        additional_points
    )
    return result


def _key_loads_by_span(
    study: SectionStudy, engine_loads_coords: dict, n_spans: int
) -> dict:
    """Key the load coordinates by span index before manipulation, as the studio reads them.

    The position engine keys them by balance engine span, shifted by every virtual support inserted before. A span
    split by a virtual support has no load: mechaphlowers drops it.
    """
    loads_coords = {}
    for span_index in range(n_spans):
        engine_span_index = (
            study.manipulation.span_index_after_virtual_support(span_index)
        )
        if engine_span_index in engine_loads_coords:
            loads_coords[span_index] = engine_loads_coords[engine_span_index]
    return loads_coords


def format_sparse_points_for_plot(sparse_points):
    """Convert SparsePoints dict_coords to frontend array format: [{ uuid, points }]."""
    if sparse_points is None:
        return []
    return [
        {"uuid": key, "points": value.tolist()}
        for key, value in sparse_points.dict_coords().items()
    ]


def format_distances_for_plot(distances):
    """Convert dict[str, dict[int, DistanceResult]] to frontend Distance[] format with virtual points.

    GroupPoints.distances has the structure: {obstacle_name: {point_index: DistanceResult}}.
    This function transforms it to the frontend format:
    [{ obstacleUuid, points: [{ pointIndex, linePoint, virtualPointHorizontal, ... }] }]
    """
    if not distances:
        return []
    result = []
    for obstacle_name, point_distances in distances.items():
        points = []
        for point_index, dist_result in point_distances.items():
            try:
                u_proj, v_proj = dist_result.projection_points(
                    dist_result.point_base
                )
                points.append(
                    {
                        "pointIndex": int(point_index),
                        "linePoint": dist_result.point_target.tolist(),
                        "virtualPointHorizontal": u_proj.tolist(),
                        "virtualPointVertical": v_proj.tolist(),
                        "distanceDiagonal": dist_result.distance_3d,
                        "distanceHorizontal": dist_result.distance_projection_u,
                        "distanceVertical": dist_result.distance_projection_v,
                        # Signed variant, read by floors only: v_plane always points up, so this
                        # is cable_z - point_z, negative when the cable passes below the floor.
                        # Obstacles keep the non-negative "distanceVertical" above.
                        "signedDistanceVertical": dist_result.signed_distance_projection_v,
                    }
                )
            except (ValueError, AttributeError) as e:
                logger.error(
                    "Error formatting distance for obstacle %s point %s: %s",
                    obstacle_name,
                    point_index,
                    e,
                )
        if points:
            result.append(
                {
                    "obstacleUuid": obstacle_name,
                    "points": points,
                }
            )
    return result


def get_exchange_studio(
    study: SectionStudy,
    span: Points | None,
    supports: Points | None,
    insulators: Points | None,
    obstacles: SparsePoints | None,
    distances: dict | None,
    virtual_supports: Points | None,
    virtual_insulators: Points | None,
    vtl_under_chain: list,
    vtl_under_console: list,
    loads_coords: dict,
    line_angle_rad: np.ndarray,
    utilization_rate: np.ndarray,
):
    if span is None:
        raise GeneratedPointsNoneError(
            "Span data is None. Cannot proceed with coordinate extraction."
        )
    if supports is None:
        raise GeneratedPointsNoneError(
            "Supports data is None. Cannot proceed with coordinate extraction."
        )
    if insulators is None:
        raise GeneratedPointsNoneError(
            "Insulators data is None. Cannot proceed with coordinate extraction."
        )
    if obstacles is None:
        logger.debug(
            "Obstacles data is None. Proceeding without obstacle coordinates."
        )
    if distances is None:
        logger.debug(
            "Distances data is None. Proceeding without distance coordinates."
        )
    if virtual_supports is None:
        logger.debug(
            "virtual_supports data is None. Proceeding without virtual supports."
        )
    if virtual_insulators is None:
        logger.debug(
            "virtual_insulators data is None. Proceeding without virtual insulators."
        )

    result = {
        "coords": {
            "spans": to_serializable(span.coords),
            "supports": to_serializable(supports.coords),
            "insulators": to_serializable(insulators.coords),
            "obstacles": to_serializable(obstacles.dict_coords())
            if obstacles is not None
            else None,
            "distances": to_serializable(distances)
            if distances is not None
            else None,
            "virtual_supports": to_serializable(virtual_supports.coords)
            if virtual_supports is not None
            else None,
            "virtual_insulators": to_serializable(virtual_insulators.coords)
            if virtual_insulators is not None
            else None,
            "loads": to_serializable(loads_coords),
        },
        "output_parameters": {
            "line_angle": units(line_angle_rad, "rad").to("grad").m.tolist(),
            "vtl_under_chain": [v.value().tolist() for v in vtl_under_chain],
            "vtl_under_console": [
                v.value().tolist() for v in vtl_under_console
            ],
            "r_under_chain": study.balance_engine.balance_model.vhl_under_chain()
            .R.value()
            .tolist(),
            "r_under_console": study.balance_engine.balance_model.vhl_under_console()
            .R.value()
            .tolist(),
            "ground_altitude": study.balance_engine.section_array.data.ground_altitude.tolist(),
            "displacement": study.balance_engine.get_displacement().T.tolist(),
            "load_angle": study.balance_engine.cable_loads.load_angle.tolist(),
            "span_length": study.balance_engine.section_array.data.span_length.tolist(),
            "loads_coords": to_serializable(loads_coords),
            "utilization_rate": ArrayTools.decr(utilization_rate.tolist()),
        },
    }
    result_spans = study.balance_engine.get_data_spans()
    result["output_parameters"].update(result_spans)
    return result
