/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Study } from '@shared/domain';
import { DATA_MODEL_VERSION } from '@shared/domain/data-versioning';

/**
 * Creates a new empty `Study` object with default values.
 * @returns A blank study with empty fields, stamped with the current `DATA_MODEL_VERSION`
 */
export const createEmptyStudy = (): Study => {
  return {
    title: '',
    description: '',
    shareable: false,
    uuid: '',
    author_email: '',
    created_at_offline: '',
    updated_at_offline: '',
    saved: false,
    sections: [],
    data_version: DATA_MODEL_VERSION
  };
};
