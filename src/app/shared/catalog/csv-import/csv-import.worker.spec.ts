/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import Papa from 'papaparse';
import { createSHA256 } from 'hash-wasm';
import type { CsvImportWorkerResponse } from './csv-import.worker.interfaces';
import { CatalogIntegrityError } from './csv-import.errors';

const LIVE_TABLE_NAMES = [
  'catSupportAttachments',
  'catCables',
  'catChains',
  'catLines',
  'catMaintenance',
  'catObstacleTypes',
  'catObstacleConfigurations',
  'catObstacleRuleDefinitions',
  'catObstacleDistances',
  'catObstacleWindZones',
  'catObstacleConformityConfig'
];

const dexieState = vi.hoisted(() => {
  function createTableMock() {
    const deletedKeys = new Set<unknown>();
    const tableMock = {
      clear: vi.fn(function () {
        deletedKeys.clear();
        return Promise.resolve(undefined);
      }),
      bulkGet: vi.fn().mockResolvedValue([]),
      bulkPut: vi.fn().mockResolvedValue(undefined),
      bulkAdd: vi.fn().mockResolvedValue(undefined),
      put: vi.fn().mockResolvedValue(undefined),
      bulkDelete: vi.fn(function (keys: unknown[]) {
        keys.forEach((key) => deletedKeys.add(key));
        return Promise.resolve(undefined);
      }),
      toArray: vi.fn().mockResolvedValue([]),
      // Primary key = position within the full `toArray()` result, so it stays
      // stable across batches even when rows carry no `id` field of their own.
      limit: vi.fn(function (n: number) {
        const eachFn = async (callback: (row: unknown, cursor: { primaryKey: unknown }) => void) => {
          const allRows = await tableMock.toArray();
          const remaining = (allRows as unknown[])
            .map((row, index) => ({ row, index }))
            .filter(({ index }) => !deletedKeys.has(index));
          const toProcess = remaining.slice(0, n);
          for (const { row, index } of toProcess) {
            callback(row, { primaryKey: index });
          }
        };
        return { each: eachFn };
      })
    };
    return tableMock;
  }
  const liveTableNames = [
    'catSupportAttachments',
    'catCables',
    'catChains',
    'catLines',
    'catMaintenance',
    'catObstacleTypes',
    'catObstacleConfigurations',
    'catObstacleRuleDefinitions',
    'catObstacleDistances',
    'catObstacleWindZones',
    'catObstacleConformityConfig'
  ];
  // One independent mock instance per live table AND per staging_<table>
  // counterpart, so promotion (staging -> live) can be asserted precisely
  // instead of sharing a single mock across every table name.
  const tables: Record<string, ReturnType<typeof createTableMock>> = { metadata: createTableMock() };
  for (const name of liveTableNames) {
    tables[name] = createTableMock();
    tables[`staging_${name}`] = createTableMock();
  }
  return {
    open: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
    transaction: vi.fn(async (..._args: unknown[]) => {
      const cb = _args[2] as () => Promise<void>;
      await cb();
    }),
    tables
  };
});

vi.mock('dexie', () => {
  class DexieMock {
    open = dexieState.open;
    close = dexieState.close;
    transaction = dexieState.transaction;
    constructor() {
      Object.assign(this, dexieState.tables);
    }
    version() {
      const chain = {
        stores: () => chain,
        upgrade: () => chain
      };
      return chain;
    }
  }
  return { __esModule: true, default: DexieMock, Table: class {} };
});

vi.mock('papaparse', () => ({
  __esModule: true,
  default: { parse: vi.fn() }
}));

vi.mock('uuid', () => ({ v4: vi.fn(() => 'mock-uuid') }));

