/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { Provider } from '@angular/core';

/**
 * Plugins enabled in this build, in menu order.
 * To enable a plugin, import its manifest and `provideStellarPlugin` from the plugin contract,
 * then append `...provideStellarPlugin(MY_PLUGIN)`.
 */
export const ENABLED_STELLAR_PLUGIN_PROVIDERS: Provider[] = [];
