import { Injectable } from '@angular/core';

/**
 * Hand-over between the station import (PAPOTO / PEP forms) and the field measure header: the header must know that
 * the longitude, latitude and azimuth of a measure were supplied by an import, even when they equal the current ones,
 * so that it does not replace them by the study localization.
 */
@Injectable({ providedIn: 'root' })
export class StationImportService {
  private suppliedCoordinatesUuid: string | null = null;

  /**
   * Records that the import being applied supplies the coordinates of a measure. To call before the imported measure
   * is published.
   * @param uuid - UUID of the imported measure
   */
  markCoordinatesSupplied(uuid: string): void {
    this.suppliedCoordinatesUuid = uuid;
  }

  /**
   * Whether an import supplied the coordinates of a measure since the previous call. Reading resets the record, so
   * an import is taken into account by a single update of the measure.
   * @param uuid - UUID of the measure
   * @returns `true` when the last import supplied coordinates for this measure
   */
  consumeCoordinatesSupplied(uuid: string): boolean {
    const supplied = this.suppliedCoordinatesUuid === uuid;
    this.suppliedCoordinatesUuid = null;
    return supplied;
  }
}
