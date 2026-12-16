# Copyright (c) 2026, RTE (http://www.rte-france.com)
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
# SPDX-License-Identifier: MPL-2.0

import numpy as np
import pytest
from mechaphlowers.api.section_study import SectionStudy

from stellar_engine.core.study import initialize_study
from stellar_engine.entities.errors import NonLinearCableNotAvailable


class TestInitStudy:
    @pytest.fixture()
    def input_dict_2_supports(self) -> dict:
        return {
            'section': {
                'uuid': '0666da0d-2552-4db9-a239-22badc7c4ff5',
                'name': 'aaa',
                'type': 'phase',
                'electric_phase_number': 0,
                'cables_amount': 1,
                'cable_name': 'ASTER600',
                'regional_team_id': None,
                'maintenance_team_id': None,
                'maintenance_center_id': None,
                'supports': [
                    {
                        'uuid': '12e2e54b-cc2e-4dbd-9e0c-469e6a10fb2e',
                        'number': 'a',
                        'name': None,
                        'spanLength': 500,
                        'spanAngle': 0,
                        'attachmentSet': None,
                        'attachmentHeight': 30,
                        'heightBelowConsole': None,
                        'towerModel': None,
                        'cableType': None,
                        'armLength': 0,
                        'chainName': None,
                        'chainLength': 0,
                        'chainWeight': 0,
                        'chainV': False,
                        'counterWeight': 0,
                        'supportFootAltitude': 0,
                        'attachmentPosition': None,
                        'chainSurface': 0,
                        'spanAzimut': None,
                        'footLongitude': None,
                        'footLatitude': None,
                    },
                    {
                        'uuid': 'e29981c2-56a2-4c02-96bd-cb426d956735',
                        'number': 'b',
                        'name': None,
                        'spanLength': None,
                        'spanAngle': 0,
                        'attachmentSet': None,
                        'attachmentHeight': 30,
                        'heightBelowConsole': None,
                        'towerModel': None,
                        'cableType': None,
                        'armLength': 0,
                        'chainName': None,
                        'chainLength': 0,
                        'chainWeight': 0,
                        'chainV': False,
                        'counterWeight': 0,
                        'supportFootAltitude': 0,
                        'attachmentPosition': None,
                        'chainSurface': 0,
                        'spanAzimut': None,
                        'footLongitude': None,
                        'footLatitude': None,
                    },
                ],
                'obstacles': [],
                'floors': [],
                'internal_id': '',
                'short_name': '',
                'created_at': '2026-10-12T12:39:01.402Z',
                'updated_at': '2026-10-12T12:55:02.772Z',
                'internal_catalog_id': '',
                'cable_short_name': '',
                'optical_fibers_amount': 0,
                'spans_amount': 0,
                'begin_span_name': '',
                'last_span_name': '',
                'first_support_number': 0,
                'last_support_number': 0,
                'first_attachment_set': '',
                'last_attachment_set': '',
                'voltage_idr': None,
                'voltage_adr': None,
                'link_idr': None,
                'link_adr': None,
                'lit_idr': None,
                'lit_adr': None,
                'branch_adr': None,
                'branch_idr': None,
                'cm_designation': None,
                'gmr_designation': None,
                'eel_designation': None,
                'comment': None,
                'supports_comment': None,
                'initial_conditions': [
                    {
                        'uuid': '9a1e86b8-cc64-4e5d-b12e-d3d68dd09377',
                        'name': 'IC 1',
                        'base_parameters': 1000,
                        'base_temperature': 15,
                        'cable_pretension': 0,
                        'min_temperature': 0,
                        'max_wind_pressure': 0,
                        'max_frost_width': 0,
                    }
                ],
                'selected_initial_condition_uuid': '9a1e86b8-cc64-4e5d-b12e-d3d68dd09377',
                'charges': [],
                'selected_charge_uuid': None,
                'field_measures': [],
                'selected_field_measure_uuid': None,
                'vtl_and_guying': None,
                'cable_modifications': [],
                'selected_cable_modification_uuid': None,
                'cable_span_manipulations': [],
                'selected_cable_span_manipulation_uuid': None,
                'cable_support_manipulations': [],
                'selected_cable_support_manipulation_uuid': None,
                'start_latitude': 44.3394305316403,
                'start_longitude': 1.208498369240738,
                'start_azimuth': 0,
                'mean_reprojection_diff_meters': None,
                'studio_view_state': {
                    'camera': None,
                    'scalingFactors': {
                        'x': 1,
                        'y': 1,
                        'z': 1,
                        'aspectMode': 'data',
                    },
                    'resolution': 100,
                    'startSupport': 0,
                    'endSupport': 1,
                },
            },
            'cable': {
                'id': None,
                'name': 'ASTER600',
                'data_source': 'fictive',
                'section': 600.4,
                'diameter': 31.86,
                'young_modulus': 60000,
                'linear_mass': 1.8,
                'dilatation_coefficient': 2.3e-05,
                'temperature_reference': 15,
                'stress_strain_a0': 0,
                'stress_strain_a1': 60000,
                'stress_strain_a2': 0,
                'stress_strain_a3': 0,
                'stress_strain_a4': 0,
                'stress_strain_b0': 0,
                'stress_strain_b1': 0,
                'stress_strain_b2': 0,
                'stress_strain_b3': 0,
                'stress_strain_b4': 0,
                'is_polynomial': False,
                'diameter_heart': 0,
                'section_conductor': 600.4,
                'section_heart': 0,
                'solar_absorption': 0.9,
                'emissivity': 0.8,
                'electric_resistance_20': 0.0554,
                'linear_resistance_temperature_coef': 0.0036,
                'radial_thermal_conductivity': 1,
                'has_magnetic_heart': False,
                'is_bimetallic': None,
                'rts_cable': 200000,
                'rts_layer_1': 3200,
                'nb_strand_layer_1': 24,
                'rts_layer_2': 3200,
                'nb_strand_layer_2': 18,
                'rts_layer_3': 3200,
                'nb_strand_layer_3': 12,
                'rts_layer_4': 3200,
                'nb_strand_layer_4': 6,
                'rts_layer_5': 3200,
                'nb_strand_layer_5': 1,
                'rts_layer_6': 0,
                'nb_strand_layer_6': 0,
                'rts_layer_7': 0,
                'nb_strand_layer_7': 0,
                'rts_layer_8': 0,
                'nb_strand_layer_8': 0,
                'safety_coefficient': 1.5,
            },
        }

    @pytest.fixture()
    def input_dict_4_supports(self, input_dict_2_supports: dict) -> dict:
        input_dict_2_supports['section']['supports'] = [
            {
                'uuid': '12e2e54b-cc2e-4dbd-9e0c-469e6a10fb2e',
                'number': 'a',
                'name': None,
                'spanLength': 500,
                'spanAngle': 0,
                'attachmentSet': None,
                'attachmentHeight': 30,
                'heightBelowConsole': None,
                'towerModel': None,
                'cableType': None,
                'armLength': 0,
                'chainName': None,
                'chainLength': 0,
                'chainWeight': 0,
                'chainV': False,
                'counterWeight': 0,
                'supportFootAltitude': 0,
                'attachmentPosition': None,
                'chainSurface': 0,
                'spanAzimut': None,
                'footLongitude': None,
                'footLatitude': None,
            },
            {
                'uuid': 'e29981c2-56a2-4c02-96bd-cb426d956735',
                'number': 'b',
                'name': None,
                'spanLength': 450,
                'spanAngle': 0,
                'attachmentSet': None,
                'attachmentHeight': 30,
                'heightBelowConsole': None,
                'towerModel': None,
                'cableType': None,
                'armLength': 0,
                'chainName': None,
                'chainLength': 0,
                'chainWeight': 0,
                'chainV': False,
                'counterWeight': 10_000,
                'supportFootAltitude': 0,
                'attachmentPosition': None,
                'chainSurface': 0,
                'spanAzimut': None,
                'footLongitude': None,
                'footLatitude': None,
            },
            {
                'uuid': '5b0c7a3e-1f4d-4c8e-9a62-7d3f0e8b1a01',
                'number': 'c',
                'name': None,
                'spanLength': 400,
                'spanAngle': 0,
                'attachmentSet': None,
                'attachmentHeight': 30,
                'heightBelowConsole': None,
                'towerModel': None,
                'cableType': None,
                'armLength': 0,
                'chainName': None,
                'chainLength': 0,
                'chainWeight': 0,
                'chainV': True,
                'counterWeight': 0,
                'supportFootAltitude': 0,
                'attachmentPosition': None,
                'chainSurface': 0,
                'spanAzimut': None,
                'footLongitude': None,
                'footLatitude': None,
            },
            {
                'uuid': '8c1d2e4f-6a7b-4d90-b123-9e0f1a2b3c02',
                'number': 'd',
                'name': None,
                'spanLength': None,
                'spanAngle': 0,
                'attachmentSet': None,
                'attachmentHeight': 30,
                'heightBelowConsole': None,
                'towerModel': None,
                'cableType': None,
                'armLength': 0,
                'chainName': None,
                'chainLength': 0,
                'chainWeight': 0,
                'chainV': False,
                'counterWeight': 0,
                'supportFootAltitude': 0,
                'attachmentPosition': None,
                'chainSurface': 0,
                'spanAzimut': None,
                'footLongitude': None,
                'footLatitude': None,
            },
        ]
        input_dict_2_supports['section']['studio_view_state']['endSupport'] = 3
        return input_dict_2_supports

    def test_zero_length_insulator(self, input_dict_2_supports: dict):
        study, _ = initialize_study(input_dict_2_supports)
        np.testing.assert_array_equal(
            study.balance_engine.section_array.data[
                "insulator_length"
            ].to_numpy(),
            np.array([0.01, 0.01]),
        )

    def test_polynomial_cable_raises_non_linear_cable_not_available(
        self, input_dict_2_supports: dict
    ):
        """mechaphlowers has no deformation model for polynomial cables:
        its NotImplementedError is translated into NonLinearCableNotAvailable."""
        input_dict_2_supports['cable'].update(
            {
                'name': 'POLYNOMIAL_FICTIVE',
                'diameter': 29.56,
                'young_modulus': 75565,
                'linear_mass': 2.2,
                'dilatation_coefficient': 1.77e-05,
                'stress_strain_a1': 27804,
                'stress_strain_a2': -6590391,
                'stress_strain_a3': 672009160,
                'stress_strain_a4': -24561975349,
                'stress_strain_b1': 33140,
                'is_polynomial': True,
            }
        )
        with pytest.raises(NonLinearCableNotAvailable) as exc_info:
            initialize_study(input_dict_2_supports)
        assert isinstance(exc_info.value.__cause__, NotImplementedError)

    def test_other_not_implemented_error_is_not_translated(
        self, input_dict_2_supports: dict, monkeypatch: pytest.MonkeyPatch
    ):
        def _raise(*_args, **_kwargs):
            raise NotImplementedError("something else")

        monkeypatch.setattr(SectionStudy, "solve_adjustment", _raise)
        with pytest.raises(NotImplementedError, match="something else") as e:
            initialize_study(input_dict_2_supports)
        assert not isinstance(e.value, NonLinearCableNotAvailable)

    def test_initial_temperature(self, input_dict_2_supports: dict):
        input_dict_2_supports["section"]["initial_conditions"][0][
            "base_temperature"
        ] = 7
        study, base_study = initialize_study(input_dict_2_supports)
        expected_temp = np.array([7, np.nan])
        np.testing.assert_array_equal(
            study.balance_engine.section_array.data[
                "sagging_temperature"
            ].to_numpy(),
            expected_temp,
        )
        np.testing.assert_array_equal(
            base_study.balance_engine.section_array.data[
                "sagging_temperature"
            ].to_numpy(),
            expected_temp,
        )
        np.testing.assert_array_equal(
            base_study.balance_engine.balance_model.current_temperature,
            np.array([7]),
        )

    def test_initialize_study_vchain_counterweight(
        self, input_dict_4_supports: dict
    ):
        study, base_study = initialize_study(input_dict_4_supports)
        for current in (study, base_study):
            data = current.balance_engine.section_array.data
            assert len(data) == 4
            np.testing.assert_array_equal(
                data["counterweight"].to_numpy(),
                np.array([0, 10_000 * 9.81, 0, 0]),
            )
            np.testing.assert_array_equal(
                data["v_chain"].to_numpy(), [False, False, True, False]
            )
