/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { ProtoV4Parameters, ProtoV4Support, Study, Support, InitialCondition } from '@shared/domain';
import { StudyEntity } from '@infrastructure/database';
import { v4 as uuidv4 } from 'uuid';
import { StorageService } from '@services/storage/storage.service';
import { BehaviorSubject } from 'rxjs';
import { createEmptySection, createEmptySupport } from '@shared/domain/helpers/sections.helpers';
import { findDuplicateTitle } from '@shared/helpers/duplicate';
import { liveQuery } from 'dexie';
import { NotificationService } from '@services/notification/notification.service';
import { createEmptyStudy } from '@shared/domain/helpers/study.helpers';
import { buildStudyEnvelope } from '@services/studies/studies.helpers';
import { StudyExportFormat } from '@services/studies/studies.interfaces';
import { DEFAULT_STUDY_EXPORT_FORMAT } from '@services/studies/studies.constantes';
import { compareRfc9557, nowRfc9557 } from '@shared/helpers/date-time.helpers';

/**
 * Field validation limits for support data imported from CSV.
 * Used to clamp out-of-bounds values during import.
 */
const SUPPORT_FIELD_LIMITS: Record<string, { min: number; max: number }> = {
  spanAngle: { min: -200, max: 200 },
  attachmentHeight: { min: -100, max: 9000 },
  armLength: { min: -50, max: 50 },
  chainLength: { min: 0, max: 15 },
  chainWeight: { min: 0, max: 5000 },
  counterWeight: { min: 0, max: 5000 },
  chainSurface: { min: 0, max: 9.99 },
  supportFootAltitude: { min: -150, max: 9000 }
};

@Injectable({
  providedIn: 'root'
})
/**
 * Service for managing study entities stored in the local IndexedDB database.
 * Provides CRUD operations, duplication, import/export, and live-query capabilities.
 */
export class StudiesService {
  /** Emits `true` when the underlying storage is ready. */
  public readonly ready = new BehaviorSubject<boolean>(false);

  /** Emits the current list of all studies whenever it changes. */
  public readonly studies = new BehaviorSubject<StudyEntity[]>([]);
  /** Signal holding the data for the export dialog (UUID, title, open state). */
  public readonly exportDialogData = signal<{
    uuid: string;
    title: string;
    isOpen: boolean;
  } | null>(null);

  private readonly storageService = inject(StorageService);
  private readonly notificationService = inject(NotificationService);
  private readonly logger = inject(LoggerService);
  private readonly translocoService = inject(TranslocoService);

  constructor() {
    this.storageService.ready$.subscribe((value) => {
      this.ready.next(value);
    });
  }

  private get db() {
    return this.storageService.db;
  }

  private async refreshStudies(): Promise<StudyEntity[]> {
    const studies = (await this.getStudies()) ?? [];
    this.studies.next(studies);
    return studies;
  }

  private async getUserEmail(): Promise<string> {
    const user = (await this.db?.users.toArray())?.[0];
    return user?.email ?? '';
  }

  /** Shared by `createStudy` and `importStudy`: the entity written for a study that is new to this device. */
  private buildNewStudyEntity<T extends Pick<StudyEntity, 'author_email'>>(
    study: T,
    uuid: string,
    userEmail: string
  ): T & Pick<StudyEntity, 'uuid' | 'created_at_offline' | 'updated_at_offline' | 'saved'> {
    return {
      ...study,
      author_email: study.author_email || userEmail,
      uuid,
      created_at_offline: nowRfc9557(),
      updated_at_offline: nowRfc9557(),
      saved: false
    };
  }

  /**
   * Create a new study
   * @param study The study to create
   */
  async createStudy(
    study: Pick<StudyEntity, 'title' | 'description' | 'shareable' | 'sections' | 'author_email'>,
    newUuid?: string
  ): Promise<string> {
    const uuid = newUuid || uuidv4();
    const userEmail = await this.getUserEmail();
    await this.db?.studies.add(this.buildNewStudyEntity(study, uuid, userEmail));
    await this.refreshStudies();
    return uuid;
  }

  /**
   * Persist an imported study (`.clst` / `.stsd`) with a single Dexie write, so a failed replacement can never leave
   * the user without the study it was meant to replace.
   * The entity is built like in `createStudy` (author fallback, fresh offline timestamps, `saved: false`) and every
   * other field, `data_version` included, is kept as imported.
   * @param study The imported study; a blank `uuid` gets a new one
   * @param options.replace `true` overwrites the stored study sharing the same uuid (one `put`), `false` inserts a
   *   new one (one `add`, rejected by Dexie if the uuid already exists)
   * @returns The uuid of the persisted study
   */
  async importStudy(study: Study, options: { replace: boolean }): Promise<string> {
    const uuid = study.uuid?.trim() || uuidv4();
    const userEmail = await this.getUserEmail();
    const entity = this.buildNewStudyEntity(study, uuid, userEmail);
    if (options.replace) {
      await this.db?.studies.put(entity);
    } else {
      await this.db?.studies.add(entity);
    }
    await this.refreshStudies();
    return uuid;
  }

