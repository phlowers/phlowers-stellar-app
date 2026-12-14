/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { TranslocoService } from '@jsverse/transloco';

import {
  getConformityCableTrackRows,
  getConformityCommonRows
} from '@features/studio/obstacles/presentation/components/conformity/conformity.constantes';
import { getVisibleConformityCommonRows } from '@features/studio/obstacles/presentation/components/conformity/conformity.helpers';
import { ConformityRuleResult } from '@features/studio/obstacles/presentation/components/conformity/conformity.model';
import { ObstacleConformityType } from '@infrastructure/database/entities/catalog-obstacle-configuration.entity';

import { PDF_CONFORMITY_LABEL_KEYS } from './conformity-report.constantes';
import {
  buildAssumptionColumns,
  buildConformityBlocks,
  buildConformityReportFilename,
  buildObstacleColumns
} from './conformity-report.helpers';
import { ConformityReportData } from './conformity-report.interfaces';

// Every label is its own Transloco key
const labels = PDF_CONFORMITY_LABEL_KEYS;
const transloco = { translate: (key: string) => key } as unknown as TranslocoService;

const result: ConformityRuleResult = {
  overhangCableAltitude: 42,
  lateralCableAltitude: 38.456,
  overhangCableLineAxisDistance: 15,
  lateralCableLineAxisDistance: 12,
  overhangDistanceToComply: 5,
  lateralDistanceToComply: 3,
  overhangComplianceAltitude: 7,
  lateralComplianceLineAxisDistance: 4,
  conformityCompliance: false,
  overhangTemperature: 15.4,
  lateralTemperature: -5,
  overhangWindPressure: 0,
  lateralWindPressure: 450,
  overhangMinimalDistance: 6,
  lateralMinimalDistance: 4
};

function createData(overrides: Partial<ConformityReportData> = {}): ConformityReportData {
  return {
    generatedAt: new Date(2026, 11, 10, 14, 5),
    cartouche: {
      author: 'author@example.test',
      studyTitle: 'Fake study',
      studyDescription: '',
      cantonName: 'Canton 1/2',
      comment: '',
      icName: 'IC',
      chargeName: 'Load case',
      chargeDescription: ''
    },
    obstacle: {
      name: 'Oak',
      typeName: 'Isolated tree',
      pointLabel: 'Point 1',
      spanLabel: '12-13',
      referenceSupportLabel: '12',
      distanceToRefSupport: 10,
      altitude: 123.456,
      distanceToLineAxis: null
    },
    assumptions: {
      voltage: '90 KV',
      windZone: '200',
      windMinus: true,
      redZonePresence: false,
      repartitionTemperature: 65,
      lateralDistanceTemperature: 64.6
    },
    conformityType: 'vegetation',
    rules: [
      { value: 'rule_a', label: 'AT' },
      { value: 'rule_b', label: 'CDT' }
    ],
    results: { rule_a: result, rule_b: { ...result, conformityCompliance: true } },
    plot: { obstacle: { name: 'Oak', points: [] }, conformity: {} },
    ruleColors: {},
    ...overrides
  };
}

function buildBlocks(conformityType: ObstacleConformityType) {
  const rows = {
    common: getVisibleConformityCommonRows(getConformityCommonRows(transloco), conformityType),
    minimumCase: getConformityCableTrackRows(transloco)
  };
  return buildConformityBlocks(createData({ conformityType }), rows, labels);
}

describe('conformity report helpers', () => {
  it('should name the file after the title, canton, obstacle and generation time', () => {
    expect(buildConformityReportFilename('Report', createData())).toBe('Report_Canton 1-2_Oak_2026-12-10 14-05.pdf');
  });

  it('should format the obstacle distances with 2 decimals and dash the missing ones', () => {
    const [, right] = buildObstacleColumns(createData(), labels);

    expect(right.map((item) => item.value)).toEqual(['Point 1', '', '12', '10.00 m', '123.46 m', '-']);
  });

  it('should list the assumptions, temperatures without decimals and one conformity per line', () => {
    const [left, right] = buildAssumptionColumns(createData(), labels);

    expect(left.map((item) => item.value)).toEqual(['90 KV', '200', labels.yes, labels.no]);
    expect(right.map((item) => item.value)).toEqual(['', '65 °C', '65 °C', 'AT\nCDT']);
  });

  it('should build one block per checked conformity', () => {
    const blocks = buildBlocks('vegetation');

    expect(blocks.map((block) => block.ruleLabel)).toEqual(['AT', 'CDT']);
    expect(blocks.map((block) => block.table.rows.at(-1)?.values)).toEqual([[labels.no], [labels.yes]]);
    expect(blocks[0].table.rows.at(-1)?.merged).toBe(true);
  });

  it('should list the vegetation rows in order, blank on the side a row does not apply to', () => {
    const [{ table, minimumCaseTable }] = buildBlocks('vegetation');

    expect(table.rows.map((row) => [row.label, ...row.values])).toEqual([
      ['', `AT ${labels.overhang}`, `AT ${labels.lateral}`],
      ['studio.conformity.cable-altitude-label', '42.00 m', '38.46 m'],
      ['studio.conformity.cable-line-axis-distance-label', '15.00 m', '12.00 m'],
      [labels.swingingAngle, '-', '-'],
      ['studio.conformity.distance-to-comply-label', '5.00 m', '3.00 m'],
      ['studio.conformity.compliance-altitude-label', '7.00 m', ''],
      ['studio.conformity.compliance-line-axis-distance-label', '', '4.00 m'],
      [labels.compliance, labels.no]
    ]);
    expect(minimumCaseTable).toBeNull();
  });

  it('should keep only the overhang column, without swinging angle, for an overhang', () => {
    const [{ table }] = buildBlocks('overhang');

    expect(table.rows[0].values).toEqual([`AT ${labels.overhang}`]);
    expect(table.rows.map((row) => row.label)).not.toContain(labels.swingingAngle);
    expect(table.rows.map((row) => row.label)).not.toContain('studio.conformity.compliance-line-axis-distance-label');
  });

  it('should add the minimum distance case of a cable track and hide its compliance border rows', () => {
    const [{ table, minimumCaseTable }] = buildBlocks('cable_track');

    expect(table.rows.map((row) => row.label)).not.toContain('studio.conformity.compliance-altitude-label');
    expect(minimumCaseTable?.rows.slice(1).map((row) => row.values)).toEqual([
      ['15 °C', '-5 °C'],
      ['0 Pa', '450 Pa'],
      ['6.00 m', '4.00 m']
    ]);
  });
});
