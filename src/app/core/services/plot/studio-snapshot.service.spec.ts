import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import Plotly from 'plotly.js-dist-min';
import { TranslocoService } from '@jsverse/transloco';
import { LoggerService } from '@core/services/logger/logger.service';
import { WorkerPythonService } from '@services/worker_python/worker-python.service';
import { ObstaclesService } from '@services/obstacles/obstacles.service';
import { ObstacleStateService } from '@services/obstacle-state/obstacle-state.service';
import { DistanceMeasuringService } from '@features/studio/distance-measuring/distance-measuring.service';
import { applyRestoreZoom2d, createPlot } from '@shared/components/studio/section/helpers/createPlot';
import { PlotOptions, SelectedDisplayOptions } from '@shared/types/plot.types';
import { PlotOptionsService } from './plot-options.service';
import { PlotSpanService } from './plot-span.service';
import { PlotService } from './plot.service';
import { StudioSnapshotService } from './studio-snapshot.service';
import { StudioSnapshotError } from './studio-snapshot.error';
import { StudioSnapshotErrorCode } from './studio-snapshot.constantes';

vi.mock('plotly.js-dist-min', () => ({
  __esModule: true,
  default: { toImage: vi.fn(), purge: vi.fn() }
}));
vi.mock('@shared/components/studio/section/helpers/createPlot', () => ({
  createPlot: vi.fn(),
  applyRestoreZoom2d: vi.fn()
}));

vi.mock('@shared/components/studio/section/helpers/createPlotData', () => ({ createPlotData: vi.fn(() => []) }));
vi.mock('@shared/components/studio/section/helpers/createShadowPlotData', () => ({
  createShadowPlotData: vi.fn(() => [])
}));

const currentLit = { id: 'projected' };
const projection = {
  sectionOutput: { current: currentLit, base: null },
  obstacles: [{ uuid: 'o1', points: [] }],
  distances: [],
  distanceMeasuringPoints: []
};