  /**
   * Get all studies
   * @returns The studies
   */
  getStudies() {
    return this.db?.studies.toArray();
  }

  /**
   * Get a study by uuid
   * @param uuid The uuid of the study to get
   * @returns The study
   */
  getStudy(uuid: string) {
    return this.db?.studies.get(uuid);
  }

  /**
   * Duplicate a study
   * @param uuid The uuid of the study to duplicate
   */
  async duplicateStudy(uuid: string): Promise<StudyEntity | null> {
    const study = await this.db?.studies.get(uuid);
    if (!study) {
      return null;
    }
    const userEmail = await this.getUserEmail();
    const allStudies = (await this.db?.studies.toArray()) ?? [];
    const allStudyTitles = allStudies.map((studyItem) => studyItem.title);
    const duplicateTitle = findDuplicateTitle(
      allStudyTitles,
      study.title,
      this.translocoService.translate('shared.duplicate.copy-suffix')
    );
    const newStudy = {
      ...study,
      title: duplicateTitle,
      author_email: userEmail || study.author_email,
      uuid: uuidv4(),
      created_at_offline: nowRfc9557(),
      updated_at_offline: nowRfc9557(),
      saved: false
    };
    await this.db?.studies.add(newStudy);
    await this.refreshStudies();
    return newStudy;
  }

  /**
   * Delete a study
   * @param uuid The uuid of the study to delete
   */
  async deleteStudy(uuid: string) {
    await this.db?.studies.delete(uuid);
    await this.refreshStudies();
  }

  /**
   * Delete all studies
   */
  async deleteAllStudies() {
    await this.db?.studies.clear();
    await this.refreshStudies();
  }

  /**
   * Get the latest studies
   * @returns The latest studies
   */
  getLatestStudies() {
    const studies = this.db?.studies;
    if (!studies) {
      return undefined;
    }
    return Promise.all([
      studies.orderBy('created_at_offline').keys(),
      studies.orderBy('created_at_offline').primaryKeys()
    ]).then(async ([createdAtKeys, uuids]) => {
      const latestUuids = createdAtKeys
        .map((createdAt, index) => ({ createdAt, uuid: uuids[index] }))
        .sort((a, b) => compareRfc9557(a.createdAt, b.createdAt, -1))
        .slice(0, 4)
        .map(({ uuid }) => uuid);
      const latestStudies = await studies.bulkGet(latestUuids);
      return latestStudies.filter((study): study is StudyEntity => study !== undefined);
    });
  }

  /**
   * Update a study
   * @param study The study to update
   */
  async updateStudy(study: { uuid: string; author_email: string } & Partial<StudyEntity>, overrideAuthorCheck = false) {
    const userEmail = await this.getUserEmail();
    if (!overrideAuthorCheck && userEmail !== study.author_email) {
      const errorMessage = this.translocoService.translate('shared.studies-service.unauthorized-error');
      this.notificationService.error(
        errorMessage,
        this.translocoService.translate('shared.studies-service.unauthorized-summary')
      );
      throw new Error(errorMessage);
    }
    await this.db?.studies.update(study.uuid, {
      ...study,
      updated_at_offline: nowRfc9557()
    });
  }

  /**
   * Create a study from a proto v4 project
   * @param protoV4Supports The supports of the proto v4 project
   * @param parameters The parameters of the proto v4 project
   * @returns The study
   */
  async createStudyFromProtoV4(protoV4Supports: ProtoV4Support[], parameters: ProtoV4Parameters): Promise<StudyEntity> {
    const section = this.buildSectionFromProtoV4(parameters, protoV4Supports);
    const uuid = await this.createStudy({
      ...createEmptyStudy(),
      author_email: '',
      title: parameters.project_name,
      description: this.translocoService.translate('shared.studies-service.imported-from-protov4'),
      shareable: false,
      sections: [section]
    });
    const study = await this.getStudy(uuid);
    return study!;
  }

