import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { PlotSpanService } from '@services/plot/plot-span.service';
import { PlotOptionsService } from '@services/plot/plot-options.service';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { isEqual } from 'lodash';
import { formatSpanLabel, getSpanLocalization } from '../../helpers';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { NotificationService } from '@services/notification/notification.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { GeopositioningService } from '@services/geopositioning/geopositioning.service';
import { LoggerService } from '@core/services/logger/logger.service';
import { StationImportService } from '@features/studio/field-measuring/presentation/services/station-import/station-import.service';

@Component({
  selector: 'app-header',
  imports: [
    FormsModule,
    SelectModule,
    InputTextModule,
    InputGroupModule,
    InputGroupAddonModule,
    IconComponent,
    TranslocoModule
  ],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
/** Header component for field measuring, handling span selection and altitude computation. */
export class HeaderComponent {
  /** Current field measure data. */
  measureData = input.required<FieldMeasure>();
  /** Emits when a field value changes. */
  fieldChange = output<{
    field: keyof FieldMeasure;
    value: FieldMeasure[keyof FieldMeasure];
  }>();

  readonly spans = computed<{ label: string; value: number[]; supports: number[] }[]>(() => {
    const section = this.spanService.section();
    const supports = section?.supports ?? [];
    const spanAmount = Math.max(supports.length - 1, 0);
    return Array.from({ length: spanAmount }, (_, index) => ({
      label: formatSpanLabel(section, [index, index + 1]),
      value: [index, index + 1],
      supports: [index, index + 1]
    }));
  });

  selectedSpan = signal<number[] | null>(null);

  private hasCalculatedInitialAltitude = false;
  private readonly previousSpan = signal<number[] | null>(null);
  /** Measure and span/reference support the localization was last resolved for. */
  private localizationSource: { uuid: string; key: string } | null = null;
  /** Longitude/latitude/azimuth seen on the previous run of the localization effect. */
  private observedCoordinates: { uuid: string; values: (number | null)[] } | null = null;

  private readonly spanService = inject(PlotSpanService);
  private readonly plotOptionsService = inject(PlotOptionsService);
  private readonly notificationService = inject(NotificationService);
  private readonly translocoService = inject(TranslocoService);
  private readonly workerPythonService = inject(WorkerPythonService);
  private readonly geopositioning = inject(GeopositioningService);
  private readonly stationImport = inject(StationImportService);
  private readonly workerReady = toSignal(this.workerPythonService.ready$, { initialValue: false });
  private readonly logger = inject(LoggerService);

  constructor() {
    // Initialize span to first available span if measureData has no span set,
    // and calculate altitude if span exists but altitude is null
    effect(() => {
      const spans = this.spans();
      const currentSpan = this.measureData().span;
      const currentAltitude = this.measureData().altitude;

      // If spans are available and no span is set in measureData, set the first one
      if (spans.length > 0 && !currentSpan) {
        this.onSpanChange(spans[0].value);
        return;
      }

      // If span exists but altitude is null, calculate altitude once (handles load from saved data)
      if (
        !this.hasCalculatedInitialAltitude &&
        currentSpan &&
        Array.isArray(currentSpan) &&
        currentSpan.length === 2 &&
        currentAltitude === null
      ) {
        this.hasCalculatedInitialAltitude = true;
        this.calculateAltitude(currentSpan);
      }
    });

    // Calculate altitude when measureData.span changes
    effect(() => {
      const span = this.measureData().span;
      if (!Array.isArray(span) || span.length !== 2 || isEqual(span, this.previousSpan())) {
        return;
      }
      const isFirstSpan = this.previousSpan() === null;
      this.previousSpan.set(span);
      // A measure loaded with its span keeps its saved altitude: opening it must not count as an edit.
      // A missing altitude is filled by the effect above.
      if (isFirstSpan) {
        return;
      }
      // Only recalculate if the span actually changed (not just a re-render)
      // This prevents unnecessary recalculations
      this.calculateAltitude(span);
    });

    // Fill longitude/latitude/azimuth from the study when the span or reference support changes
    effect(() => {
      const { uuid, span, leftSupport, longitude, latitude, azimuth } = this.measureData();
      // Updated on every run so the comparison below only sees changes made with the support change itself
      const previousCoordinates = this.observedCoordinates;
      this.observedCoordinates = { uuid, values: [longitude, latitude, azimuth] };
      // Read on every run so that an import is only taken into account by the update that carries it
      const importedCoordinates = this.stationImport.consumeCoordinatesSupplied(uuid);
      if (span?.length !== 2 || !this.workerReady()) {
        return;
      }
      const key = JSON.stringify([span, leftSupport]);
      const previous = this.localizationSource;
      // Coordinates supplied by an import, or changed since the previous run, are deliberate: they must not be
      // overwritten by the study localization, even when they equal the current ones (imported with a new support).
      const coordinatesSupplied =
        previous?.uuid === uuid &&
        (importedCoordinates ||
          (previousCoordinates?.uuid === uuid && !isEqual(previousCoordinates.values, [longitude, latitude, azimuth])));
      if (previous?.uuid === uuid && previous.key === key) {
        // A localization still being resolved would overwrite them when it completes: make it stale
        if (coordinatesSupplied) {
          this.localizationSource = { uuid, key };
        }
        return;
      }
      this.localizationSource = { uuid, key };
      // Supplied coordinates are kept: only a support change alone refills them
      if (coordinatesSupplied) {
        return;
      }
      // Keep the values of a loaded measure that already has a localization
      if (previous?.uuid !== uuid && [longitude, latitude, azimuth].some((value) => value !== null)) {
        return;
      }
      untracked(() => void this.fillLocalization(span, leftSupport));
    });
  }

  onSpanChange(span: number[]): void {
    // Emit field change for span
    this.onFieldChange('span', span);
    this.onFieldChange('leftSupport', null);

    // Calculate and update altitude
    this.calculateAltitude(span);
  }

  private calculateAltitude(span: number[]): void {
    const section = this.spanService.section();
    if (!section?.supports) {
      return;
    }

    const supports = section.supports;
    const [leftSupportIndex, rightSupportIndex] = span;

    const leftSupport = supports[leftSupportIndex];
    const rightSupport = supports[rightSupportIndex];

    if (
      !leftSupport ||
      !rightSupport ||
      leftSupport.attachmentHeight === null ||
      rightSupport.attachmentHeight === null
    ) {
      return;
    }

    // Calculate mid value
    const midValue = (leftSupport.attachmentHeight + rightSupport.attachmentHeight) / 2;

    // Only update if the altitude has actually changed to prevent infinite loops
    const currentAltitude = untracked(() => this.measureData().altitude);
    if (currentAltitude !== midValue) {
      this.onFieldChange('altitude', midValue);
    }
  }

  private async fillLocalization(span: number[], referenceSupport: string | null): Promise<void> {
    const source = this.localizationSource;
    const section = this.spanService.section();
    let localization: ReturnType<typeof getSpanLocalization> = null;
    if (section) {
      try {
        const resolved = await this.geopositioning.resolveLocalization(section);
        if (resolved) {
          localization = getSpanLocalization(resolved, section, span, referenceSupport);
        }
      } catch (error) {
        this.logger.error('Failed to compute the field measure localization', error);
      }
    }
    // Ignore a result made stale by a newer span/reference support selection
    if (source !== this.localizationSource) {
      return;
    }
    if (!localization) {
      this.notificationService.info(
        this.translocoService.translate('field-measuring.header.localization-not-available')
      );
      return;
    }
    this.onFieldChange('longitude', localization.longitude);
    this.onFieldChange('latitude', localization.latitude);
    this.onFieldChange('azimuth', localization.azimuth);
  }

  onFieldChange(field: keyof FieldMeasure, value: FieldMeasure[keyof FieldMeasure]): void {
    this.fieldChange.emit({ field, value });
  }
}
