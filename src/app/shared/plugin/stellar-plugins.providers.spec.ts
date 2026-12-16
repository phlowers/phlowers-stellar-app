/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TestBed } from '@angular/core/testing';
import { STELLAR_PLUGINS } from '@shared/plugin/stellar-plugin.constantes';
import { validateStellarPlugins } from '@shared/plugin/stellar-plugin.helpers';
import { STELLAR_PLUGIN_PROVIDERS } from '@shared/plugin/stellar-plugins.providers';
import { ENABLED_STELLAR_PLUGIN_PROVIDERS } from '@plugins/stellar-plugins.config';

/** Manifests declared by the enabled providers, so the spec holds whichever plugins (even none) are enabled. */
const expectedPlugins = ENABLED_STELLAR_PLUGIN_PROVIDERS.flatMap((provider) =>
  typeof provider === 'object' && provider !== null && 'provide' in provider && provider.provide === STELLAR_PLUGINS
    ? [(provider as { useValue: unknown }).useValue]
    : []
);

describe('STELLAR_PLUGIN_PROVIDERS', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...STELLAR_PLUGIN_PROVIDERS] });
  });

  it('should register exactly the enabled plugins, in order', () => {
    expect(TestBed.inject(STELLAR_PLUGINS)).toEqual(expectedPlugins);
  });

  it('should only register valid plugins', () => {
    expect(validateStellarPlugins(TestBed.inject(STELLAR_PLUGINS)).errors).toEqual([]);
  });

  it('should not ship the example tool', () => {
    expect(TestBed.inject(STELLAR_PLUGINS).map((plugin) => plugin.id)).not.toContain('hello-world');
  });
});
