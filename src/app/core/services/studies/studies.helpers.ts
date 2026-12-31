/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { environment } from '@src/environments/environment';
import type { Study } from '@shared/domain';
import { resolveExportVersion, STELLAR_STUDY_FORMAT, type StellarStudyEnvelope } from '@shared/domain/data-versioning';
import { serializeSectionDates } from '@shared/domain/helpers/field-measure.helpers';

/**
 * Wraps a stored study in the versioned envelope written by the `.clst` and `.stsd` exports.
 *
 * The envelope `version` is the highest of `DATA_MODEL_VERSION` and the `data_version` of the study and of its
 * sections, so that re-exporting a study imported from a newer file never downgrades its version. The field measure
 * dates of the sections are serialized (RFC 9557).
 *
 * @param study - The stored study (not mutated)
 * @returns The envelope, ready to be serialized as JSON
 */
export const buildStudyEnvelope = (study: Study): StellarStudyEnvelope => ({
  format: STELLAR_STUDY_FORMAT,
  version: resolveExportVersion(study.data_version, ...study.sections.map((section) => section.data_version)),
  app_version: environment.version,
  study: { ...study, sections: study.sections.map(serializeSectionDates) }
});
