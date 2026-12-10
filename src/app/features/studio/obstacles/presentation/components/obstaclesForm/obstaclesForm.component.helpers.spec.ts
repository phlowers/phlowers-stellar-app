/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { describe, expect, it } from 'vitest';
import {
  OBSTACLE_DISTANCES_HELP_IMAGE_EN,
  OBSTACLE_DISTANCES_HELP_IMAGE_FR
} from '@features/studio/obstacles/presentation/components/obstaclesForm/obstaclesForm.component.constantes';
import { getObstacleDistancesHelpImage } from '@features/studio/obstacles/presentation/components/obstaclesForm/obstaclesForm.component.helpers';

describe('obstaclesForm helpers', () => {
  describe('getObstacleDistancesHelpImage', () => {
    it('returns the French svg for fr', () => {
      expect(getObstacleDistancesHelpImage('fr')).toBe(OBSTACLE_DISTANCES_HELP_IMAGE_FR);
    });

    it('returns the English svg for en and for any other language', () => {
      expect(getObstacleDistancesHelpImage('en')).toBe(OBSTACLE_DISTANCES_HELP_IMAGE_EN);
      expect(getObstacleDistancesHelpImage('de')).toBe(OBSTACLE_DISTANCES_HELP_IMAGE_EN);
      expect(getObstacleDistancesHelpImage('')).toBe(OBSTACLE_DISTANCES_HELP_IMAGE_EN);
    });
  });
});