  /**
   * Export a study as a versioned envelope (`buildStudyEnvelope`)
   * @param uuid The uuid of the study to export
   * @param filename The filename without extension
   * @param format `clst` (base64-encoded envelope JSON, default) or `stsd` (plain envelope JSON)
   */
  async downloadStudy(uuid: string, filename: string, format: StudyExportFormat = DEFAULT_STUDY_EXPORT_FORMAT) {
    const storedStudy = await this.getStudy(uuid);
    if (!storedStudy) {
      return;
    }
    const envelope = buildStudyEnvelope(storedStudy);
    const blob =
      format === 'stsd'
        ? new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' })
        : new Blob([btoa(JSON.stringify(envelope))], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  /**
   * Get a study as an observable
   * @param uuid The uuid of the study to get
   * @returns
   */
  getStudyAsObservable(uuid: string) {
    return liveQuery(() => this.db?.studies.get(uuid));
  }

  private buildSectionFromProtoV4(parameters: ProtoV4Parameters, protoV4Supports: ProtoV4Support[]) {
    const section = createEmptySection();
    section.name = parameters.section_name;
    section.type = 'phase';
    section.cables_amount = parameters.cable_amount;
    section.cable_name = parameters.conductor;
    section.supports = this.buildSupportsFromProtoV4(protoV4Supports, parameters.conductor);
    const initialCondition = this.buildInitialCondition(parameters);
    section.initial_conditions = [initialCondition];
    section.selected_initial_condition_uuid = initialCondition.uuid;
    return section;
  }

  /**
   * Validates a support field value against known limits and logs errors
   * @param fieldName - Name of the field being validated
   * @param value - Value to validate
   * @param supportIndex - Index of the support (for error reporting)
   * @param supportNumber - Number/name of the support (for error reporting)
   * @returns The validated value (clamped if out of bounds) or null if invalid
   */
  private validateSupportField(
    fieldName: string,
    value: number | null | undefined,
    supportIndex: number,
    supportNumber: string
  ): number | null {
    if (value == null) return null;

    // Check for NaN/Infinity
    if (!Number.isFinite(value)) {
      this.logger.warn(
        `CSV Import Warning: Support ${supportIndex + 1} (${supportNumber || 'N/A'}) - ` +
          `${fieldName} = ${value} is not a finite number (NaN or Infinity). Converted to null.`
      );
      return null;
    }

    const limit = SUPPORT_FIELD_LIMITS[fieldName];
    if (limit && (value < limit.min || value > limit.max)) {
      this.logger.warn(
        `CSV Import Warning: Support ${supportIndex + 1} (${supportNumber || 'N/A'}) - ` +
          `${fieldName} = ${value} is out of bounds [${limit.min}, ${limit.max}]. Value will be clamped.`
      );
      return Math.min(limit.max, Math.max(limit.min, value));
    }

    return value;
  }

  private buildSupportsFromProtoV4(protoV4Supports: ProtoV4Support[], conductor: string): Support[] {
    return protoV4Supports.map((support, index) => {
      const isLastSupport = index === protoV4Supports.length - 1;
      const hasInvalidSpanLength = !support.portée || support.portée === 0;
      const supportId = support.nom || 'N/A';

      // Validate spanLength
      let spanLength: number | null = null;
      if (!isLastSupport) {
        if (hasInvalidSpanLength) {
          this.logger.warn(
            `CSV Import Warning: Support ${index + 1} (${supportId}) has invalid spanLength: ${support.portée}. ` +
              `Expected value between 5-5000m. Converted to null.`
          );
        } else if (support.portée < 5 || support.portée > 5000) {
          this.logger.warn(
            `CSV Import Warning: Support ${index + 1} (${supportId}) - ` +
              `spanLength = ${support.portée} is out of bounds [5, 5000]. Value will be clamped.`
          );
          spanLength = Math.min(5000, Math.max(5, support.portée));
        } else {
          spanLength = support.portée;
        }
      }

      // First validate attachmentHeight, then derive supportFootAltitude from it
      const attachmentHeight = this.validateSupportField('attachmentHeight', support.alt_acc, index, supportId);
      const supportFootAltitude = attachmentHeight != null && attachmentHeight - 30 > 0 ? attachmentHeight - 30 : 0;

      return {
        ...createEmptySupport(),
        uuid: uuidv4(),
        number: support.nom,
        spanLength,
        spanAngle: this.validateSupportField('spanAngle', support.angle_ligne, index, supportId),
        attachmentHeight,
        cableType: conductor,
        armLength: this.validateSupportField('armLength', support.long_bras, index, supportId),
        chainLength: this.validateSupportField('chainLength', support.long_ch, index, supportId),
        chainWeight: this.validateSupportField('chainWeight', support.pds_ch, index, supportId),
        counterWeight: this.validateSupportField('counterWeight', support.ctr_poids, index, supportId),
        chainV: support.ch_en_V,
        chainSurface: this.validateSupportField('chainSurface', support.surf_ch, index, supportId),
        supportFootAltitude
      };
    });
  }

  private buildInitialCondition(parameters: ProtoV4Parameters): InitialCondition {
    return {
      uuid: uuidv4(),
      name: this.translocoService.translate('shared.sections-helpers.ic-default-name'),
      base_parameters: parameters.parameter,
      base_temperature: parameters.temperature_reference,
      cable_pretension: parameters.cra,
      min_temperature: parameters.temp_load,
      max_wind_pressure: parameters.wind_load,
      max_frost_width: parameters.frost_load
    };
  }
}
