import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { v4 as uuidv4 } from 'uuid';
import { LoggerService } from '@core/services/logger/logger.service';
import { NotificationService } from '@core/services/notification/notification.service';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import {
  applyStationImport,
  hasStationCoordinates,
  parseStationFile
} from '@features/studio/field-measuring/presentation/station-import.helpers';
import { StationImportService } from '@features/studio/field-measuring/presentation/services/station-import/station-import.service';

/**
 * Button importing a station (measuring device) file into the field measure: it opens the native file picker, then
 * pre-fills the measure from the chosen file.
 *
 * The button is always enabled and a click alone never changes the measure. The import is atomic: a file that is
 * unreadable or not compliant leaves the measure untouched and is reported with an error toast, the technical detail
 * going to the logger. When several files are chosen one after the other, only the last selection counts: the
 * outcome (import or error) of an earlier file still being read is ignored. Shared by the PAPOTO and PEP forms, as
 * the file feeds both of them.
 */
@Component({
  selector: 'app-station-import-button',
  imports: [ButtonComponent, TranslocoPipe],
  templateUrl: './station-import-button.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StationImportButtonComponent {
  /** Field measure data model bound two-way; replaced by the imported one. */
  measureData = model.required<FieldMeasure>();

  /** Unique per instance: the PAPOTO and PEP forms can both embed the button. */
  readonly inputId = `station-import-file-${uuidv4()}`;

  private readonly spanService = inject(PlotSpanService);
  private readonly stationImport = inject(StationImportService);
  private readonly logger = inject(LoggerService);
  private readonly notificationService = inject(NotificationService);
  private readonly translocoService = inject(TranslocoService);
  /** Rank of the latest file selection, to ignore the outcome of an earlier one that completes late. */
  private lastSelection = 0;

  /** Clears the file input value so that the same file can be selected again. */
  clearFileInput(event: Event): void {
    (event.target as HTMLInputElement).value = '';
  }

  /** Reads the chosen file and, when it is compliant and still the latest selection, applies it onto the measure. */
  async onFileSelected(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const selection = ++this.lastSelection;

    let text: string;
    try {
      text = await file.text();
    } catch (error) {
      if (selection === this.lastSelection) this.reportError('Failed to read the station file', error);
      return;
    }
    if (selection !== this.lastSelection) return;

    const result = parseStationFile(text);
    if (!result.ok) {
      this.reportError(`Station file rejected (${result.reason})`, result.detail);
      return;
    }
    const supports = this.spanService.section()?.supports ?? [];
    if (hasStationCoordinates(result.payload)) {
      this.stationImport.markCoordinatesSupplied(this.measureData().uuid);
    }
    this.measureData.update((measure) => applyStationImport(measure, result.payload, supports));
  }

  /** Logs the technical detail and shows the user the generic non-compliance message. */
  private reportError(message: string, detail: unknown): void {
    this.logger.error(message, detail);
    this.notificationService.error(
      this.translocoService.translate('field-measuring.notifications.station-import-error')
    );
  }
}
