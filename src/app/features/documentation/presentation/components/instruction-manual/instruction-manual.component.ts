import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { catchError, of, switchMap } from 'rxjs';
import {
  MANUAL_PDF_DOWNLOAD_FILE_NAME,
  ONLINE_MANUAL_URL,
  UNKNOWN_PDF_INFO
} from '@features/documentation/infrastructure/services/instruction-manual.constantes';
import { DocumentationContentService } from '@features/documentation/infrastructure/services/documentation-content.service';
import { ExternalLink } from '@features/documentation/infrastructure/services/documentation-content.interfaces';
import { InstructionManualService } from '@features/documentation/infrastructure/services/instruction-manual.service';
import { ExternalLinkCardComponent } from '@features/documentation/presentation/components/external-link-card/external-link-card.component';
import { LoggerService } from '@services/logger/logger.service';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { CardComponent } from '@src/app/shared/components/atoms/card/card.component';
import { BYTES_PER_MEGABYTE } from '@shared/constants/byte-units.constantes';

/**
 * Content of the "User manual" tab of the documentation page: the manual as a downloadable PDF and as an online site,
 * followed by one card per link of `external-links.<lang>.json` (e.g. the Celeste SharePoint).
 */
@Component({
  selector: 'app-instruction-manual',
  imports: [DatePipe, TranslocoModule, ButtonComponent, IconComponent, CardComponent, ExternalLinkCardComponent],
  templateUrl: './instruction-manual.component.html',
  styleUrl: './instruction-manual.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InstructionManualComponent {
  private readonly transloco = inject(TranslocoService);
  private readonly instructionManualService = inject(InstructionManualService);
  private readonly contentService = inject(DocumentationContentService);
  private readonly logger = inject(LoggerService);

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang()
  });

  readonly pdfFileName = MANUAL_PDF_DOWNLOAD_FILE_NAME;
  readonly onlineManualUrl = ONLINE_MANUAL_URL;
  readonly pdfUrl = computed(() => this.instructionManualService.getPdfUrl(this.activeLang()));

  /** Link cards of the active language; empty while loading or when the links file cannot be loaded. */
  readonly links = toSignal(
    toObservable(this.activeLang).pipe(
      switchMap((lang) =>
        this.contentService.getLinks(lang).pipe(
          catchError((error: unknown) => {
            this.logger.error('Unable to load the documentation links', error);
            return of<ExternalLink[]>([]);
          })
        )
      )
    ),
    { initialValue: [] as ExternalLink[] }
  );

  readonly pdfInfo = toSignal(
    toObservable(this.pdfUrl).pipe(switchMap((url) => this.instructionManualService.getPdfInfo(url))),
    { initialValue: UNKNOWN_PDF_INFO }
  );

  /** PDF size rounded to the megabyte, in the number format of the active language. */
  readonly pdfSize = computed(() => {
    const sizeBytes = this.pdfInfo().sizeBytes;

    if (sizeBytes === null) {
      return null;
    }

    return new Intl.NumberFormat(this.activeLang(), {
      style: 'unit',
      unit: 'megabyte',
      maximumFractionDigits: 1
    }).format(sizeBytes / BYTES_PER_MEGABYTE);
  });
}