describe('StudioSnapshotService', () => {
  let service: StudioSnapshotService;
  const runTask = vi.fn();
  const logger = { error: vi.fn() };
  const litData = signal<unknown>({ id: 'studio' });
  const plotOptions = signal<PlotOptions>({
    view: '2d',
    side: 'profile',
    startSupport: 0,
    endSupport: 2,
    invert: false
  });
  const displayOptions = signal<SelectedDisplayOptions>({
    loads: true,
    baseState: false,
    transparentBackground: false,
    measurePoints: true,
    floor: true,
    obstacles: true
  });
  const isFreePositioningMode = signal(false);
  const liveCamera = { eye: { x: 1, y: 1, z: 1 } };
  const section = signal<unknown>({ uuid: 'sec', supports: [{ uuid: 's0' }, { uuid: 's1' }], obstacles: [] });
  const plotOptionsService = {
    plotOptions,
    selectedDisplayOptions: displayOptions,
    isFreePositioningMode,
    scalingFactors: signal({ x: 1, y: 1, z: 1, aspectMode: 'data' }),
    aspectRatio: signal({ x: 1, y: 1, z: 1 }),
    camera: signal(null),
    zoom2d: signal(null),
    getCamera: vi.fn()
  };

  let host: HTMLElement | null;

  beforeEach(() => {
    vi.clearAllMocks();
    litData.set({ id: 'studio' });
    section.set({ uuid: 'sec', supports: [{ uuid: 's0' }, { uuid: 's1' }], obstacles: [] });
    plotOptions.set({ view: '2d', side: 'profile', startSupport: 0, endSupport: 2, invert: false });
    isFreePositioningMode.set(false);
    plotOptionsService.getCamera.mockReturnValue(liveCamera);
    runTask.mockImplementation((task: string) =>
      Promise.resolve(
        task === 'getAspectRatio' ? { result: { x: 2, y: 2, z: 2 }, error: null } : { result: projection, error: null }
      )
    );
    host = null;
    vi.mocked(createPlot).mockImplementation(((params: { plotId: string }) => {
      host = document.getElementById(params.plotId);
      return Promise.resolve({});
    }) as never);
    vi.mocked(Plotly.toImage).mockResolvedValue('data:image/png;base64,AAA');

    TestBed.configureTestingModule({
      providers: [
        { provide: LoggerService, useValue: logger },
        { provide: WorkerPythonService, useValue: { runTask } },
        { provide: PlotService, useValue: { litData, temporaryLoadData: null } },
        { provide: PlotSpanService, useValue: { section } },
        { provide: PlotOptionsService, useValue: plotOptionsService },
        { provide: TranslocoService, useValue: { translate: vi.fn() } },
        { provide: ObstaclesService, useValue: { selectedMeasureUuid: signal('o9'), activePointIndex: signal(3) } },
        { provide: ObstacleStateService, useValue: { distanceType: signal('vertical') } },
        { provide: DistanceMeasuringService, useValue: { selectedSupportUuid: signal(null) } }
      ]
    });
    service = TestBed.inject(StudioSnapshotService);
  });

  afterEach(() => {
    document.getElementById(`studio-snapshot-plot-${1}`)?.remove();
  });

  it('renders a PNG from a stateless projection, defaulting to the current studio state', async () => {
    const result = await service.capture();

    expect(runTask).toHaveBeenCalledWith('refreshProjection', { startSupport: 0, endSupport: 2, view: '2d' });
    expect(runTask).not.toHaveBeenCalledWith('getAspectRatio', expect.anything());
    const params = vi.mocked(createPlot).mock.calls[0][0];
    expect(params).toMatchObject({
      view: '2d',
      side: 'profile',
      currentObstacleUuid: 'o9',
      currentObstaclePointIndex: 3,
      distanceType: 'vertical',
      litData: { id: 'projected', obstacles: projection.obstacles }
    });
    expect(Plotly.toImage).toHaveBeenCalledWith(host, { format: 'png', width: 1200, height: 800, scale: 2 });
    expect(result).toEqual({ dataUrl: 'data:image/png;base64,AAA', width: 2400, height: 1600 });
  });

  it('applies the overrides and the 3D aspect ratio and camera', async () => {
    await service.capture({
      view: '3d',
      side: 'face',
      startSupport: 0,
      endSupport: 1,
      width: 300,
      height: 200,
      scale: 1,
      displayOptions: { loads: false },
      camera: null
    });

    expect(runTask).toHaveBeenCalledWith('refreshProjection', { startSupport: 0, endSupport: 1, view: '3d' });
    expect(runTask).toHaveBeenCalledWith('getAspectRatio', expect.objectContaining({ startSupport: 0, endSupport: 1 }));
    const params = vi.mocked(createPlot).mock.calls[0][0];
    expect(params).toMatchObject({ view: '3d', side: 'face', camera: null, aspectRatio: { x: 2, y: 2, z: 2 } });
    expect(params.selectedDisplayOptions?.loads).toBe(false);
    expect(Plotly.toImage).toHaveBeenCalledWith(host, { format: 'png', width: 300, height: 200, scale: 1 });
  });

  it('uses the live camera for the current 3D view only', async () => {
    plotOptions.set({ ...plotOptions(), view: '3d' });
    await service.capture();
    expect(vi.mocked(createPlot).mock.calls[0][0].camera).toBe(liveCamera);

    await service.capture({ side: 'face' });
    expect(vi.mocked(createPlot).mock.calls[1][0].camera).toBeNull();
  });

  it('applies the 2D zoom on the offscreen plot', async () => {
    const zoom2d = { x: [0, 1], y: [0, 1] } as never;
    await service.capture({ zoom2d });
    expect(applyRestoreZoom2d).toHaveBeenCalledWith(expect.stringContaining('studio-snapshot-plot-'), zoom2d);

    vi.mocked(applyRestoreZoom2d).mockClear();
    await service.capture({ zoom2d: null });
    expect(applyRestoreZoom2d).not.toHaveBeenCalled();
  });

  it('renders on an offscreen element, then purges and removes it', async () => {
    await service.capture();

    expect(host).not.toBeNull();
    expect(host?.style.left).toBe('-100000px');
    expect(Plotly.purge).toHaveBeenCalledWith(host);
    expect(host?.isConnected).toBe(false);
  });

  it('purges and removes the element when the rendering fails', async () => {
    vi.mocked(Plotly.toImage).mockRejectedValue(new Error('boom'));

    await expect(service.capture()).rejects.toMatchObject({ code: StudioSnapshotErrorCode.RenderFailed });

    expect(Plotly.purge).toHaveBeenCalledWith(host);
    expect(host?.isConnected).toBe(false);
    expect(logger.error).toHaveBeenCalled();
    expect(service.isCapturing()).toBe(false);
  });

  it('embeds the icon font in the SVG and rasterizes it, since the PNG export leaves the icons out', async () => {
    vi.spyOn(service as never, 'getIconFontFaceCss').mockResolvedValue('@font-face{}' as never);
    vi.mocked(Plotly.toImage).mockResolvedValue(`data:image/svg+xml,${encodeURIComponent('<svg><g/></svg>')}`);
    const drawImage = vi.fn();
    const sources: string[] = [];
    vi.stubGlobal(
      'Image',
      class {
        decode = () => Promise.resolve();
        set src(value: string) {
          sources.push(value);
        }
      }
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,RASTER');

    const result = await service.capture({ width: 300, height: 200, scale: 2 });

    expect(Plotly.toImage).toHaveBeenCalledWith(host, { format: 'svg', width: 300, height: 200 });
    expect(decodeURIComponent(sources[0])).toContain('<svg><defs><style>@font-face{}</style></defs><g/></svg>');
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 600, 400);
    expect(result).toEqual({ dataUrl: 'data:image/png;base64,RASTER', width: 600, height: 400 });
    vi.unstubAllGlobals();
  });

  it('rejects in free positioning mode', async () => {
    isFreePositioningMode.set(true);

    const error = await service.capture().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(StudioSnapshotError);
    expect(error).toMatchObject({ code: StudioSnapshotErrorCode.FreePositioningActive });
    expect(runTask).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalled();
  });

  it('rejects while another capture is running, then accepts a new one', async () => {
    const first = service.capture();

    await expect(service.capture()).rejects.toMatchObject({ code: StudioSnapshotErrorCode.AlreadyCapturing });
    await expect(first).resolves.toBeDefined();
    await expect(service.capture()).resolves.toBeDefined();
  });

  it('rejects when no section or no lit data is loaded', async () => {
    litData.set(null);
    await expect(service.capture()).rejects.toMatchObject({ code: StudioSnapshotErrorCode.NoSection });

    litData.set({ id: 'studio' });
    section.set(null);
    await expect(service.capture()).rejects.toMatchObject({ code: StudioSnapshotErrorCode.NoSection });
    expect(runTask).not.toHaveBeenCalled();
  });

  it('rejects when the projection returns an error, rejects, or has no output', async () => {
    runTask.mockResolvedValueOnce({ result: null, error: 'boom' });
    await expect(service.capture()).rejects.toMatchObject({ code: StudioSnapshotErrorCode.ProjectionFailed });

    runTask.mockRejectedValueOnce(new Error('timeout'));
    await expect(service.capture()).rejects.toMatchObject({ code: StudioSnapshotErrorCode.ProjectionFailed });

    runTask.mockResolvedValueOnce({ result: { ...projection, sectionOutput: { current: null } }, error: null });
    await expect(service.capture()).rejects.toMatchObject({ code: StudioSnapshotErrorCode.ProjectionFailed });

    expect(createPlot).not.toHaveBeenCalled();
    expect(service.isCapturing()).toBe(false);
  });

  it('toggles isCapturing and leaves the studio state untouched', async () => {
    const studioLit = litData();
    const options = plotOptions();
    const states: boolean[] = [];
    runTask.mockImplementation(() => {
      states.push(service.isCapturing());
      return Promise.resolve({ result: projection, error: null });
    });

    expect(service.isCapturing()).toBe(false);
    await service.capture({ view: '3d', startSupport: 1, endSupport: 2 });

    expect(states[0]).toBe(true);
    expect(service.isCapturing()).toBe(false);
    expect(litData()).toBe(studioLit);
    expect(plotOptions()).toBe(options);
    expect(plotOptionsService.aspectRatio()).toEqual({ x: 1, y: 1, z: 1 });
  });
});
