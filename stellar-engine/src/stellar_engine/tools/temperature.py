# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0


from datetime import datetime

import numpy as np
from mechaphlowers import BalanceEngine, ThermalEngine, units
from mechaphlowers.entities.errors import ConvergenceError

from stellar_engine.core.study import build_cable_array
from stellar_engine.entities.errors import NightTimeError
from stellar_engine.entities.inputs import (
    DiffuseAndBeamRadiationInputs,
    ReducedIntensityInputs,
    SkyCoverEstimationInputs,
    TemperatureCalculationInputs,
    WindAngleCalculationInputs,
)

DECIMAL_PRECISION = 1

DIRECTION_MAP = {
    'North': 0,
    'North-North-East': 22.5,
    'North-East': 45,
    'East-North-East': 67.5,
    'East': 90,
    'East-South-East': 112.5,
    'South-East': 135,
    'South-South-East': 157.5,
    'South': 180,
    'South-South-West': 202.5,
    'South-West': 225,
    'West-South-West': 247.5,
    'West': 270,
    'West-North-West': 292.5,
    'North-West': 315,
    'North-North-West': 337.5,
}

SKY_COVER_MAP = {
    "N0": 0,
    "N1": 1,
    "N2": 2,
    "N3": 3,
    "N4": 4,
    "N5": 5,
    "N6": 6,
    "N7": 7,
    "N8": 8,
}

REVERSED_SKY_COVER_MAP = {
    conver_int: cover_str for cover_str, conver_int in SKY_COVER_MAP.items()
}

UNIT_MAP = {"kmh": "km/h", "ms": "m/s"}


def _check_inputs_are_datetimes(date, time) -> None:
    error_messages = []
    if not isinstance(date, datetime):
        error_messages.append(
            f"`date` should be a datetime, found {type(date)} instead."
        )
    if not isinstance(time, datetime):
        error_messages.append(
            f"`time` should be a datetime, found {type(time)} instead."
        )
    if error_messages:
        error_message = "\n".join(error_messages)
        raise TypeError(error_message)


def _check_sky_cover_input(sky_cover: str) -> None:
    if not isinstance(sky_cover, str):
        raise TypeError("`sky_cover` should be a string")
    if sky_cover not in SKY_COVER_MAP:
        raise ValueError(
            "`sky_cover` should be one of following values:\n"
            + ", ".join(SKY_COVER_MAP)
            + ".\n"
            f"Got {sky_cover}"
        )


def _build_np_datetime64(date: datetime, time: datetime) -> np.datetime64:
    _check_inputs_are_datetimes(date, time)
    return np.datetime64(
        f"{date.strftime('%Y-%m-%d')}T{time.strftime('%H:%M')}"
    )


def temperature_calculation(inputs: dict, engine: BalanceEngine):
    # TODO: remove engine in inputs and use temp_inputs.cableName instead
    temp_inputs = TemperatureCalculationInputs(**inputs)
    _check_sky_cover_input(temp_inputs.skyCover)
    thermal_engine = ThermalEngine()
    wind_speed = (
        units(temp_inputs.windSpeed, UNIT_MAP[temp_inputs.windSpeedUnit])
        .to("m/s")
        .m
    )
    sky_cover = SKY_COVER_MAP[temp_inputs.skyCover]
    thermal_engine.set(
        cable_array=engine.cable_array,
        latitude=np.array([temp_inputs.latitude]),
        longitude=np.array([temp_inputs.longitude]),
        altitude=np.array([temp_inputs.altitude]),
        azimuth=np.array([temp_inputs.azimuth]),
        datetime_utc=np.array(
            [_build_np_datetime64(temp_inputs.date, temp_inputs.time)]
        ),
        intensity=np.array([temp_inputs.transit]),
        ambient_temp=np.array([temp_inputs.ambientTemperature]),
        wind_speed=np.array([wind_speed]),
        wind_angle=np.array([temp_inputs.windIncidence]),
        nebulosity=np.array([sky_cover]),
    )
    temperature_result = thermal_engine.steady_temperature(
        return_uncertainty=True
    )
    return {
        "cableSolarFlux": None,
        "cableTemperature": float(
            np.round(
                temperature_result.data["core_temperature"].iloc[0],
                DECIMAL_PRECISION,
            )
        ),
        "cableTemperatureUncertainty": float(
            np.round(temperature_result.uncertainty[0], DECIMAL_PRECISION)
        ),
    }


