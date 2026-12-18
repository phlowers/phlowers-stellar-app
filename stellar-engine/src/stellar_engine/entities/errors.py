# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0
from mechaphlowers.entities.errors import ConvergenceError


class _Errors:
    NO_INITIAL_CONDITIONS = "No initial conditions provided"
    NO_INITIAL_CONDITION_SELECTED = "No initial condition selected"
    NO_SUPPORTS = "No supports data provided"

    @staticmethod
    def unsupported_symmetry_type(symmetry_type: str) -> str:
        return f"Unsupported symmetryType: {symmetry_type}. Expected 'dis_symmetric' or 'symmetric'"

    @staticmethod
    def cut_strands_layer_count_mismatch(
        input_count: int, layer_count: int
    ) -> str:
        return (
            f"Cut strands input has {input_count} layers, "
            f"but cable has {layer_count} layers"
        )

    @staticmethod
    def cut_strands_not_finite(layer_index: int) -> str:
        return f"Cut strands count must be finite at layer {layer_index + 1}"

    @staticmethod
    def cut_strands_not_integer(layer_index: int) -> str:
        return (
            f"Cut strands count must be an integer at layer {layer_index + 1}"
        )

    @staticmethod
    def cut_strands_negative(layer_index: int) -> str:
        return (
            f"Cut strands count cannot be negative at layer {layer_index + 1}"
        )

    @staticmethod
    def cut_strands_exceeds_layer(
        layer_index: int, cut_count: int, layer_total: int
    ) -> str:
        return (
            f"Cut strands count ({cut_count}) exceeds "
            f"number of strands ({layer_total}) in layer {layer_index + 1}"
        )

    @staticmethod
    def estimation_missing_input(key: str) -> str:
        return f"Missing estimation input: {key}"

    @staticmethod
    def estimation_not_finite(key: str) -> str:
        return f"Estimation input {key} must be a finite number"

    @staticmethod
    def estimation_invalid_index(key: str, value: float) -> str:
        return f"Estimation input {key} must be a non-negative integer, got {value}"

    @staticmethod
    def estimation_not_positive(
        key: str, value: float, allow_zero: bool = False
    ) -> str:
        constraint = "positive or zero" if allow_zero else "strictly positive"
        return f"Estimation input {key} must be {constraint}, got {value}"

    @staticmethod
    def estimation_load_position_out_of_span(
        key: str, value: float, span_length: float
    ) -> str:
        return (
            f"Estimation input {key} must be strictly between 0 and the span "
            f"length ({span_length}), got {value}: a load at a support is "
            f"ignored by the calculation"
        )

    @staticmethod
    def estimation_invalid_obstacle_point(point: object) -> str:
        return (
            f"Estimation input obstaclePoint must contain 3 finite "
            f"coordinates [x, y, z], got {point}"
        )

    @staticmethod
    def estimation_invalid_bounds(bounds: object) -> str:
        return (
            f"Estimation input bounds must be [lower, upper] with finite "
            f"values and lower < upper, got {bounds}"
        )

    @staticmethod
    def estimation_not_converged(
        variable: str, value: float, bounds: object
    ) -> str:
        return (
            f"{variable} estimation did not converge within bounds "
            f"{bounds} (last value: {value}): target is not reachable"
        )

    @staticmethod
    def estimation_target_beyond_bound(
        variable: str, side: str, bound: float
    ) -> str:
        return (
            f"{variable} estimation did not converge: the target needs a "
            f"value {'above' if side == 'upper' else 'below'} the {side} "
            f"bound {bound}"
        )

    @staticmethod
    def estimation_distance_not_computable(variable: str) -> str:
        return (
            f"{variable} estimation failed: distance to the obstacle "
            "cannot be computed at the search bounds"
        )

    @staticmethod
    def estimation_minimum_not_reached(variable: str, value: float) -> str:
        return (
            f"{variable} estimation did not converge: the distance to the "
            f"obstacle cannot be computed beyond {value}, before reaching "
            "its minimum"
        )


class NonLinearCableNotAvailable(NotImplementedError):
    """Raised when the cable is non-linear (polynomial).

    mechaphlowers has no deformation model for such cables yet; the class name
    is a ``PythonErrorCode`` on the frontend side.
    """


class GeneratedPointsNoneError(ValueError):
    """Raised when generated points (spans, supports, insulators, others) are None."""


class SupportOutOfRangeError(ValueError):
    """Raised when a support index is out of range for the number of spans."""


class ObstacleNotFoundError(ValueError):
    """Raised when an obstacle with a given UUID is not found in the study."""


class NightTimeError(ValueError):
    """Raised when input time is nighttime but computation requires to be during day time."""


class ConformityInputError(ValueError):
    """Raised when a conformity input is missing or invalid."""


class SelectorInputError(ValueError):
    """Raised when an invalid value comes out of a selector."""


class EstimationInputError(ValueError):
    """Raised when an estimation input is missing or invalid."""


class EstimationLoadPositionError(ValueError):
    """Raised when the load position of an estimation is not inside its span.

    mechaphlowers ignores a load at a support (position 0 or span length).
    """


class PepPointOutOfSpanError(ValueError):
    """Raised when a PEP measured point is not strictly inside the span.

    The class name is matched on the frontend (PythonErrorCode) to surface the
    error to the user.
    """


class PepPointNearSupportError(ValueError):
    """Raised when a PEP measured point is too close to a support.

    The point lies in the forbidden zone defined by
    `options.measure_uncertainty.pep.forbidden_zone_percentage`. The class name
    is matched on the frontend (PythonErrorCode).

    Note: if this setting is set to 0.0 (as in Stellar), this error is never raised.
    """


class PepParameterOutOfRangeError(ValueError):
    """Raised when a PEP parameter is outside the accepted range (RG.PEP.PAR-RES.1).

    The class name is matched on the frontend (PythonErrorCode).
    """


class EstimationNotConvergedError(ValueError):
    """Raised when an estimation has no result because the distance to the obstacle cannot be computed at its bounds."""


class EstimationNotConvergedWarning(UserWarning):
    """Warned when an estimation did not reach the target within its bounds.

    The closest value found is still returned.
    """


class EstimationTargetAboveBoundsWarning(EstimationNotConvergedWarning):
    """Warned when the target needs a value above the upper search bound."""


class EstimationTargetBelowBoundsWarning(EstimationNotConvergedWarning):
    """Warned when the target needs a value below the lower search bound."""


class EngineConfigWarning(UserWarning):
    """Warned when hidden engine options were overloaded.

    The class name is matched on the frontend (PythonErrorCode) to surface the
    warning to the user.
    """


class IstReductionConvergenceError(ConvergenceError):
    """Raised when a reduced intensity computation doesn't converge.

    For instance if the input max conductor temperature is too low and one of the input ambient temperatures too high.

    The class name is matched on the frontend (PythonErrorCode).
    """
