import { Section, SpanLoad } from '@shared/domain';
import { ChargeData } from '@shared/domain/models/charge.model';
import { GetSectionOutput } from '@services/worker_python/tasks/types';
import { PlotOptions, SelectedDisplayOptions } from '@shared/types/plot.types';
import { LoadType } from './createLoadAnnotations';
import { createPlotData } from './createPlotData';
import { createShadowPlotData } from './createShadowPlotData';
import { buildPlotData, buildSectionPlotParams, getSpanLoadsToDisplay } from './sectionPlotParams.helpers';
import { SectionPlotParamsInput } from './sectionPlotParams.interfaces';

vi.mock('./createPlotData');
vi.mock('./createShadowPlotData');

const section = {
  uuid: 'sec',
  supports: [{ uuid: 's0' }, { uuid: 's1' }, { uuid: 's2' }],
  obstacles: [],
  floors: [{ uuid: 'f1' }],
  charges: [],
  rrts_cut_strands: null
} as unknown as Section;
const plotOptions: PlotOptions = { view: '2d', side: 'profile', startSupport: 0, endSupport: 2, invert: false };
const displayOptions: SelectedDisplayOptions = {
  loads: true,
  baseState: false,
  transparentBackground: false,
  measurePoints: true,
  floor: true,
  obstacles: true
};
const load = (partial: Partial<SpanLoad>) => partial as unknown as SpanLoad;
const temporary = (spanLoads: SpanLoad[]) => ({ spanLoads }) as unknown as ChargeData;

describe('getSpanLoadsToDisplay', () => {
  it('returns nothing when loads are hidden or no section is loaded', () => {
    expect(getSpanLoadsToDisplay({ ...displayOptions, loads: false }, plotOptions, section, null)).toEqual([]);
    expect(getSpanLoadsToDisplay(displayOptions, plotOptions, null, null)).toEqual([]);
  });

  it('returns one entry per visible span, null when it has no load', () => {
    const spanLoad = load({ supportUuid: 's0', loadWeight: 100, type: 'weight' as SpanLoad['type'] });
    const result = getSpanLoadsToDisplay(displayOptions, plotOptions, section, temporary([spanLoad]));
    expect(result).toEqual([spanLoad, null]);
  });

  it('ignores empty loads but keeps marking and punctual loads', () => {
    const empty = load({ supportUuid: 's0', loadWeight: 0, loadPosition: 0, type: 'other' as SpanLoad['type'] });
    const marking = load({ supportUuid: 's1', loadWeight: 0, loadPosition: 5, type: LoadType.MARKING });
    expect(getSpanLoadsToDisplay(displayOptions, plotOptions, section, temporary([empty, marking]))).toEqual([
      null,
      marking
    ]);
  });

  it('handles missing temporary load data', () => {
    expect(getSpanLoadsToDisplay(displayOptions, plotOptions, section, null)).toEqual([null, null]);
  });
});

describe('buildPlotData', () => {
  const litData = { id: 'current' } as unknown as GetSectionOutput;
  const baseLitData = { id: 'base' } as unknown as GetSectionOutput;

  beforeEach(() => {
    vi.mocked(createPlotData).mockReturnValue([{ name: 'cable' }] as never);
    vi.mocked(createShadowPlotData).mockReturnValue([{ name: 'shadow' }] as never);
  });

  it('draws the section only when the base state is hidden', () => {
    expect(buildPlotData(litData, baseLitData, plotOptions, displayOptions, [])).toEqual([{ name: 'cable' }]);
  });

  it('prepends the shadow traces when the base state is shown', () => {
    const result = buildPlotData(litData, baseLitData, plotOptions, { ...displayOptions, baseState: true }, []);
    expect(result).toEqual([{ name: 'shadow' }, { name: 'cable' }]);
  });

  it('draws the section only when there is no base output', () => {
    expect(buildPlotData(litData, null, plotOptions, { ...displayOptions, baseState: true }, [])).toEqual([
      { name: 'cable' }
    ]);
  });
});

describe('buildSectionPlotParams', () => {
  const input: SectionPlotParamsInput = {
    litData: { id: 'current' } as unknown as GetSectionOutput,
    baseLitData: null,
    plotOptions,
    displayOptions,
    section,
    temporaryLoadData: null,
    obstacles: [],
    currentObstacleUuid: 'o1',
    currentObstaclePointIndex: 2,
    selectedFloorUuid: null,
    selectedFloorPointIndex: null,
    measureSupportUuid: 's0',
    distanceMeasuringPoints: [{ uuid: 'm1' }] as never,
    distances: [],
    distanceType: 'vertical',
    aspectRatio: { x: 1, y: 1, z: 1 },
    scalingFactors: { x: 1, y: 1, z: 1, aspectMode: 'data' },
    camera: null,
    pendingRestore: false
  };

  beforeEach(() => {
    vi.mocked(createPlotData).mockReturnValue([]);
  });

  it('maps the view state and indexes the spans by support uuid', () => {
    const params = buildSectionPlotParams(input);
    expect(params).toMatchObject({
      view: '2d',
      side: 'profile',
      startSupport: 0,
      endSupport: 2,
      currentObstacleUuid: 'o1',
      currentObstaclePointIndex: 2,
      distanceType: 'vertical',
      floors: section.floors,
      cableModifications: []
    });
    expect(params.spanUuidToIndex).toEqual(
      new Map([
        ['s0', 0],
        ['s1', 1],
        ['s2', 2]
      ])
    );
  });

  it('keeps the measurement points only when the measure support is in the visible window', () => {
    expect(buildSectionPlotParams(input).distanceMeasuringPoints).toHaveLength(1);
    // endSupport belongs to the next span
    expect(buildSectionPlotParams({ ...input, measureSupportUuid: 's2' }).distanceMeasuringPoints).toEqual([]);
    expect(buildSectionPlotParams({ ...input, measureSupportUuid: null }).distanceMeasuringPoints).toEqual([]);
  });
});
