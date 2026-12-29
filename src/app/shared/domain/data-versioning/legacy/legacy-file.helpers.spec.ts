/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { describe, expect, it } from 'vitest';
import { upgradeLegacySection, upgradeLegacyStudy } from './legacy-file.helpers';

const GEOLOCATED_SECTION = {
  start_latitude: 48.85,
  start_longitude: 2.35,
  start_azimuth: 120,
  mean_reprojection_diff_meters: 1.2,
  position_error_meters: 3,
  supports: [{ name: 'S1', footLatitude: 48.1, footLongitude: 2.1, spanAzimut: 90 }]
};

const PRE_V9_SECTION = {
  ...GEOLOCATED_SECTION,
  lit_code: 'LIT-1',
  lit_name: 'Lit one',
  branch_idr: 'BR-1',
  link_name: 'LINK-1',
  branch_name: 'Branch one',
  cm_adr: 'CM',
  gmr_adr: 'GMR',
  eel_adr: 'EEL',
  cm_idr: 'x',
  gmr_idr: 'y',
  eel_idr: 'z',
  maintenance_center_names: ['a'],
  regional_maintenance_center_names: ['b']
};

const V9_SECTION = {
  ...GEOLOCATED_SECTION,
  lit_idr: 'LIT-1',
  lit_adr: 'Lit one',
  branch_code: 'BR-1',
  link_code: 'LINK-1',
  link_name: 'Link address',
  branch_name: 'Branch one',
  cm_adr: 'CM',
  cm_idr: 'x'
};

describe('upgradeLegacySection', () => {
  it('applies the V9 then V10 renames and removals to a pre-V9 section', () => {
    const upgraded = upgradeLegacySection(PRE_V9_SECTION);

    expect(upgraded).toMatchObject({
      lit_idr: 'LIT-1',
      lit_adr: 'Lit one',
      branch_idr: 'BR-1',
      link_idr: 'LINK-1',
      branch_adr: 'Branch one',
      cm_designation: 'CM',
      gmr_designation: 'GMR',
      eel_designation: 'EEL'
    });
    for (const obsolete of [
      'lit_code',
      'lit_name',
      'branch_code',
      'link_code',
      'link_name',
      'branch_name',
      'cm_adr',
      'gmr_adr',
      'eel_adr',
      'cm_idr',
      'gmr_idr',
      'eel_idr',
      'maintenance_center_names',
      'regional_maintenance_center_names'
    ]) {
      expect(upgraded).not.toHaveProperty(obsolete);
    }
  });

  it('applies only the V10 renames to a V9 section', () => {
    const upgraded = upgradeLegacySection(V9_SECTION);

    expect(upgraded).toMatchObject({
      lit_idr: 'LIT-1',
      lit_adr: 'Lit one',
      branch_idr: 'BR-1',
      link_idr: 'LINK-1',
      link_adr: 'Link address',
      branch_adr: 'Branch one',
      cm_designation: 'CM'
    });
    expect(upgraded).not.toHaveProperty('link_code');
    expect(upgraded).not.toHaveProperty('cm_idr');
  });

  it('renames a lone branch_name to branch_adr (V9 epoch)', () => {
    const upgraded = upgradeLegacySection({ ...GEOLOCATED_SECTION, branch_name: 'Branch one' });

    expect(upgraded['branch_adr']).toBe('Branch one');
    expect(upgraded).not.toHaveProperty('branch_name');
  });

  it('drops the supports that are not objects instead of turning them into supports', () => {
    const upgraded = upgradeLegacySection({
      ...GEOLOCATED_SECTION,
      supports: [null, { name: 'S1', footLatitude: 48.1 }, 'x', [1]]
    });

    expect(upgraded['supports']).toEqual([{ name: 'S1', footLatitude: null, footLongitude: null, spanAzimut: null }]);
  });

  it('reads a lone link_name as the V9 liaison address', () => {
    const upgraded = upgradeLegacySection({ ...GEOLOCATED_SECTION, link_name: 'Link address' });

    expect(upgraded['link_adr']).toBe('Link address');
    expect(upgraded).not.toHaveProperty('link_name');
    expect(upgraded).not.toHaveProperty('link_idr');
  });

  it('keeps the final-nomenclature keys untouched and still strips the geolocation', () => {
    const final = {
      ...GEOLOCATED_SECTION,
      lit_idr: 'LIT-1',
      link_idr: 'LINK-1',
      cm_designation: 'CM',
      name: 'Section'
    };
    const upgraded = upgradeLegacySection(final);

    expect(upgraded).toMatchObject({ lit_idr: 'LIT-1', link_idr: 'LINK-1', cm_designation: 'CM', name: 'Section' });
  });

  it('always strips the geolocation, whatever the epoch', () => {
    for (const section of [PRE_V9_SECTION, V9_SECTION, GEOLOCATED_SECTION]) {
      const upgraded = upgradeLegacySection(section);

      expect(upgraded).not.toHaveProperty('start_latitude');
      expect(upgraded).not.toHaveProperty('start_longitude');
      expect(upgraded).not.toHaveProperty('mean_reprojection_diff_meters');
      expect(upgraded['start_azimuth']).toBeNull();
      expect(upgraded['position_error_meters']).toBeNull();
      expect(upgraded['supports']).toEqual([{ name: 'S1', footLatitude: null, footLongitude: null, spanAzimut: null }]);
    }
  });

  it('is idempotent and does not mutate its input', () => {
    const snapshot = structuredClone(PRE_V9_SECTION);
    const once = upgradeLegacySection(PRE_V9_SECTION);

    expect(PRE_V9_SECTION).toEqual(snapshot);
    expect(upgradeLegacySection(once)).toEqual(once);
  });

  it('does not overwrite a final key already present when its legacy source is still there', () => {
    const upgraded = upgradeLegacySection({ lit_idr: 'FINAL', lit_code: 'OLD' });

    expect(upgraded['lit_idr']).toBe('FINAL');
    expect(upgraded).not.toHaveProperty('lit_code');
  });
});

describe('upgradeLegacyStudy', () => {
  it('upgrades every section and keeps the study-level fields', () => {
    const upgraded = upgradeLegacyStudy({
      uuid: 'study-1',
      title: 'Study',
      sections: [PRE_V9_SECTION, V9_SECTION, 'not-a-section']
    });

    const sections = upgraded['sections'] as Record<string, unknown>[];
    expect(upgraded).toMatchObject({ uuid: 'study-1', title: 'Study' });
    expect(sections[0]).toMatchObject({ lit_idr: 'LIT-1', link_idr: 'LINK-1' });
    expect(sections[1]).toMatchObject({ link_idr: 'LINK-1', link_adr: 'Link address' });
    expect(sections[2]).toBe('not-a-section');
  });

  it('returns a study without sections unchanged', () => {
    const study = { uuid: 'study-1' };

    expect(upgradeLegacyStudy(study)).toEqual(study);
  });
});
