/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { InitialCondition, Section, Support } from '@shared/domain';
import { v4 as uuidv4 } from 'uuid';
import { nowRfc9557 } from '@shared/helpers/date-time.helpers';
import { DATA_MODEL_VERSION } from '@shared/domain/data-versioning';

/**
 * Helper functions for creating section and support objects.
 *
 * @remarks
 * These factory functions provide default values for creating
 * new sections and supports with proper UUIDs.
 *
 * @packageDocumentation
 * @category Helpers
 */

/**
 * Creates an empty initial condition with default values.
 *
 * @returns A new InitialCondition object with a generated UUID and sensible defaults
 */
export const createEmptyInitialCondition = (icDefaultName = 'IC 1'): InitialCondition => {
  return {
    uuid: uuidv4(),
    name: icDefaultName,
    base_parameters: null,
    base_temperature: 15,
    cable_pretension: 0,
    min_temperature: 0,
    max_wind_pressure: 0,
    max_frost_width: 0
  };
};

/**
 * Creates an empty support with default values.
 *
 * @returns A new Support object with a generated UUID and null/default values
 *
 * @example
 * ```typescript
 * const support = createEmptySupport();
 * support.number = '42';
 * support.attachmentHeight = 25;
 * ```
 */
export const createEmptySupport = (): Support => {
  return {
    uuid: uuidv4(),
    number: null,
    name: null,
    spanLength: null,
    spanAngle: 0,
    attachmentSet: null,
    attachmentHeight: null,
    heightBelowConsole: null,
    towerModel: null,
    cableType: null,
    armLength: 0,
    chainName: null,
    chainLength: 0,
    chainWeight: 0,
    chainV: false,
    counterWeight: 0,
    supportFootAltitude: null,
    attachmentPosition: null,
    chainSurface: 0,
    spanAzimut: null,
    footLongitude: null,
    footLatitude: null
  };
};

/**
 * Creates a pair of supports for section boundaries.
 *
 * @returns Array containing first and last support
 * @internal
 */
const createFirstAndLastSupport = (): Support[] => {
  return [createEmptySupport(), { ...createEmptySupport(), spanLength: null }];
};

/**
 * Creates an empty section with default values.
 *
 * @returns A new Section object with a generated UUID, empty supports, default values and the current
 * `DATA_MODEL_VERSION` as `data_version`
 *
 * @example
 * ```typescript
 * const section = createEmptySection();
 * section.name = 'New Section';
 * section.cable_name = 'ASTER600';
 * ```
 */
export const createEmptySection = (): Section => {
  return {
    uuid: uuidv4(),
    name: '',
    type: 'phase',
    electric_phase_number: 0,
    cables_amount: 1,
    cable_name: undefined,
    regional_team_id: undefined,
    maintenance_team_id: undefined,
    maintenance_center_id: undefined,
    supports: createFirstAndLastSupport(),
    obstacles: [],
    floors: [],
    internal_id: '',
    short_name: '',
    created_at: nowRfc9557(),
    updated_at: nowRfc9557(),
    internal_catalog_id: '',
    cable_short_name: '',
    optical_fibers_amount: 0,
    spans_amount: 0,
    begin_span_name: '',
    last_span_name: '',
    first_support_number: 0,
    last_support_number: 0,
    first_attachment_set: '',
    last_attachment_set: '',
    voltage_idr: undefined,
    voltage_adr: undefined,
    link_idr: undefined,
    link_adr: undefined,
    lit_idr: undefined,
    lit_adr: undefined,
    branch_adr: undefined,
    branch_idr: undefined,
    cm_designation: undefined,
    gmr_designation: undefined,
    eel_designation: undefined,
    comment: undefined,
    supports_comment: undefined,
    initial_conditions: [],
    selected_initial_condition_uuid: undefined,
    charges: [],
    selected_charge_uuid: null,
    field_measures: [],
    selected_field_measure_uuid: undefined,
    vtl_and_guying: undefined,
    cable_modifications: [],
    selected_cable_modification_uuid: null,
    cable_span_manipulations: [],
    selected_cable_span_manipulation_uuid: null,
    cable_support_manipulations: [],
    selected_cable_support_manipulation_uuid: null,
    start_azimuth: null,
    position_error_meters: null,
    data_version: DATA_MODEL_VERSION
  };
};