def compute_diffuse_and_beam_radiations(inputs: dict) -> dict[str, float]:
    parsed_inputs = DiffuseAndBeamRadiationInputs(**inputs)
    _check_sky_cover_input(parsed_inputs.skyCover)
    datetime_utc = _build_np_datetime64(parsed_inputs.date, parsed_inputs.time)
    nebulosity = SKY_COVER_MAP[parsed_inputs.skyCover]
    radiation_result = ThermalEngine.diffuse_and_beam_solar_radiations(
        datetime_utc=np.array([datetime_utc]),
        latitude=np.array([parsed_inputs.latitude]),
        longitude=np.array([parsed_inputs.longitude]),
        nebulosity=np.array([nebulosity]),
    )
    return {
        "diffuseRadiation": float(
            np.round(
                radiation_result.data["diffuse_radiation"].iloc[0],
                DECIMAL_PRECISION,
            )
        ),
        "beamRadiation": float(
            np.round(
                radiation_result.data["beam_radiation"].iloc[0],
                DECIMAL_PRECISION,
            )
        ),
        "diffusePlusBeamRadiation": float(
            np.round(
                radiation_result.data["diffuse_plus_beam_radiation"].iloc[0],
                DECIMAL_PRECISION,
            )
        ),
    }


def get_wind_attack_angle(inputs: dict):
    wind_inputs = WindAngleCalculationInputs(**inputs)
    wind_azimuth = DIRECTION_MAP[wind_inputs.windDirection]
    wind_incidence = ThermalEngine.compute_wind_attack_angle(
        np.array(wind_inputs.azimuth), np.array(wind_azimuth)
    )
    return {
        "windIncidence": float(np.round(wind_incidence, DECIMAL_PRECISION))
    }


def compute_nebulosity(inputs: dict) -> dict[str, str]:
    parsed_inputs = SkyCoverEstimationInputs(**inputs)
    datetime_utc = _build_np_datetime64(parsed_inputs.date, parsed_inputs.time)
    nebulosity = ThermalEngine.nebulosity(
        diffuse_plus_beam_radiation=np.array(
            [parsed_inputs.measuredSolarRadiation]
        ),
        datetime_utc=np.array([datetime_utc]),
        latitude=np.array([parsed_inputs.latitude]),
        longitude=np.array([parsed_inputs.longitude]),
    )
    result_sky_cover = nebulosity.data["nebulosity"].iloc[0]
    if np.isnan(result_sky_cover):
        raise NightTimeError(
            "Cannot compute sky cover if input time is during the night"
        )

    try:
        nebulosity_value = int(result_sky_cover)
        nebulosity_str = REVERSED_SKY_COVER_MAP[nebulosity_value]
    except (KeyError, ValueError) as e:
        raise ValueError(
            f"Unexpected sky cover value: {result_sky_cover}"
        ) from e
    return {"skyCover": nebulosity_str}


def reduced_intensity(inputs: dict) -> dict[str, float]:
    parsed_inputs = ReducedIntensityInputs(**inputs)
    cable_array = build_cable_array(parsed_inputs.cable)

    common_inputs = {
        "measured_temperature_difference": parsed_inputs.measuredTemperatureDifference,
        "measured_intensity": parsed_inputs.measuredIntensity,
        "max_conductor_temperature": parsed_inputs.maxConductorTemperature,
        "wind_speed": parsed_inputs.windSpeed,
        "cable_array": cable_array,
    }

    try:
        reduced_intensity_winter = ThermalEngine.reduced_intensity(
            ambient_temp=parsed_inputs.ambientTemperatureWinter,
            solar_irradiance=parsed_inputs.solarIrradianceWinter,
            **common_inputs,
        )

        reduced_intensity_intermediate = ThermalEngine.reduced_intensity(
            ambient_temp=parsed_inputs.ambientTemperatureIntermediate,
            solar_irradiance=parsed_inputs.solarIrradianceIntermediate,
            **common_inputs,
        )

        reduced_intensity_summer = ThermalEngine.reduced_intensity(
            ambient_temp=parsed_inputs.ambientTemperatureSummer,
            solar_irradiance=parsed_inputs.solarIrradianceSummer,
            **common_inputs,
        )
    except RuntimeError as e:
        raise ConvergenceError(
            "Solver failed to converge. Please check your inputs"
        ) from e
    return {
        "istReductionWinter": reduced_intensity_winter,
        "istReductionIntermediate": reduced_intensity_intermediate,
        "istReductionSummer": reduced_intensity_summer,
    }