describe('csv-import.worker - runWorkerImport', () => {
  beforeEach(() => {
    for (const table of Object.values(dexieState.tables)) {
      table.clear.mockClear().mockResolvedValue(undefined);
      table.bulkGet.mockReset().mockResolvedValue([]);
      table.bulkPut.mockReset().mockResolvedValue(undefined);
      table.bulkAdd.mockReset().mockResolvedValue(undefined);
      table.put.mockReset().mockResolvedValue(undefined);
      table.toArray.mockReset().mockResolvedValue([]);
    }
    dexieState.open.mockClear();
    dexieState.close.mockClear();
    dexieState.transaction.mockClear().mockImplementation(async (..._args: unknown[]) => {
      const cb = _args[2] as () => Promise<void>;
      await cb();
    });
    vi.mocked(Papa.parse).mockReset();
    // Papa.parse is fully mocked below and ignores its first argument, so the
    // actual downloaded content never matters here — only that the single
    // verified download itself succeeds.
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('placeholder', { status: 200 }));
  });

  afterEach(() => {
    vi.mocked(globalThis.fetch).mockRestore?.();
  });

  it('opens Dexie, imports into staging, promotes to live and records the hash on success', async () => {
    const { runWorkerImport } = await import('./csv-import.worker');
    vi.mocked(Papa.parse).mockImplementation((...args: unknown[]) => {
      const opts = args[1] as Papa.ParseConfig<Record<string, string>>;
      const parser = {
        pause: vi.fn(),
        resume: vi.fn(() => {
          opts.complete?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, undefined);
        }),
        abort: vi.fn()
      } as unknown as Papa.Parser;
      opts.chunk?.(
        {
          data: [{ name: 'FAKE_X', cable_id: 'ID' } as Record<string, string>],
          errors: [],
          meta: {} as Papa.ParseMeta
        },
        parser
      );
    });

    const messages: CsvImportWorkerResponse[] = [];
    await runWorkerImport({ csvKey: 'cables', url: 'http://x/cables.csv' }, (m) => messages.push(m));

    expect(dexieState.open).toHaveBeenCalled();
    expect(dexieState.close).toHaveBeenCalled();
    // Import writes to staging only — cleared once by the engine at start;
    // the promotion step then empties staging batch-by-batch via bulkDelete
    // (bounded memory), not a second clear().
    expect(dexieState.tables.staging_catCables.clear).toHaveBeenCalledTimes(1);
    expect(dexieState.tables.staging_catCables.bulkPut).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ name: 'FAKE_X' })])
    );
    // Live table is never written to by the engine directly, only by promotion.
    expect(dexieState.tables.catCables.clear).toHaveBeenCalledTimes(1);
    expect(dexieState.tables.metadata.put).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'catalog_hash:cables.csv' })
    );
    expect(messages.at(-1)).toMatchObject({ type: 'done', csvKey: 'cables', totalRows: 1 });
  });

  it('copies exactly the staged rows into the live table during promotion', async () => {
    const { runWorkerImport } = await import('./csv-import.worker');
    vi.mocked(Papa.parse).mockImplementation((...args: unknown[]) => {
      const opts = args[1] as Papa.ParseConfig<Record<string, string>>;
      const parser = {
        pause: vi.fn(),
        resume: vi.fn(() => opts.complete?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, undefined)),
        abort: vi.fn()
      } as unknown as Papa.Parser;
      opts.chunk?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, parser);
    });
    const stagedRows = [{ name: 'PROMOTED_CABLE' }];
    dexieState.tables.staging_catCables.toArray.mockResolvedValue(stagedRows);

    await runWorkerImport({ csvKey: 'cables', url: 'http://x/cables.csv' }, () => undefined);

    expect(dexieState.tables.catCables.bulkPut).toHaveBeenCalledWith(stagedRows);
  });

  it('includes the verified SHA-256 hash of the downloaded content in the done message', async () => {
    const { runWorkerImport } = await import('./csv-import.worker');
    vi.mocked(Papa.parse).mockImplementation((...args: unknown[]) => {
      const opts = args[1] as Papa.ParseConfig<Record<string, string>>;
      const parser = {
        pause: vi.fn(),
        resume: vi.fn(() => opts.complete?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, undefined)),
        abort: vi.fn()
      } as unknown as Papa.Parser;
      opts.chunk?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, parser);
    });

    const hasher = await createSHA256();
    hasher.init();
    hasher.update(new TextEncoder().encode('placeholder'));
    const expectedDigest = hasher.digest('hex');

    const messages: CsvImportWorkerResponse[] = [];
    await runWorkerImport({ csvKey: 'cables', url: 'http://x/cables.csv' }, (m) => messages.push(m));

    expect(messages.at(-1)).toMatchObject({ type: 'done', csvKey: 'cables', verifiedHash: expectedDigest });
  });

  it('posts the download progress before the import messages', async () => {
    const { runWorkerImport } = await import('./csv-import.worker');
    vi.mocked(Papa.parse).mockImplementation((...args: unknown[]) => {
      const opts = args[1] as Papa.ParseConfig<Record<string, string>>;
      const parser = {
        pause: vi.fn(),
        resume: vi.fn(() => opts.complete?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, undefined)),
        abort: vi.fn()
      } as unknown as Papa.Parser;
      opts.chunk?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, parser);
    });

    const messages: CsvImportWorkerResponse[] = [];
    await runWorkerImport({ csvKey: 'cables', url: 'http://x/cables.csv' }, (m) => messages.push(m));

    // The mocked download is the 11-byte 'placeholder' body.
    expect(messages.at(0)).toEqual({ type: 'download-progress', csvKey: 'cables', receivedBytes: 11 });
  });

  it('rejects on a catalog hash mismatch before ever touching Dexie', async () => {
    const { runWorkerImport } = await import('./csv-import.worker');

    await expect(
      runWorkerImport(
        { csvKey: 'cables', url: 'http://x/cables.csv', expectedHash: 'not-the-real-hash' },
        () => undefined
      )
    ).rejects.toBeInstanceOf(CatalogIntegrityError);

    expect(dexieState.open).not.toHaveBeenCalled();
    expect(dexieState.tables.staging_catCables.clear).not.toHaveBeenCalled();
    expect(dexieState.tables.catCables.clear).not.toHaveBeenCalled();
    expect(Papa.parse).not.toHaveBeenCalled();
  });

  it('dispatches to the attachments config (grouped mode)', async () => {
    const { runWorkerImport } = await import('./csv-import.worker');
    vi.mocked(Papa.parse).mockImplementation((...args: unknown[]) => {
      const opts = args[1] as Papa.ParseConfig<Record<string, string>>;
      const parser = {
        pause: vi.fn(),
        resume: vi.fn(() => {
          opts.complete?.({ data: [], errors: [], meta: {} as Papa.ParseMeta }, undefined);
        }),
        abort: vi.fn()
      } as unknown as Papa.Parser;
      opts.chunk?.(
        {
          data: [{ support_idr: 'S1', support_adr: '', support_tower: 'T', position: '1' } as Record<string, string>],
          errors: [],
          meta: {} as Papa.ParseMeta
        },
        parser
      );
    });
    const messages: CsvImportWorkerResponse[] = [];
    await runWorkerImport({ csvKey: 'attachments', url: 'http://x/a.csv' }, (m) => messages.push(m));
    expect(dexieState.tables.staging_catSupportAttachments.bulkGet).toHaveBeenCalledWith(['S1']);
    expect(dexieState.tables.staging_catSupportAttachments.bulkPut).toHaveBeenCalled();
    expect(dexieState.tables.catSupportAttachments.clear).toHaveBeenCalledTimes(1);
    expect(dexieState.tables.metadata.put).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'catalog_hash:attachments.csv' })
    );
    expect(messages.at(-1)).toMatchObject({ type: 'done', csvKey: 'attachments', totalKeys: 1 });
  });

  it('dispatches obstacles to the JSON engine, writes staging in one transaction, then promotes all 6 tables in a second transaction', async () => {
    const payload = {
      obstacles: [
        {
          obstacleType: 'ordinary_ground',
          obstacleName: 'Terrain ordinaire',
          details: 'd',
          redZone: false,
          conformity: 'overhang',
          distances: [{ ruleType: 'AT', active: true, overhang: { '63': 6.2 }, lateral: null }]
        }
      ],
      rules: [
        {
          ruleType: 'AT',
          ruleName: 'AT',
          color: '#FF0000',
          lateralPoint: { temperature: 15, pressure: 'WindZoneInput', redZone: false },
          overhangPoint: { temperature: null, pressure: 0, redZone: false }
        }
      ],
      repartitionTemperatureFields: { defaultValue: 75 },
      lateralTemperatureFields: { defaultValue: 65, ruleType: 'CCG-LA', message: 'm' },
      windZone: { default: 'ZVN', values: [{ label: 'ZVN', normal: 240, redZone: 360 }] },
      intermediatePointPositions: [0.33, 0.66],
      forest_trenches: {
        ground_n_slicing_points_choices: [3],
        overhang_rules_selected: ['AT'],
        lateral_rules_selected: ['AT'],
        chart: {
          cable: { marker: 'circle', line: 'solid' },
          limit: { marker: 'square-open', line: 'dash' },
          overhang_color: '#0000FF'
        }
      },
      floor_obstacle: {
        obstacleType: 'synthetic_floor',
        obstacleName: 'Synthetic floor',
        details: 'Synthetic floor profile',
        redZone: false,
        conformity: 'forest_trenches',
        distances: [{ ruleType: 'AT', active: true, overhang: { '63': 0 }, lateral: { '63': 0 } }]
      }
    };
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status: 200 }));

    const { runWorkerImport } = await import('./csv-import.worker');
    const messages: CsvImportWorkerResponse[] = [];
    await runWorkerImport({ csvKey: 'obstacles', url: 'http://x/obstacle_configuration.json' }, (m) =>
      messages.push(m)
    );

    expect(fetchSpy).toHaveBeenCalledWith('http://x/obstacle_configuration.json', { signal: expect.any(AbortSignal) });
    // One transaction for the config's own 6-staging-table write, one more
    // for the generic staging -> live promotion.
    expect(dexieState.transaction).toHaveBeenCalledTimes(2);
    expect(dexieState.tables.staging_catObstacleTypes.bulkPut).toHaveBeenCalled();
    expect(dexieState.tables.staging_catObstacleConformityConfig.put).toHaveBeenCalledTimes(1);
    for (const name of LIVE_TABLE_NAMES.filter((n) => n.startsWith('catObstacle'))) {
      expect(dexieState.tables[name].clear).toHaveBeenCalledTimes(1);
    }
    expect(dexieState.tables.metadata.put).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'catalog_hash:obstacle_configuration.json' })
    );
    // progress + done messages emitted by the JSON engine.
    expect(messages).toContainEqual(expect.objectContaining({ type: 'progress', csvKey: 'obstacles' }));
    expect(messages.at(-1)).toMatchObject({ type: 'done', csvKey: 'obstacles' });

    fetchSpy.mockRestore();
  });

  it('closes Dexie, and never promotes to live, when the engine rejects', async () => {
    const { runWorkerImport } = await import('./csv-import.worker');
    vi.mocked(Papa.parse).mockImplementation((...args: unknown[]) => {
      const opts = args[1] as Papa.ParseConfig<Record<string, string>>;
      opts.error?.(new Error('parse exploded'), undefined as unknown as File);
    });
    await expect(runWorkerImport({ csvKey: 'cables', url: 'http://x' }, () => undefined)).rejects.toThrow(
      'parse exploded'
    );
    expect(dexieState.close).toHaveBeenCalled();
    expect(dexieState.tables.catCables.clear).not.toHaveBeenCalled();
    expect(dexieState.tables.metadata.put).not.toHaveBeenCalled();
  });
});
