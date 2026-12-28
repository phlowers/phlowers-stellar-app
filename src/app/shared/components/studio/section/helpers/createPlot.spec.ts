/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { applyRestoreCamera, createPlot } from './createPlot';
import Plotly from 'plotly.js-dist-min';
import { SpanLoad } from '@shared/domain';
import { GetSectionOutput } from '@core/services/worker_python/tasks/types';
import { DataObject } from './createPlotDataObject';
import { type Mock } from 'vitest';
import { TranslocoService } from '@jsverse/transloco';
import { Floor } from '@shared/domain/models/floor.model';
import { Support } from '@shared/domain/models/support.model';
import { PlotlyDrawings } from '@shared/constants/plotly-drawings.constantes';

// Mock Plotly
vi.mock('plotly.js-dist-min', () => ({
  __esModule: true,
  default: {
    react: vi.fn(),
    relayout: vi.fn().mockResolvedValue(undefined),
    Icons: {
      '3d_rotate': { width: 1000, height: 1000, path: '' },
      'z-axis': { width: 1000, height: 1000, path: '' },
      zoombox: { width: 1000, height: 1000, path: '' },
      pan: { width: 1000, height: 1000, path: '' },
      home: { width: 1000, height: 1000, path: '' }
    }
  },
  react: vi.fn(),
  relayout: vi.fn().mockResolvedValue(undefined)
}));

