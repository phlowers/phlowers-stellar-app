/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
  OBSTACLE_DISTANCES_HELP_IMAGE_EN,
  OBSTACLE_DISTANCES_HELP_IMAGE_FR
} from '@features/studio/obstacles/presentation/components/obstaclesForm/obstaclesForm.component.constantes';

/**
 * Returns the path of the obstacle distances diagram matching a language.
 * @param lang Active language code (e.g. `fr`, `en`).
 * @returns The French diagram for `fr`, the English one for any other language.
 */
export const getObstacleDistancesHelpImage = (lang: string): string =>
  lang === 'fr' ? OBSTACLE_DISTANCES_HELP_IMAGE_FR : OBSTACLE_DISTANCES_HELP_IMAGE_EN;
