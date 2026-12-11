import { Support } from '@shared/domain/models/support.model';
import type { CatalogObstacleWindZoneEntity } from '@infrastructure/database/entities/catalog-obstacle-wind-zone.entity';
import {
  CONFORMITY_HELP_IMAGE_EN,
  CONFORMITY_HELP_IMAGE_FR,
  CONFORMITY_HELP_TYPES,
  HIDDEN_RESULT_KEYS_BY_CONFORMITY_TYPE
} from './conformity.constantes';
import { ResultRow } from './conformity.model';

/** Hides the rows not displayed for the chart type (compliance border rows for cable-track and overhang). */
export function getVisibleConformityCommonRows(
  rows: readonly ResultRow[],
  conformityType: string | null | undefined
): ResultRow[] {
  const hiddenKeys = conformityType ? HIDDEN_RESULT_KEYS_BY_CONFORMITY_TYPE[conformityType] : undefined;
  if (!hiddenKeys) return [...rows];
  return rows.filter((row) => !hiddenKeys.some((key) => key === row.overhangKey || key === row.lateralKey));
}

/**
 * Width (m) of the overhang conformity zone: 2 times the arm length of the obstacle's support.
 * Returns `undefined` when the arm length is unknown or zero, so the engine keeps its default width.
 */
export function computeOverhangZoneWidth(supports: readonly Support[], supportUuid: string): number | undefined {
  const armLength = supports.find((s) => s.uuid === supportUuid)?.armLength;
  if (!armLength) return undefined;
  return 2 * Math.abs(armLength);
}

export function getEffectiveWindPressure(
  windZones: readonly CatalogObstacleWindZoneEntity[],
  windZoneLabel: string | null | undefined,
  redZonePresence: boolean
): number | null {
  const zone = windZones.find((windZone) => windZone.label === windZoneLabel);
  if (!zone) return null;
  return redZonePresence ? zone.red_zone : zone.normal;
}

/** Read-only electric tension shown in the conformity-style forms; "-" when the section has none. */
export function getElectricTensionLabel(voltage: string | null | undefined): string {
  return voltage ?? '-';
}

/**
 * Returns the path of the conformity distances diagram matching a language.
 * @param lang Active language code (e.g. `fr`, `en`).
 * @returns The French diagram for `fr`, the English one for any other language.
 */
export function getConformityHelpImage(lang: string): string {
  return lang === 'fr' ? CONFORMITY_HELP_IMAGE_FR : CONFORMITY_HELP_IMAGE_EN;
}

/** Whether the conformity type offers the help diagram (`vegetation` and `cable_track` only). */
export function hasConformityHelp(conformityType: string | null | undefined): boolean {
  return !!conformityType && CONFORMITY_HELP_TYPES.includes(conformityType);
}
