import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { TabsModule } from 'primeng/tabs';
import { switchMap } from 'rxjs';
import {
  DOCUMENTATION_TABS,
  MANUAL_PDF_DOWNLOAD_FILE_NAME,
  ONLINE_MANUAL_URL,
  SHAREPOINT_ITEM_KEYS,
  SHAREPOINT_URL,
  UNKNOWN_PDF_INFO
} from '@features/instruction-manual/infrastructure/services/instruction-manual.constantes';
import { InstructionManualService } from '@features/instruction-manual/infrastructure/services/instruction-manual.service';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { CardComponent } from '@src/app/shared/components/atoms/card/card.component';
import { BYTES_PER_MEGABYTE } from '@shared/constants/byte-units.constantes';
import { environment } from '@src/environments/environment';

/**
 * Documentation portal page. Its "User manual" tab (opened by default) offers the manual as a downloadable PDF, as an
 * online site and links to the Celeste SharePoint; the "Information notice" and "Accessibility" tabs hold the legal
 * documents.
 */
@Component({
  selector: 'app-instruction-manual',
  imports: [DatePipe, TranslocoModule, TabsModule, ButtonComponent, IconComponent, CardComponent],
  templateUrl: './instruction-manual.component.html',
  styleUrl: './instruction-manual.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InstructionManualComponent {
  private readonly transloco = inject(TranslocoService);
  private readonly instructionManualService = inject(InstructionManualService);

  private readonly activeLang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang()
  });

  readonly appName = environment.appName;
  readonly pdfFileName = MANUAL_PDF_DOWNLOAD_FILE_NAME;
  readonly onlineManualUrl = ONLINE_MANUAL_URL;
  readonly sharepointUrl = SHAREPOINT_URL;
  readonly sharepointItemKeys = SHAREPOINT_ITEM_KEYS;
  readonly tabs = DOCUMENTATION_TABS;
  readonly pdfUrl = computed(() => this.instructionManualService.getPdfUrl(this.activeLang()));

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
