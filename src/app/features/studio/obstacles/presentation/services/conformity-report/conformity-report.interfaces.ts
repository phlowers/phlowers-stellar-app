/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import {
  ConformityRuleResult,
  ResultRow
} from '@features/studio/obstacles/presentation/components/conformity/conformity.model';
import { ConformityPlotResponse } from '@features/studio/obstacles/presentation/components/conformity/conformity-plot.model';
import { ObstacleConformityType } from '@infrastructure/database/entities/catalog-obstacle-configuration.entity';
import { BaseReportLabels, StudyCartoucheData } from '@shared/pdf/pdf-report.interfaces';
import { PdfTableModel } from '@shared/pdf/pdf-table.interfaces';

// The checked obstacle point. The distance to the reference support is the entered one; the altitude and the
// line-axis distance are the calculated coordinates drawn in the diagram (absolute altitude, whatever the altitude type)
export interface ConformityReportObstacle {
  name: string;
  typeName: string;
  pointLabel: string;
  spanLabel: string;
  referenceSupportLabel: string;
  distanceToRefSupport: number | null;
  altitude: number | null;
  distanceToLineAxis: number | null;
}

// The form values the results were calculated from
export interface ConformityReportAssumptions {
  voltage: string;
  windZone: string | null;
  windMinus: boolean;
  redZonePresence: boolean;
  repartitionTemperature: number | null;
  lateralDistanceTemperature: number | null;
}

export interface ConformityReportRule {
  value: string;
  label: string;
}

// Data required to generate the conformity distances PDF report
export interface ConformityReportData {
  generatedAt: Date;
  cartouche: StudyCartoucheData;
  obstacle: ConformityReportObstacle;
  assumptions: ConformityReportAssumptions;
  conformityType: ObstacleConformityType;
  // Checked conformities, in the order of the results table
  rules: ConformityReportRule[];
  results: Record<string, ConformityRuleResult>;
  // Graph data of the calculation and catalog color of each rule, for the diagrams
  plot: ConformityPlotResponse;
  ruleColors: Record<string, string>;
}

// Diagram of one checked conformity, as a PNG data URL
export interface ConformityReportDiagram {
  ruleLabel: string;
  image: string;
}

// Rows of the results table as displayed in the form, for the obstacle's conformity type
export interface ConformityReportRows {
  common: ResultRow[];
  minimumCase: ResultRow[];
}

// What is drawn for one checked conformity, kept on a single page
export interface ConformityReportBlock {
  ruleLabel: string;
  table: PdfTableModel;
  // Cable track only
  minimumCaseTable: PdfTableModel | null;
}

// Translated report labels, resolved at report-generation time via TranslocoService
export interface ConformityReportLabels extends BaseReportLabels {
  cartoucheTitle: string;
  canton: string;
  cantonComment: string;
  initialCondition: string;

  obstacleTitle: string;
  obstacleName: string;
  obstaclePoint: string;
  obstacleType: string;
  span: string;
  referenceSupport: string;
  distanceToRefSupport: string;
  altitude: string;
  distanceToLineAxis: string;

  assumptionsTitle: string;
  voltage: string;
  windZone: string;
  windMinus: string;
  redZonePresence: string;
  repartitionTemperature: string;
  lateralDistanceTemperature: string;
  conformities: string;

  verificationTitle: string;
  conformity: string;
  overhang: string;
  lateral: string;
  swingingAngle: string;
  compliance: string;
  unknownCompliance: string;
  minimumCaseTitle: string;
  yes: string;
  no: string;

  diagramTitle: string;
}