describe('createPlot', () => {
  let mockElement: HTMLDivElement;
  let mockDocument: Pick<Document, 'getElementById'>;

  const mockData: DataObject[] = [
    {
      x: [1, 2, 3],
      y: [10, 20, 30],
      type: 'scatter',
      mode: 'lines',
      supportUuid: 's0'
    }
  ];

  const mockLitData: GetSectionOutput = {
    coords: {
      spans: [[[1, 2, 3]]],
      supports: [[[1, 2, 3]]],
      insulators: [[[1, 2, 3]]],
      obstacles: null,
      distances: null,
      virtual_supports: null,
      virtual_insulators: null,
      loads: { 0: [1, 2, 3] }
    },
    output_parameters: {
      line_angle: [1, 2, 3],
      vtl_under_chain: [[1, 2, 3]],
      vtl_under_console: [[1, 2, 3]],
      r_under_chain: [1, 2, 3],
      r_under_console: [1, 2, 3],
      ground_altitude: [1, 2, 3],
      displacement: [[1, 2, 3]],
      load_angle: [1, 2, 3],
      span_length: [1, 2, 3],
      loads_coords: { 0: [1, 2, 3] },
      utilization_rate: [1, 2, 3],
      elevation: [1, 2, 3],
      parameter: [1, 2, 3],
      slope_left: [1, 2, 3],
      slope_right: [1, 2, 3],
      tension_sup: [1, 2, 3],
      tension_inf: [1, 2, 3],
      L0: [1, 2, 3],
      horizontal_distance: [1, 2, 3],
      arc_length: [1, 2, 3],
      T_h: [1, 2, 3],
      sag: [1, 2, 3],
      sag_s2: [1, 2, 3]
    }
  };

  const mockSpanLoads: (SpanLoad | null)[] = [];

  const createDefaultParams = () => ({
    documentRef: mockDocument as Document,
    plotId: 'test-plot-id',
    data: mockData,
    invert: false,
    view: '3d' as const,
    camera: null,
    side: 'profile' as const,
    spanLoads: mockSpanLoads,
    litData: mockLitData,
    startSupport: 0,
    endSupport: 0,
    obstacles: [],
    currentObstacleUuid: null,
    currentObstaclePointIndex: 0,
    supports: [],
    distances: [],
    distanceType: 'oblique' as const
  });

  beforeEach(() => {
    vi.clearAllMocks();

    mockElement = document.createElement('div');
    mockElement.id = 'test-plot-id';

    mockDocument = {
      getElementById: vi.fn((id: string) => {
        if (id === 'test-plot-id') {
          return mockElement;
        }
        return null;
      })
    };

    (Plotly.react as Mock).mockResolvedValue(undefined);
  });

  describe('basic functionality', () => {
    it('should call Plotly.react when element exists', () => {
      createPlot({ ...createDefaultParams() });

      expect(mockDocument.getElementById).toHaveBeenCalledWith('test-plot-id');
      expect(Plotly.react).toHaveBeenCalled();
    });

    it('should pass the correct plotId to Plotly.react', () => {
      createPlot({ ...createDefaultParams() });

      expect(Plotly.react).toHaveBeenCalledWith(
        'test-plot-id',
        expect.any(Array),
        expect.any(Object),
        expect.any(Object)
      );
    });

    it('should pass the data to Plotly.react', () => {
      createPlot({ ...createDefaultParams() });

      expect(Plotly.react).toHaveBeenCalledWith(expect.any(String), mockData, expect.any(Object), expect.any(Object));
    });
  });

  describe('scene configuration', () => {
    it('should configure scene with data aspectmode', () => {
      createPlot({ ...createDefaultParams() });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.scene.aspectmode).toBe('manual');
    });

    it('should configure scene with correct aspectratio', () => {
      createPlot({ ...createDefaultParams() });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.scene.aspectratio).toEqual({ x: 3, y: 0.2, z: 0.5 });
    });

    it('should use the default (non-transparent) axis background when transparentBackground is not set', () => {
      createPlot({ ...createDefaultParams() });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.scene.xaxis.showbackground).toBe(true);
      expect(layoutArg.scene.xaxis.backgroundcolor).not.toBe(PlotlyDrawings.plot.backgroundTransparent);
    });

    it('should make axes transparent when selectedDisplayOptions.transparentBackground is true', () => {
      createPlot({
        ...createDefaultParams(),
        selectedDisplayOptions: {
          loads: false,
          baseState: false,
          transparentBackground: true,
          measurePoints: false
        }
      });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.scene.xaxis.backgroundcolor).toBe(PlotlyDrawings.plot.backgroundTransparent);
      expect(layoutArg.scene.xaxis.showbackground).toBe(false);
      expect(layoutArg.scene.yaxis.backgroundcolor).toBe(PlotlyDrawings.plot.backgroundTransparent);
      expect(layoutArg.scene.zaxis.backgroundcolor).toBe(PlotlyDrawings.plot.backgroundTransparent);
    });
  });

  describe('distance measuring points traces', () => {
    const distanceMeasuringPoints = [
      {
        uuid: 'group-1',
        points: [
          [1, 2, 3],
          [4, 5, 6]
        ] as [number, number, number][]
      }
    ];

    it('should include distance measuring point traces by default (measurePoints defaults to true)', () => {
      createPlot({ ...createDefaultParams(), distanceMeasuringPoints });

      const dataArg = (Plotly.react as Mock).mock.calls[0][1];
      expect(dataArg.some((d: DataObject) => d.name === 'distance-measuring-point-marker')).toBe(true);
    });

    it('should include distance measuring point traces when measurePoints is true', () => {
      createPlot({
        ...createDefaultParams(),
        distanceMeasuringPoints,
        selectedDisplayOptions: { loads: false, baseState: false, transparentBackground: false, measurePoints: true }
      });

      const dataArg = (Plotly.react as Mock).mock.calls[0][1];
      expect(dataArg.some((d: DataObject) => d.name === 'distance-measuring-point-marker')).toBe(true);
    });

    it('should exclude distance measuring point traces when measurePoints is false', () => {
      createPlot({
        ...createDefaultParams(),
        distanceMeasuringPoints,
        selectedDisplayOptions: { loads: false, baseState: false, transparentBackground: false, measurePoints: false }
      });

      const dataArg = (Plotly.react as Mock).mock.calls[0][1];
      expect(dataArg.some((d: DataObject) => d.name === 'distance-measuring-point-marker')).toBe(false);
    });
  });

  describe('floor and obstacle visibility', () => {
    const floors = [
      {
        uuid: 'floor-1',
        supportUuid: 's0',
        referenceSupport: 'LEFT',
        points: [{ altitude: 5, distanceToRefSupport: 12 }]
      }
    ] as Floor[];
    const litData = {
      ...mockLitData,
      obstacles: [
        { uuid: 'floor-1', points: [[0, 0, 5]] },
        { uuid: 'obstacle-1', points: [[10, 0, 5]] }
      ]
    } as GetSectionOutput;

    it.each([
      ['2d', true, true],
      ['2d', false, true],
      ['2d', true, false],
      ['2d', false, false],
      ['3d', true, true],
      ['3d', false, true],
      ['3d', true, false],
      ['3d', false, false]
    ] as const)('should render %s with floor=%s and obstacles=%s', (view, floor, obstacles) => {
      createPlot({
        ...createDefaultParams(),
        view,
        floors,
        litData,
        supports: [{ uuid: 's0' }] as Support[],
        endSupport: 1,
        selectedDisplayOptions: {
          loads: false,
          baseState: false,
          transparentBackground: false,
          measurePoints: true,
          floor,
          obstacles
        }
      });

      const [, data, layout] = (Plotly.react as Mock).mock.calls[0];
      const annotations = view === '3d' ? layout.scene.annotations : layout.annotations;
      expect(annotations.some((annotation: { data?: { type?: string } }) => annotation.data?.type === 'floor')).toBe(
        floor
      );
      expect(annotations.some((annotation: { data?: { type?: string } }) => annotation.data?.type === 'obstacle')).toBe(
        obstacles
      );
      expect(data.length > mockData.length).toBe(floor);
      expect(litData.obstacles).toHaveLength(2);
    });

    it.each(['floor-1', 'obstacle-1'])('should hide distance visuals for hidden entity %s', (currentObstacleUuid) => {
      const params = {
        ...createDefaultParams(),
        floors,
        litData,
        currentObstacleUuid,
        supports: [{ uuid: 's0' }] as Support[],
        endSupport: 1,
        distances: [
          {
            obstacleUuid: currentObstacleUuid,
            points: [
              {
                pointIndex: 0,
                linePoint: [10, 0, 40] as [number, number, number],
                virtualPointHorizontal: [10, 0, 5] as [number, number, number],
                virtualPointVertical: [10, 0, 40] as [number, number, number],
                distanceDiagonal: 35,
                distanceHorizontal: 0,
                distanceVertical: 35,
                signedDistanceVertical: 35
              }
            ]
          }
        ]
      };
      createPlot(params);
      expect((Plotly.react as Mock).mock.calls[0][1].some((trace: DataObject) => trace.name === 'distance-line')).toBe(
        true
      );

      createPlot({
        ...params,
        selectedDisplayOptions: {
          loads: false,
          baseState: false,
          transparentBackground: false,
          measurePoints: true,
          floor: false,
          obstacles: false
        }
      });

      expect((Plotly.react as Mock).mock.calls[1][1]).toEqual(mockData);
      expect((Plotly.react as Mock).mock.calls[1][2].scene.annotations).toEqual([]);
    });
  });

  describe('uirevision', () => {
    it('should use uirevision stable by default', () => {
      createPlot({ ...createDefaultParams() });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.uirevision).toBe('stable');
    });

    it('should use uirevision restore when pendingRestore is true', () => {
      createPlot({ ...createDefaultParams(), pendingRestore: true });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.uirevision).toBe('restore');
    });

    it('should use uirevision stable when pendingRestore is false', () => {
      createPlot({ ...createDefaultParams(), pendingRestore: false });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.uirevision).toBe('stable');
    });
  });

  describe('plot font', () => {
    it.each(['2d', '3d'] as const)('should set the plot font on the %s layout, hover labels included', (view) => {
      createPlot({ ...createDefaultParams(), view });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.font.family).toBe(PlotlyDrawings.plot.fontFamily);
      expect(layoutArg.hoverlabel.font.family).toBe(PlotlyDrawings.plot.fontFamily);
    });
  });

  describe('layout2d configuration', () => {
    it('should have basic layout properties', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.autosize).toBe(true);
      expect(layoutArg.showlegend).toBe(false);
      expect(layoutArg.plot_bgcolor).toBe(PlotlyDrawings.plot.background);
    });

    it('should use a transparent background when transparentBackground is true', () => {
      createPlot({
        ...createDefaultParams(),
        view: '2d',
        selectedDisplayOptions: {
          loads: false,
          baseState: false,
          transparentBackground: true,
          measurePoints: false
        }
      });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.plot_bgcolor).toBe(PlotlyDrawings.plot.backgroundTransparent);
    });

    it('should have correct margin configuration', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.margin).toEqual({
        l: 50,
        r: 0,
        t: 20,
        b: 20
      });
    });

    it('should configure xaxis with autorange true for profile side', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.xaxis.autorange).toBe(true);
    });

    it('should not reverse the xaxis for face side (negative lateral distances on the left)', () => {
      createPlot({ ...createDefaultParams(), view: '2d', side: 'face' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.xaxis.autorange).toBe(true);
    });

    it('should configure xaxis with common properties', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.xaxis.backgroundcolor).toBe(PlotlyDrawings.plot.axisBackground);
      expect(layoutArg.xaxis.gridcolor).toBe(PlotlyDrawings.plot.axisGrid);
      expect(layoutArg.xaxis.showbackground).toBe(true);
      expect(layoutArg.xaxis.showticklabels).toBe(true);
      expect(layoutArg.xaxis.showgrid).toBe(true);
      expect(layoutArg.xaxis.showline).toBe(true);
    });

    it('should configure yaxis with scaleratio and scaleanchor for face side', () => {
      createPlot({ ...createDefaultParams(), view: '2d', side: 'face' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.yaxis.scaleratio).toBe(1);
      expect(layoutArg.yaxis.scaleanchor).toBe('x');
    });

    it('should configure yaxis with scaleratio from scalingFactors for face side', () => {
      createPlot({
        ...createDefaultParams(),
        view: '2d',
        side: 'face',
        scalingFactors: { x: 1, y: 2, z: 4, aspectMode: 'manual' }
      });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.yaxis.scaleratio).toBe(2);
      expect(layoutArg.yaxis.scaleanchor).toBe('x');
    });

    it('should configure yaxis with scaleratio for profile side', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.yaxis.scaleratio).toBe(1);
      expect(layoutArg.yaxis.scaleanchor).toBe('x');
    });

    it('should configure yaxis with scaleratio from scalingFactors for profile side', () => {
      createPlot({
        ...createDefaultParams(),
        view: '2d',
        side: 'profile',
        scalingFactors: { x: 1, y: 1, z: 30, aspectMode: 'manual' }
      });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.yaxis.scaleratio).toBe(30);
      expect(layoutArg.yaxis.scaleanchor).toBe('x');
    });

    it('should configure yaxis with common properties', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.yaxis.backgroundcolor).toBe(PlotlyDrawings.plot.axisBackground);
      expect(layoutArg.yaxis.gridcolor).toBe(PlotlyDrawings.plot.axisGrid);
      expect(layoutArg.yaxis.showbackground).toBe(true);
      expect(layoutArg.yaxis.showticklabels).toBe(true);
      expect(layoutArg.yaxis.showgrid).toBe(true);
      expect(layoutArg.yaxis.showline).toBe(true);
    });

    it('should not have scene property in 2d layout', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.scene).toBeUndefined();
    });

    it('should work with different data arrays', () => {
      const differentData: DataObject[] = [
        {
          x: [10, 20, 30, 40],
          y: [100, 200, 300, 400],
          type: 'scatter',
          mode: 'markers',
          supportUuid: 's1'
        }
      ];

      createPlot({
        ...createDefaultParams(),
        data: differentData,
        view: '2d',
        side: 'face'
      });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.autosize).toBe(true);
      expect(layoutArg.xaxis.autorange).toBe(true);
      expect(layoutArg.yaxis.scaleratio).toBe(1);
    });

    it('should work with invert parameter set to true', () => {
      createPlot({ ...createDefaultParams(), view: '2d', invert: true });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.autosize).toBe(true);
      expect(layoutArg.xaxis.autorange).toBe('reversed');
    });

    it('should work with invert parameter set to false', () => {
      createPlot({ ...createDefaultParams(), view: '2d', side: 'face' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.autosize).toBe(true);
      expect(layoutArg.xaxis.autorange).toBe(true);
    });
  });

  describe('3D invert camera behaviour', () => {
    it('should set camera eye.y positive when invert is true and camera is null', () => {
      createPlot({ ...createDefaultParams(), view: '3d', invert: true, camera: null });

      const layoutArg = (Plotly.react as vi.Mock).mock.calls[0][2] as { scene: { camera: { eye: { y: number } } } };
      expect(layoutArg.scene.camera.eye.y).toBeGreaterThan(0);
    });

    it('should set camera eye.y negative when invert is false and camera is null', () => {
      createPlot({ ...createDefaultParams(), view: '3d', invert: false, camera: null });

      const layoutArg = (Plotly.react as vi.Mock).mock.calls[0][2] as { scene: { camera: { eye: { y: number } } } };
      expect(layoutArg.scene.camera.eye.y).toBeLessThan(0);
    });

    it('should pass camera unmodified when invert is true and camera is provided', () => {
      const inputCamera = {
        center: { x: 0, y: 0, z: 0 },
        eye: { x: 0.02, y: -3.5, z: 0.2 },
        up: { x: 0, y: 0, z: 1 }
      };
      createPlot({ ...createDefaultParams(), view: '3d', invert: true, camera: inputCamera });

      const layoutArg = (Plotly.react as vi.Mock).mock.calls[0][2] as { scene: { camera: unknown } };
      expect(layoutArg.scene.camera).toEqual(inputCamera);
    });

    it('should pass camera unmodified when invert is false and camera is provided', () => {
      const inputCamera = {
        center: { x: 0, y: 0, z: 0 },
        eye: { x: 0.02, y: 3.5, z: 0.2 },
        up: { x: 0, y: 0, z: 1 }
      };
      createPlot({ ...createDefaultParams(), view: '3d', invert: false, camera: inputCamera });

      const layoutArg = (Plotly.react as vi.Mock).mock.calls[0][2] as { scene: { camera: unknown } };
      expect(layoutArg.scene.camera).toEqual(inputCamera);
    });

    it('should not mutate the original camera object', () => {
      const inputCamera = {
        center: { x: 0, y: 0, z: 0 },
        eye: { x: 0.02, y: -3.5, z: 0.2 },
        up: { x: 0, y: 0, z: 1 }
      };
      const originalY = inputCamera.eye.y;
      createPlot({ ...createDefaultParams(), view: '3d', invert: true, camera: inputCamera });

      expect(inputCamera.eye.y).toBe(originalY);
    });
  });

  describe('3D live camera from DOM', () => {
    it('should pass camera unmodified when DOM element has no _fullLayout but camera is provided', () => {
      const inputCamera = { center: { x: 0, y: 0, z: 0 }, eye: { x: 0.02, y: -3.5, z: 0.2 }, up: { x: 0, y: 0, z: 1 } };
      createPlot({ ...createDefaultParams(), view: '3d', camera: inputCamera });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      // Camera is always passed so Plotly has a valid reference for viewport operations.
      expect(layoutArg.scene.camera).toEqual(inputCamera);
    });

    it('should pass live DOM camera unmodified when available', () => {
      const domCamera = { center: { x: 0, y: 0, z: 0 }, eye: { x: 1, y: 2, z: 3 }, up: { x: 0, y: 0, z: 1 } };
      (mockElement as HTMLElement & { _fullLayout?: unknown })._fullLayout = { scene: { camera: domCamera } };

      const staleCamera = { center: { x: 0, y: 0, z: 0 }, eye: { x: 0.02, y: -3.5, z: 0.2 }, up: { x: 0, y: 0, z: 1 } };
      createPlot({ ...createDefaultParams(), view: '3d', camera: staleCamera });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      // Live DOM camera takes priority and is passed unmodified to layout.
      expect(layoutArg.scene.camera).toEqual(domCamera);
    });

    it('should prefer the live WebGL scene camera over the _fullLayout camera', () => {
      // Scroll-wheel zoom only mutates the WebGL camera and never syncs
      // _fullLayout.scene.camera, so the gl scene camera must win (bug #1032).
      const glCamera = { center: { x: 0, y: 0, z: 0 }, eye: { x: -1, y: 0.3, z: -1.2 }, up: { x: 0, y: 0, z: 1 } };
      const staleLayoutCamera = {
        center: { x: 0, y: 0, z: 0 },
        eye: { x: -2.7, y: -0.3, z: -2.2 },
        up: { x: 0, y: 0, z: 1 }
      };
      (mockElement as HTMLElement & { _fullLayout?: unknown })._fullLayout = {
        scene: { camera: staleLayoutCamera, _scene: { getCamera: () => glCamera } }
      };

      createPlot({ ...createDefaultParams(), view: '3d', camera: null });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.scene.camera).toEqual(glCamera);
    });

    it('should pass plotParams camera when DOM _fullLayout has no camera', () => {
      (mockElement as HTMLElement & { _fullLayout?: unknown })._fullLayout = { scene: {} };

      const inputCamera = { center: { x: 0, y: 0, z: 0 }, eye: { x: 0.02, y: -3.5, z: 0.2 }, up: { x: 0, y: 0, z: 1 } };
      createPlot({ ...createDefaultParams(), view: '3d', camera: inputCamera });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      // Fallback to plotParams camera, passed unmodified.
      expect(layoutArg.scene.camera).toEqual(inputCamera);
    });

    it('should not read DOM camera in 2D mode', () => {
      const domCamera = { center: { x: 0, y: 0, z: 0 }, eye: { x: 1, y: 2, z: 3 }, up: { x: 0, y: 0, z: 1 } };
      (mockElement as HTMLElement & { _fullLayout?: unknown })._fullLayout = { scene: { camera: domCamera } };

      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      // 2D layout has no scene
      expect(layoutArg.scene).toBeUndefined();
    });
  });

  describe('uirevision behaviour', () => {
    it('should set uirevision to "stable" in 3D layout when camera is provided', () => {
      const camera = { center: { x: 0, y: 0, z: 0 }, eye: { x: 0.02, y: -3.5, z: 0.2 }, up: { x: 0, y: 0, z: 1 } };
      createPlot({ ...createDefaultParams(), view: '3d', camera });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.uirevision).toBe('stable');
    });

    it('should always set uirevision to "stable" in 3D layout even when camera is null', () => {
      createPlot({ ...createDefaultParams(), view: '3d', camera: null });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.uirevision).toBe('stable');
    });

    it('should set uirevision to "stable" in 2D layout to preserve viewport', () => {
      createPlot({ ...createDefaultParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2];
      expect(layoutArg.uirevision).toBe('stable');
    });
  });

  describe('config identity across renders', () => {
    it('should pass the exact same config object to consecutive Plotly.react calls', () => {
      // Plotly.react diffs the config: a new object (fresh button closures) on each call
      // registers as a config change and downgrades the react into a full re-plot,
      // wiping the 2D zoom/pan state that uirevision would preserve (bug #1032).
      createPlot({ ...createDefaultParams(), view: '2d' });
      createPlot({ ...createDefaultParams(), view: '2d', currentObstacleUuid: 'obstacle-1' });

      const firstConfig = (Plotly.react as Mock).mock.calls[0][3];
      const secondConfig = (Plotly.react as Mock).mock.calls[1][3];
      expect(secondConfig).toBe(firstConfig);
    });

    it('should rebuild the config with the new button titles when the active language changes', () => {
      const enTranslations: Record<string, string> = { 'shared.studio.orbital-rotation': 'Orbital rotation' };
      const frTranslations: Record<string, string> = { 'shared.studio.orbital-rotation': 'Rotation orbitale' };
      const enTransloco = {
        translate: (key: string) => enTranslations[key] ?? key
      } as unknown as TranslocoService;
      const frTransloco = {
        translate: (key: string) => frTranslations[key] ?? key
      } as unknown as TranslocoService;

      createPlot({ ...createDefaultParams(), view: '2d', translocoService: enTransloco });
      createPlot({ ...createDefaultParams(), view: '2d', translocoService: frTransloco });

      const firstConfig = (Plotly.react as Mock).mock.calls[0][3];
      const secondConfig = (Plotly.react as Mock).mock.calls[1][3];

      expect(secondConfig).not.toBe(firstConfig);
      const orbitButton = (secondConfig.modeBarButtonsToAdd as { name: string; title: string }[]).find(
        (btn) => btn.name === 'customOrbitRotation'
      );
      expect(orbitButton?.title).toBe('Rotation orbitale');
    });

    it('should label floor points with the active language', () => {
      const frTransloco = {
        translate: (key: string, params?: { distance: string }) =>
          key === 'studio.floor.point-title' ? `Point ${params?.distance} m` : key
      } as unknown as TranslocoService;

      createPlot({
        ...createDefaultParams(),
        litData: { ...mockLitData, obstacles: [{ uuid: 'floor-1', points: [[0, 0, 5]] }] } as GetSectionOutput,
        floors: [
          {
            uuid: 'floor-1',
            supportUuid: 's0',
            referenceSupport: 'LEFT',
            points: [{ altitude: 5, distanceToRefSupport: 12 }]
          }
        ] as Floor[],
        supports: [{ uuid: 's0' }] as Support[],
        startSupport: 0,
        endSupport: 1,
        translocoService: frTransloco
      });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        scene: { annotations: { hovertext?: string; data?: { type?: string } }[] };
      };
      const floorPoints = layoutArg.scene.annotations.filter((a) => a.data?.type === 'floor');
      expect(floorPoints.map((a) => a.hovertext)).toEqual(['Point 12.00 m']);
    });
  });

  describe('cut strands marking', () => {
    const cutStrands = {
      spanUuid: 's0',
      supportRef: 'LEFT' as const,
      distanceSupportRef: null,
      cutStrands: [1],
      addMarking: true
    };
    const markingParams = () => ({
      ...createDefaultParams(),
      endSupport: 1,
      spanUuidToIndex: new Map([['s0', 0]]),
      cutStrands
    });
    const isMarkingIcon = (a: { hovertext?: string }) => a.hovertext === 'Cut strands';

    it('should draw the marking in the 3D scene', () => {
      createPlot({ ...markingParams(), view: '3d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as { scene: { annotations: { hovertext?: string }[] } };
      expect(layoutArg.scene.annotations.filter(isMarkingIcon)).toHaveLength(1);
    });

    it('should draw the marking in the 2D layout, its dashed line as a shape', () => {
      createPlot({ ...markingParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        annotations: { hovertext?: string }[];
        shapes: { type?: string }[];
      };
      expect(layoutArg.annotations.filter(isMarkingIcon)).toHaveLength(1);
      expect(layoutArg.shapes).toEqual([expect.objectContaining({ type: 'line' })]);
    });

    it.each(['2d', '3d'] as const)('should draw no marking in %s when the entry does not ask for one', (view) => {
      createPlot({ ...markingParams(), view, cutStrands: { ...cutStrands, addMarking: false } });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        annotations?: { hovertext?: string }[];
        scene?: { annotations: { hovertext?: string }[] };
      };
      const annotations = layoutArg.annotations ?? layoutArg.scene?.annotations ?? [];
      expect(annotations.filter(isMarkingIcon)).toHaveLength(0);
    });
  });

  describe('cable support manipulation icons', () => {
    const cableSupportManips = [
      {
        uuid: 'manip-1',
        supportUuid: 's0',
        chargeUuid: 'charge-1',
        manip1: {
          type: 'rope' as const,
          vertDisplacement: null,
          anchoring: null,
          lateralDistance: null,
          ropeLength: 2,
          shiftingClampLength: null
        },
        manip2: null
      }
    ];
    const manipParams = () => ({
      ...createDefaultParams(),
      spanUuidToIndex: new Map([['s0', 0]]),
      cableSupportManips
    });
    const isManipIcon = (a: { data?: { type?: string } }) => a.data?.type === 'cableSupportManip';

    it('should draw the icon in the 3D scene', () => {
      createPlot({ ...manipParams(), view: '3d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        scene: { annotations: { data?: { type?: string } }[] };
      };
      expect(layoutArg.scene.annotations.filter(isManipIcon)).toHaveLength(1);
    });

    it('should draw the icon in the 2D layout', () => {
      createPlot({ ...manipParams(), view: '2d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as { annotations: { data?: { type?: string } }[] };
      expect(layoutArg.annotations.filter(isManipIcon)).toHaveLength(1);
    });

    it.each(['2d', '3d'] as const)('should draw no icon in %s without a saved manipulation', (view) => {
      createPlot({ ...manipParams(), view, cableSupportManips: undefined });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        annotations?: { data?: { type?: string } }[];
        scene?: { annotations: { data?: { type?: string } }[] };
      };
      const annotations = layoutArg.annotations ?? layoutArg.scene?.annotations ?? [];
      expect(annotations.filter(isManipIcon)).toHaveLength(0);
    });

    it.each(['2d', '3d'] as const)('should draw no icon in %s for a support outside the visible window', (view) => {
      createPlot({ ...manipParams(), view, spanUuidToIndex: new Map([['s0', 3]]) });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        annotations?: { data?: { type?: string } }[];
        scene?: { annotations: { data?: { type?: string } }[] };
      };
      const annotations = layoutArg.annotations ?? layoutArg.scene?.annotations ?? [];
      expect(annotations.filter(isManipIcon)).toHaveLength(0);
    });
  });

  describe('cable span manipulation icons', () => {
    // The engine drew one manipulation in span 0: a virtual support whose sling holds the cable at [5, 0, 30]
    const spanManipParams = () => ({
      ...createDefaultParams(),
      endSupport: 1,
      supports: [{ uuid: 's0' }, { uuid: 's1' }] as Support[],
      litData: {
        ...mockLitData,
        coords: {
          ...mockLitData.coords,
          virtual_supports: [
            [
              [4, 2, 0],
              [4, 2, 35]
            ]
          ],
          virtual_insulators: [
            [
              [4, 2, 35],
              [5, 0, 30]
            ]
          ],
          virtual_supports_span_indices: [0]
        }
      }
    });
    const isSpanManipIcon = (a: { data?: { type?: string } }) => a.data?.type === 'cableSpanManip';

    it('should draw the icon in the 3D scene', () => {
      createPlot({ ...spanManipParams(), view: '3d' });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        scene: { annotations: { data?: { type?: string } }[] };
      };
      expect(layoutArg.scene.annotations.filter(isSpanManipIcon)).toHaveLength(1);
    });

    it('should draw the icon in the 2D layout, its dashed line as a shape next to the cut strands one', () => {
      createPlot({
        ...spanManipParams(),
        view: '2d',
        spanUuidToIndex: new Map([['s0', 0]]),
        cutStrands: { spanUuid: 's0', supportRef: 'LEFT', distanceSupportRef: null, cutStrands: [1], addMarking: true }
      });

      const layoutArg = (Plotly.react as Mock).mock.calls[0][2] as {
        annotations: { data?: { type?: string } }[];
        shapes: { type?: string; yanchor?: number }[];
      };
      expect(layoutArg.annotations.filter(isSpanManipIcon)).toHaveLength(1);
      expect(layoutArg.shapes).toHaveLength(2);
      expect(layoutArg.shapes[0]).toMatchObject({ type: 'line', yanchor: 30 });
    });
  });

  describe('modebar camera reset buttons removal', () => {
    it.each(['resetCameraDefault3d', 'resetCameraLastSave3d', 'resetScale2d', 'zoom3d', 'pan3d'])(
      'should include %s in modeBarButtonsToRemove',
      (buttonName) => {
        createPlot({ ...createDefaultParams() });

        const configArg = (Plotly.react as Mock).mock.calls[0][3];
        expect(configArg.modeBarButtonsToRemove).toContain(buttonName);
      }
    );
  });

  describe('custom reset view modebar button', () => {
    interface ModebarButton {
      name: string;
      title: string;
      click: (gd: unknown) => void;
    }
    const getResetViewButton = (): ModebarButton => {
      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const button = (configArg.modeBarButtonsToAdd as ModebarButton[]).find((btn) => btn.name === 'customResetView');
      return button!;
    };

    it('should be added to the modebar with a translated title', () => {
      const transloco = {
        translate: (key: string) => (key === 'shared.studio.reset-view' ? 'Reset view' : key)
      } as unknown as TranslocoService;
      createPlot({ ...createDefaultParams(), translocoService: transloco });

      expect(getResetViewButton().title).toBe('Reset view');
    });

    it.each([
      ['3d', true],
      ['2d', false],
      ['3d', false]
    ] as const)('should keep the plot axis direction in the layout meta (%s, invert %s)', (view, invert) => {
      createPlot({ ...createDefaultParams(), view, invert });

      expect((Plotly.react as Mock).mock.calls[0][2].meta).toEqual({ invert });
    });

    it.each([
      [false, -3.5],
      [true, 3.5]
    ])('should put the 3D camera back to the opening one when invert is %s', (invert, eyeY) => {
      createPlot({ ...createDefaultParams(), view: '3d', invert });
      (Plotly.relayout as Mock).mockClear();
      const gd = { layout: { meta: { invert } }, _fullLayout: { scene: {} } };

      getResetViewButton().click(gd);

      expect(Plotly.relayout).toHaveBeenCalledWith(gd, {
        'scene.camera': {
          center: { x: 0, y: 0, z: 0 },
          eye: { x: 0.02, y: eyeY, z: 0.2 },
          up: { x: 0, y: 0, z: 1 }
        }
      });
    });

    it.each([
      [false, true],
      [true, 'reversed']
    ])('should put the 2D axes back to their full extent when invert is %s', (invert, xAutorange) => {
      createPlot({ ...createDefaultParams(), view: '2d', invert });
      (Plotly.relayout as Mock).mockClear();
      const gd = { layout: { meta: { invert } }, _fullLayout: {} };

      getResetViewButton().click(gd);

      expect(Plotly.relayout).toHaveBeenCalledWith(gd, { 'xaxis.autorange': xAutorange, 'yaxis.autorange': true });
    });
  });

  describe('custom zoom/pan modebar buttons', () => {
    it('should include a custom zoom3d button in modeBarButtonsToAdd', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string }[];
      expect(addedButtons.some((btn) => btn.name === 'customZoom3d')).toBe(true);
    });

    it('should include a custom pan3d button in modeBarButtonsToAdd', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string }[];
      expect(addedButtons.some((btn) => btn.name === 'customPan3d')).toBe(true);
    });

    it('should set attr=scene.dragmode and val=zoom on the custom zoom3d button', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string; attr?: string; val?: string }[];
      const zoom3dBtn = addedButtons.find((btn) => btn.name === 'customZoom3d');
      expect(zoom3dBtn?.attr).toBe('scene.dragmode');
      expect(zoom3dBtn?.val).toBe('zoom');
    });

    it('should set attr=scene.dragmode and val=pan on the custom pan3d button', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string; attr?: string; val?: string }[];
      const pan3dBtn = addedButtons.find((btn) => btn.name === 'customPan3d');
      expect(pan3dBtn?.attr).toBe('scene.dragmode');
      expect(pan3dBtn?.val).toBe('pan');
    });

    it('should set attr=scene.dragmode and val=orbit on the custom orbit button', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string; attr?: string; val?: string }[];
      const orbitBtn = addedButtons.find((btn) => btn.name === 'customOrbitRotation');
      expect(orbitBtn?.attr).toBe('scene.dragmode');
      expect(orbitBtn?.val).toBe('orbit');
    });

    it('should set attr=scene.dragmode and val=turntable on the custom turntable button', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string; attr?: string; val?: string }[];
      const turntableBtn = addedButtons.find((btn) => btn.name === 'customTurntableRotation');
      expect(turntableBtn?.attr).toBe('scene.dragmode');
      expect(turntableBtn?.val).toBe('turntable');
    });

    it('should call setDragmodeDirect with zoom mode when custom zoom button is clicked', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string; click: (gd: unknown) => void }[];
      const zoom3dBtn = addedButtons.find((btn) => btn.name === 'customZoom3d');

      const updateActiveButton = vi.fn();
      const mockGd = {
        layout: { scene: { dragmode: 'orbit' } },
        _fullLayout: { scene: { dragmode: 'orbit', _scene: { camera: { mode: 'orbit', keyBindingMode: 'rotate' } } } },
        _modeBar: { updateActiveButton }
      };
      zoom3dBtn!.click(mockGd);

      expect(mockGd._fullLayout.scene._scene.camera.mode).toBe('zoom');
      expect(mockGd._fullLayout.scene._scene.camera.keyBindingMode).toBe('zoom');
      expect(mockGd._fullLayout.scene.dragmode).toBe('zoom');
      expect(mockGd.layout.scene.dragmode).toBe('zoom');
      expect(updateActiveButton).toHaveBeenCalledOnce();
    });

    it('should call setDragmodeDirect with pan mode when custom pan button is clicked', () => {
      createPlot({ ...createDefaultParams() });

      const configArg = (Plotly.react as Mock).mock.calls[0][3];
      const addedButtons = configArg.modeBarButtonsToAdd as { name: string; click: (gd: unknown) => void }[];
      const pan3dBtn = addedButtons.find((btn) => btn.name === 'customPan3d');

      const updateActiveButton = vi.fn();
      const mockGd = {
        layout: { scene: { dragmode: 'orbit' } },
        _fullLayout: { scene: { dragmode: 'orbit', _scene: { camera: { mode: 'orbit', keyBindingMode: 'rotate' } } } },
        _modeBar: { updateActiveButton }
      };
      pan3dBtn!.click(mockGd);

      expect(mockGd._fullLayout.scene._scene.camera.mode).toBe('pan');
      expect(mockGd._fullLayout.scene._scene.camera.keyBindingMode).toBe('pan');
      expect(mockGd._fullLayout.scene.dragmode).toBe('pan');
      expect(mockGd.layout.scene.dragmode).toBe('pan');
      expect(updateActiveButton).toHaveBeenCalledOnce();
    });
  });
});

describe('applyRestoreCamera', () => {
  it('should call Plotly.relayout with scene.camera', async () => {
    const camera = { eye: { x: 1, y: 2, z: 3 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
    await applyRestoreCamera('my-plot', camera as never);
    expect(Plotly.relayout).toHaveBeenCalledWith('my-plot', { 'scene.camera': camera });
  });
});
