/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { ProtoV4Parameters, ProtoV4Support } from '@shared/domain';
import {
  classifyDataVersion,
  DATA_MODEL_VERSION,
  DATA_VERSIONING_I18N_KEYS,
  isDataVersion,
  isRawRecord,
  migrateStudyData,
  STELLAR_STUDY_FORMAT,
  type DataVersionClass,
  type RawRecord
} from '@shared/domain/data-versioning';
import { LEGACY_FILE_NOTICE_KEY, upgradeLegacyStudy } from '@shared/domain/data-versioning/legacy';
import { normalizeImportedStudy } from '@shared/domain/data-versioning/normalize.helpers';
import { convertStringToNumber } from '@shared/helpers/convertStringToNumber';
import type { MigratedStudyFile, StudyImportNotice, UnwrappedStudyFile } from './study-import.interfaces';

/**
 * Decodes a base64-encoded ISO 8859-1 string to a UTF-8 string.
 * @param str - The base64 string to decode
 * @returns The decoded UTF-8 string
 */
export function parseISO88591Base64(str: string): string {
  return decodeURIComponent(
    Array.prototype.map
      .call(atob(str), function (c: string) {
        return '%' + ('00' + (c.codePointAt(0) ?? 0).toString(16)).slice(-2);
      })
      .join('')
  );
}

/**
 * Formats a raw Proto V4 support record into a typed `ProtoV4Support` object.
 * @param support - Raw CSV record with string values
 * @returns Formatted support with numeric and boolean fields converted
 */
export const formatProtoV4Support = (support: Record<string, string>): ProtoV4Support => {
  return {
    ...support,
    nom: support.nom,
    num: support.num,
    portée: convertStringToNumber(support.portée),
    angle_ligne: convertStringToNumber(support.angle_ligne),
    ctr_poids: convertStringToNumber(support.ctr_poids),
    long_bras: convertStringToNumber(support.long_bras),
    long_ch: convertStringToNumber(support.long_ch),
    pds_ch: convertStringToNumber(support.pds_ch),
    surf_ch: convertStringToNumber(support.surf_ch),
    alt_acc: convertStringToNumber(support.alt_acc),
    suspension: support.suspension !== 'FAUX',
    ch_en_V: support.ch_en_V !== 'FAUX'
  } as ProtoV4Support;
};

/**
 * Formats raw Proto V4 parameter strings into a typed `ProtoV4Parameters` object.
 * @param rawParameters - Array of raw parameter values extracted from CSV
 * @param fileName - Original file name used to derive the project name
 * @returns Typed Proto V4 parameters
 */
export const formatProtoV4Parameters = (rawParameters: string[], fileName: string): ProtoV4Parameters => {
  return {
    conductor: rawParameters[3],
    cable_amount: convertStringToNumber(rawParameters[5]),
    temperature_reference: convertStringToNumber(rawParameters[7]),
    parameter: convertStringToNumber(rawParameters[9]),
    cra: convertStringToNumber(rawParameters[11]),
    temp_load: convertStringToNumber(rawParameters[13]),
    wind_load: convertStringToNumber(rawParameters[15]),
    frost_load: convertStringToNumber(rawParameters[17]),
    section_name: rawParameters[19],
    project_name: fileName.replace('.csv', '')
  };
};

/**
 * Returns `true` if the filename is a plain-JSON `.stsd` study export.
 * @param fileName - The file name to check
 */
export const isStsdFile = (fileName: string): boolean => fileName.toLowerCase().endsWith('.stsd');

/**
 * Returns `true` if the filename is an app study export (`.clst` base64 JSON or `.stsd` plain JSON).
 * @param fileName - The file name to check
 */
export const isAppStudyFile = (fileName: string): boolean =>
  fileName.toLowerCase().endsWith('.clst') || isStsdFile(fileName);

/**
 * Separates the versioned envelope (`{ format, version, app_version, study }`) from the study it carries.
 *
 * @param json - Parsed content of a `.clst` / `.stsd` file
 * @returns The raw study and the envelope version; a file without envelope (written before study files were
 *   versioned) is returned whole with `isEnvelope: false`. `null` when the JSON is not an object or when it claims
 *   to be a study envelope but is malformed (no `study` object, or a version that is not a positive integer): such a
 *   file is rejected instead of being read as a legacy study, which would silently drop its geolocation.
 */
export const unwrapStudyFile = (json: unknown): UnwrappedStudyFile | null => {
  if (!isRawRecord(json)) return null;
  if (json['format'] !== STELLAR_STUDY_FORMAT) {
    return { study: json, version: undefined, isEnvelope: false };
  }
  const { study, version } = json;
  return isRawRecord(study) && isDataVersion(version) ? { study, version, isEnvelope: true } : null;
};

interface MigratedRawStudy {
  data: RawRecord;
  notices: StudyImportNotice[];
  dataVersion: number;
}

const migrateRawStudy = (raw: RawRecord, version: unknown, versionClass: DataVersionClass): MigratedRawStudy => {
  if (versionClass === 'legacy') {
    // LEGACY-FILES: remove with src/app/shared/domain/data-versioning/legacy
    return {
      data: upgradeLegacyStudy(raw),
      notices: [{ severity: 'info', key: LEGACY_FILE_NOTICE_KEY }],
      dataVersion: DATA_MODEL_VERSION
    };
  }
  if (versionClass === 'newer') {
    return {
      data: raw,
      notices: [
        {
          severity: 'warning',
          key: DATA_VERSIONING_I18N_KEYS.newerFileWarning,
          params: { version, maxVersion: DATA_MODEL_VERSION }
        }
      ],
      dataVersion: version as number
    };
  }
  const { data, noticeKeys } = migrateStudyData(raw, version as number);
  return {
    data,
    notices: noticeKeys.map((key): StudyImportNotice => ({ severity: 'info', key })),
    dataVersion: DATA_MODEL_VERSION
  };
};

/**
 * Brings a parsed study file to the current data model.
 *
 * - no envelope or envelope version below the baseline: legacy upgrade, then an info notice;
 * - supported version: migration steps from the file version to `DATA_MODEL_VERSION`;
 * - newer version: no migration (unknown fields are kept) and a warning notice.
 *
 * The result is then completed with the defaults of the current model, and the study and its sections are stamped
 * with `data_version` (`DATA_MODEL_VERSION`, or the file version for a newer file so that a re-export never
 * downgrades it).
 *
 * @param file - The unwrapped file content
 * @returns The study and the notices to show once it has been imported
 */
export const migrateStudyFile = ({ study: raw, version, isEnvelope }: UnwrappedStudyFile): MigratedStudyFile => {
  const versionClass = isEnvelope ? classifyDataVersion(version) : 'legacy';
  const { data, notices, dataVersion } = migrateRawStudy(raw, version, versionClass);
  const normalized = normalizeImportedStudy(data);
  return {
    study: {
      ...normalized,
      data_version: dataVersion,
      sections: normalized.sections.map((section) => ({ ...section, data_version: dataVersion }))
    },
    notices
  };
};
