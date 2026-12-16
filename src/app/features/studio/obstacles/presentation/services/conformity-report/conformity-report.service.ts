/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { FileExportService } from '@core/services/file-export/file-export.service';
import { NotificationService } from '@core/services/notification/notification.service';
import {
  getConformityCableTrackRows,
  getConformityCommonRows
} from '@features/studio/obstacles/presentation/components/conformity/conformity.constantes';
import { getVisibleConformityCommonRows } from '@features/studio/obstacles/presentation/components/conformity/conformity.helpers';
import { renderConformityImage } from '@features/studio/obstacles/presentation/components/conformity/helpers/createConformityPlot';
import { getDateLocale } from '@shared/helpers/modification-date.helpers';
import { PdfBaseService } from '@shared/pdf/pdf-base.service';
import { buildReportLabels, drawPageFooters, generatePdfReport } from '@shared/pdf/pdf-primitives.helpers';

import {
  CONFORMITY_REPORT_FILE_PICKER_TYPES,
  CONFORMITY_REPORT_IMAGE_SIZE,
  PDF_CONFORMITY_LABEL_KEYS
} from './conformity-report.constantes';
import { buildConformityReportFilename, drawConformityReport } from './conformity-report.helpers';
import { ConformityReportData, ConformityReportDiagram, ConformityReportLabels } from './conformity-report.interfaces';

// Service responsible for generating the conformity distances PDF report
@Injectable({ providedIn: 'root' })
export class ConformityReportService extends PdfBaseService {
  private readonly notificationService = inject(NotificationService);
  private readonly translocoService = inject(TranslocoService);
  private readonly fileExportService = inject(FileExportService);

  // Generates the report and saves it where the user chooses. The picker opens before the build, from the click:
  // the font loading and the diagrams can outlast the user activation, after which the browser refuses the picker
  async generateReport(data: ConformityReportData): Promise<void> {
    const translate = (key: string): string => this.translocoService.translate(key);
    const labels = buildReportLabels<ConformityReportLabels>(translate, PDF_CONFORMITY_LABEL_KEYS);
    const filename = buildConformityReportFilename(labels.reportTitle, data);

    await generatePdfReport({
      logger: this.logger,
      notificationService: this.notificationService,
      translate,
      errorLogMessage: 'Failed to generate conformity distances report',
      successKey: 'common.report-generated-successfully-label',
      errorKey: 'common.failed-to-generate-report',
      pickDestination: async () => {
        const target = await this.fileExportService.pickTarget(filename, {
          mimeType: 'application/pdf',
          pickerTypes: CONFORMITY_REPORT_FILE_PICKER_TYPES
        });
        return target === 'cancelled' ? target : (doc) => this.fileExportService.write(target, doc.output('blob'));
      },
      build: async () => {
        const doc = await this.createDoc();
        const rows = {
          common: getVisibleConformityCommonRows(getConformityCommonRows(this.translocoService), data.conformityType),
          minimumCase: getConformityCableTrackRows(this.translocoService)
        };

        const diagrams = await this.renderDiagrams(data);
        const date = data.generatedAt.toLocaleDateString(getDateLocale(this.translocoService.getActiveLang()));

        drawConformityReport(doc, date, data, rows, diagrams, labels);
        drawPageFooters(doc, labels.pageLabel);

        return { doc, filename };
      }
    });
  }

  // One diagram per checked conformity, each showing that conformity alone, with its legend
  private renderDiagrams(data: ConformityReportData): Promise<ConformityReportDiagram[]> {
    const cablePointsLabel = this.translocoService.translate('studio.conformity.cable-points-legend');
    return Promise.all(
      data.rules.map(async (rule) => ({
        ruleLabel: rule.label,
        image: await renderConformityImage(
          data.plot,
          {
            selectedRuleTypes: [rule.value],
            ruleColors: data.ruleColors,
            conformityType: data.conformityType,
            ruleLabels: { [rule.value]: rule.label },
            cablePointsLabel,
            showLegend: true
          },
          CONFORMITY_REPORT_IMAGE_SIZE
        )
      }))
    );
  }
}
