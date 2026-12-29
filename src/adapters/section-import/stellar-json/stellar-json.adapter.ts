/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import {
  classifyDataVersion,
  DATA_MODEL_VERSION,
  DATA_VERSIONING_I18N_KEYS,
  migrateSectionData,
  type DataVersionClass,
  type RawRecord
} from '@shared/domain/data-versioning';
import { LEGACY_FILE_NOTICE_KEY, upgradeLegacySection } from '@shared/domain/data-versioning/legacy';
import { adapterErrorCode, ImportError } from '@shared/import/domain/import-contracts';
import {
  SectionImportAdapter,
  SectionImportNotice,
  SectionImportPayload,
  SectionImportSource
} from '@shared/import/section-adapter/section-import-adapter';
import {
  STELLAR_JSON_ADAPTER_ID,
  STELLAR_JSON_ERROR_CODES,
  STELLAR_JSON_EXTENSIONS,
  STELLAR_JSON_I18N_KEYS,
  STELLAR_JSON_MIME_TYPES
} from './stellar-json.constantes';
import {
  extractStellarUuid,
  isRawSectionJson,
  isStellarEnvelopeJson,
  isValidEnvelopeVersion,
  mapRawToSection,
  parseEnvelopeCoordinates
} from './stellar-json.helpers';

/**
 * Default, mandatory section import adapter and reference example for custom adapters.
 *
 * Reads the versioned Stellar envelope (`.stsec`: `{ format, version, app_version?, section, coordinates? }`)
 * and, for backward compatibility, a raw serialized `Section` in a `.json` file.
 *
 * The data version of the file decides how the section is brought to the current data model:
 * - envelope version below the baseline (`.stsec` v1) or raw `.json`: legacy upgrade and an info notice;
 * - supported version: migration steps up to `DATA_MODEL_VERSION`;
 * - newer version: no migration (unknown fields are kept) and a warning notice, never an error.
 *
 * The imported section is stamped with `data_version` so that a re-export never downgrades a newer file.
 */
@Injectable()
export class StellarJsonAdapter implements SectionImportAdapter {
  readonly id = STELLAR_JSON_ADAPTER_ID;
  readonly extensions = STELLAR_JSON_EXTENSIONS;
  readonly mimeTypes = STELLAR_JSON_MIME_TYPES;

  private readonly transloco = inject(TranslocoService);

  get formatLabel(): string {
    return this.transloco.translate(STELLAR_JSON_I18N_KEYS.formatLabel);
  }

  canHandle(source: SectionImportSource): boolean {
    return isStellarEnvelopeJson(source.json) || isRawSectionJson(source.json);
  }

  extractUuid(source: SectionImportSource): string | null {
    return extractStellarUuid(source.json);
  }

  import(source: SectionImportSource): Promise<SectionImportPayload> {
    try {
      return Promise.resolve(this.importSync(source));
    } catch (error) {
      return Promise.reject(error);
    }
  }

  private importSync(source: SectionImportSource): SectionImportPayload {
    const json = source.json;

    if (isStellarEnvelopeJson(json)) {
      return this.importEnvelope(json);
    }
    if (isRawSectionJson(json)) {
      return this.readSection(json, undefined, 'legacy');
    }
    throw this.buildError(STELLAR_JSON_ERROR_CODES.invalidEnvelope, STELLAR_JSON_I18N_KEYS.invalidEnvelope);
  }

  private importEnvelope(envelope: Record<string, unknown>): SectionImportPayload {
    const version = envelope['version'];
    const rawSection = envelope['section'];
    if (
      !isValidEnvelopeVersion(version) ||
      typeof rawSection !== 'object' ||
      rawSection === null ||
      Array.isArray(rawSection)
    ) {
      throw this.buildError(STELLAR_JSON_ERROR_CODES.invalidEnvelope, STELLAR_JSON_I18N_KEYS.invalidEnvelope);
    }

    const payload = this.readSection(rawSection as RawRecord, version, classifyDataVersion(version));
    const coordinates = parseEnvelopeCoordinates(envelope['coordinates'], payload.section.supports.length);
    if (coordinates === null) {
      throw this.buildError(STELLAR_JSON_ERROR_CODES.invalidEnvelope, STELLAR_JSON_I18N_KEYS.invalidEnvelope);
    }

    return coordinates ? { ...payload, coordinates } : payload;
  }

  /** Brings a raw section to the current data model according to the version class of its file. */
  private readSection(
    raw: RawRecord,
    version: number | undefined,
    versionClass: DataVersionClass
  ): SectionImportPayload {
    if (versionClass === 'legacy') {
      // LEGACY-FILES: remove with src/app/shared/domain/data-versioning/legacy
      return this.buildPayload(upgradeLegacySection(raw), DATA_MODEL_VERSION, [
        this.buildNotice('info', LEGACY_FILE_NOTICE_KEY)
      ]);
    }
    if (versionClass === 'newer') {
      return this.buildPayload(raw, version as number, [
        this.buildNotice('warning', DATA_VERSIONING_I18N_KEYS.newerFileWarning, {
          version,
          maxVersion: DATA_MODEL_VERSION
        })
      ]);
    }
    const { data, noticeKeys } = migrateSectionData(raw, version as number);
    return this.buildPayload(
      data,
      DATA_MODEL_VERSION,
      noticeKeys.map((key) => this.buildNotice('info', key))
    );
  }

  private buildPayload(raw: RawRecord, dataVersion: number, notices: SectionImportNotice[]): SectionImportPayload {
    return { section: { ...mapRawToSection(raw), data_version: dataVersion }, notices };
  }

  private buildNotice(
    severity: SectionImportNotice['severity'],
    key: string,
    params?: Record<string, unknown>
  ): SectionImportNotice {
    return { severity, message: this.transloco.translate(key, params) };
  }

  private buildError(code: string, messageKey: string, params?: Record<string, unknown>): ImportError {
    return {
      code: adapterErrorCode(code),
      message: this.transloco.translate(messageKey, params),
      stage: 'VALIDATION'
    };
  }
}
