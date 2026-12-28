/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { TestBed } from '@angular/core/testing';
import { DOCUMENT } from '@angular/common';
import { PlotOptionsService } from './plot-options.service';
import { ScalingFactors, PlotOptions } from '@shared/types/plot.types';
import { Camera } from 'plotly.js-dist-min';
import { vi } from 'vitest';

describe('PlotOptionsService', () => {
  let service: PlotOptionsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PlotOptionsService, { provide: DOCUMENT, useValue: document }]
    });
    service = TestBed.inject(PlotOptionsService);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize plotOptions with default values', () => {
      const opts = service.plotOptions();
      expect(opts.view).toBe('3d');
      expect(opts.side).toBe('profile');
      expect(opts.startSupport).toBe(0);
      expect(opts.endSupport).toBe(1);
      expect(opts.invert).toBe(false);
    });

    it('should initialize selectedDisplayOptions with default values', () => {
      const opts = service.selectedDisplayOptions();
      expect(opts.loads).toBe(true);
      expect(opts.baseState).toBe(false);
      expect(opts.floor).toBe(true);
      expect(opts.obstacles).toBe(true);
    });

    it('should initialize scalingFactors with default values', () => {
      const factors = service.scalingFactors();
      expect(factors).toEqual({ x: 1, y: 1, z: 1, aspectMode: 'data' });
    });

    it('should initialize camera to null', () => {
      expect(service.camera()).toBeNull();
    });

    it('should initialize isFreePositioningMode to false', () => {
      expect(service.isFreePositioningMode()).toBe(false);
    });
  });

  describe('setScalingFactors', () => {
    it('should update the scalingFactors signal', () => {
      const newFactors: ScalingFactors = { x: 2, y: 3, z: 4, aspectMode: 'cube' };
      service.setScalingFactors(newFactors);
      expect(service.scalingFactors()).toEqual(newFactors);
    });

    it('should replace previous factors entirely', () => {
      service.setScalingFactors({ x: 5, y: 5, z: 5, aspectMode: 'cube' });
      service.setScalingFactors({ x: 1, y: 1, z: 1, aspectMode: 'data' });
      expect(service.scalingFactors()).toEqual({ x: 1, y: 1, z: 1, aspectMode: 'data' });
    });
  });

  describe('getCamera', () => {
    it('should return null when there is no DOM element with the plot id', () => {
      document.getElementById = vi.fn().mockReturnValue(null);
      expect(service.getCamera()).toBeNull();
    });

    it('should return the camera when the element has a _fullLayout with camera', () => {
      const mockCamera: Camera = { eye: { x: 1, y: 1, z: 1 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: { scene: { camera: mockCamera } } });
      expect(service.getCamera()).toEqual(mockCamera);
    });

    it('should prefer the live WebGL scene camera over the _fullLayout camera', () => {
      // Scroll-wheel zoom only mutates the WebGL camera and never syncs
      // _fullLayout.scene.camera, so the gl scene camera must win (bug #1032).
      const glCamera: Camera = {
        eye: { x: -1, y: 0.3, z: -1.2 },
        center: { x: 0, y: 0, z: 0 },
        up: { x: 0, y: 0, z: 1 }
      };
      const staleCamera: Camera = {
        eye: { x: -2.7, y: -0.3, z: -2.2 },
        center: { x: 0, y: 0, z: 0 },
        up: { x: 0, y: 0, z: 1 }
      };
      document.getElementById = vi
        .fn()
        .mockReturnValue({ _fullLayout: { scene: { camera: staleCamera, _scene: { getCamera: () => glCamera } } } });
      expect(service.getCamera()).toEqual(glCamera);
    });

    it('should return null when the element has no _fullLayout', () => {
      document.getElementById = vi.fn().mockReturnValue({});
      expect(service.getCamera()).toBeNull();
    });

    it('should return null when _fullLayout has no scene', () => {
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: {} });
      expect(service.getCamera()).toBeNull();
    });
  });

  describe('refreshCamera', () => {
    it('should update camera signal when value differs from current', () => {
      service.camera.set(null);
      const mockCamera: Camera = { eye: { x: 2, y: 2, z: 2 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: { scene: { camera: mockCamera } } });

      service.refreshCamera();

      expect(service.camera()).toEqual(mockCamera);
    });

    it('should not update camera signal when value is already equal', () => {
      const mockCamera: Camera = { eye: { x: 2, y: 2, z: 2 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      service.camera.set(mockCamera);
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: { scene: { camera: mockCamera } } });
      const setCameraSpy = vi.spyOn(service.camera, 'set');

      service.refreshCamera();

      expect(setCameraSpy).not.toHaveBeenCalled();
    });

    it('should read the given plot element even when it is detached from the document', () => {
      const liveCamera: Camera = { eye: { x: 1, y: 1, z: 1 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      const staleCamera: Camera = { eye: { x: 9, y: 9, z: 9 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      document.getElementById = vi.fn().mockReturnValue(null);
      const detachedPlot = {
        _fullLayout: { scene: { camera: staleCamera, _scene: { getCamera: () => liveCamera } } }
      } as unknown as HTMLElement;

      service.refreshCamera(detachedPlot);

      expect(service.camera()).toEqual(liveCamera);
    });

    it('should keep the saved 3D camera when the plot is a 2D one (no camera to read)', () => {
      const savedCamera: Camera = {
        eye: { x: 2, y: 2, z: 2 },
        center: { x: 0, y: 0, z: 0 },
        up: { x: 0, y: 0, z: 1 }
      };
      service.camera.set(savedCamera);
      const plot2d = { _fullLayout: { xaxis: { autorange: true } } } as unknown as HTMLElement;

      expect(service.refreshCamera(plot2d)).toBeNull();
      expect(service.camera()).toEqual(savedCamera);
    });

    it('should keep the camera signal when there is no plot element', () => {
      const mockCamera: Camera = { eye: { x: 2, y: 2, z: 2 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      service.camera.set(mockCamera);
      document.getElementById = vi.fn().mockReturnValue(null);

      expect(service.refreshCamera()).toBeNull();
      expect(service.refreshCamera(null)).toBeNull();
      expect(service.camera()).toEqual(mockCamera);
    });

    it('should return the current camera value', () => {
      const mockCamera: Camera = { eye: { x: 3, y: 3, z: 3 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: { scene: { camera: mockCamera } } });

      const result = service.refreshCamera();

      expect(result).toEqual(mockCamera);
    });
  });

  describe('refreshZoom2d', () => {
    const zoomedLayout = { xaxis: { autorange: false, range: [1, 2] }, yaxis: { range: [3, 4] } };

    it('should store the live ranges once the user has zoomed', () => {
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: zoomedLayout });

      service.refreshZoom2d();

      expect(service.zoom2d()).toEqual({ x: [1, 2], y: [3, 4] });
    });

    it('should read the ranges of the given plot element even when it is detached from the document', () => {
      document.getElementById = vi.fn().mockReturnValue(null);

      service.refreshZoom2d({ _fullLayout: zoomedLayout } as unknown as HTMLElement);

      expect(service.zoom2d()).toEqual({ x: [1, 2], y: [3, 4] });
    });

    it('should keep the ranges when there is no plot element', () => {
      service.zoom2d.set({ x: [1, 2], y: [3, 4] });
      document.getElementById = vi.fn().mockReturnValue(null);

      service.refreshZoom2d();
      service.refreshZoom2d(null);

      expect(service.zoom2d()).toEqual({ x: [1, 2], y: [3, 4] });
    });

    it('should store null while the plot is auto-ranged', () => {
      service.zoom2d.set({ x: [1, 2], y: [3, 4] });
      document.getElementById = vi
        .fn()
        .mockReturnValue({ _fullLayout: { xaxis: { autorange: true, range: [1, 2] }, yaxis: { range: [3, 4] } } });

      service.refreshZoom2d();

      expect(service.zoom2d()).toBeNull();
    });

    it('should store null when ranges are not finite numbers', () => {
      document.getElementById = vi
        .fn()
        .mockReturnValue({ _fullLayout: { xaxis: { autorange: false, range: [1, NaN] }, yaxis: { range: [3, 4] } } });

      service.refreshZoom2d();

      expect(service.zoom2d()).toBeNull();
    });

    it('should not write the signal when the value is unchanged', () => {
      service.zoom2d.set({ x: [1, 2], y: [3, 4] });
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: zoomedLayout });
      const setSpy = vi.spyOn(service.zoom2d, 'set');

      service.refreshZoom2d();

      expect(setSpy).not.toHaveBeenCalled();
    });

    it('should clear zoom2d and pendingZoom2dRestore on reset', () => {
      service.zoom2d.set({ x: [1, 2], y: [3, 4] });
      service.pendingZoom2dRestore.set({ x: [1, 2], y: [3, 4] });

      service.reset();

      expect(service.zoom2d()).toBeNull();
      expect(service.pendingZoom2dRestore()).toBeNull();
    });
  });

  describe('plotOptionsChange', () => {
    const loadingFalse = () => false;
    const loadingTrue = () => true;

    beforeEach(() => {
      // prevent real DOM lookups for camera
      document.getElementById = vi.fn().mockReturnValue(null);
    });

    it('should update plotOptions with given partial values', () => {
      service.plotOptionsChange({ view: '2d' }, loadingFalse);
      expect(service.plotOptions().view).toBe('2d');
      expect(service.plotOptions().side).toBe('profile');
    });

    it('should merge partial values without overwriting unchanged fields', () => {
      service.plotOptionsChange({ side: 'face' }, loadingFalse);
      expect(service.plotOptions().side).toBe('face');
      expect(service.plotOptions().view).toBe('3d');
    });

    it('should call onProjectionNeeded when view changes and not loading', () => {
      const onProjectionNeeded = vi.fn();
      service.plotOptionsChange({ view: '2d' }, loadingFalse, onProjectionNeeded);
      expect(onProjectionNeeded).toHaveBeenCalledTimes(1);
    });

    it('should NOT call onProjectionNeeded when loading is true', () => {
      const onProjectionNeeded = vi.fn();
      service.plotOptionsChange({ view: '2d' }, loadingTrue, onProjectionNeeded);
      expect(onProjectionNeeded).not.toHaveBeenCalled();
    });

    it('should NOT call onProjectionNeeded when only invert changes', () => {
      const onProjectionNeeded = vi.fn();
      service.plotOptionsChange({ invert: true }, loadingFalse, onProjectionNeeded);
      expect(onProjectionNeeded).not.toHaveBeenCalled();
    });

    it('should call onProjectionNeeded when side changes in 3d view', () => {
      const onProjectionNeeded = vi.fn();
      service.plotOptionsChange({ side: 'face' }, loadingFalse, onProjectionNeeded);
      expect(onProjectionNeeded).toHaveBeenCalledTimes(1);
    });

    it('should work without onProjectionNeeded callback', () => {
      expect(() => service.plotOptionsChange({ view: '2d' }, loadingFalse)).not.toThrow();
    });

    it('should not call refreshCamera on plotOptionsChange', () => {
      const refreshCameraSpy = vi.spyOn(service, 'refreshCamera');
      service.plotOptionsChange({ view: '2d' }, loadingFalse);
      expect(refreshCameraSpy).not.toHaveBeenCalled();
    });
  });

  describe('frozenSpan', () => {
    it('should snapshot the current startSupport when free positioning is switched on', () => {
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 4, endSupport: 5, invert: false });
      service.setFreePositioningMode(true, 'floor');
      expect(service.frozenSpan()).toBe(4);
    });

    it('should snapshot the provided span index over the plot startSupport', () => {
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 4, endSupport: 5, invert: false });
      service.setFreePositioningMode(true, 'floor', 9);
      expect(service.frozenSpan()).toBe(9);
    });

    it('should fall back to startSupport when the provided span index is null', () => {
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 4, endSupport: 5, invert: false });
      service.setFreePositioningMode(true, 'floor', null);
      expect(service.frozenSpan()).toBe(4);
    });

    it('should not change the frozen span while free positioning stays on', () => {
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 4, endSupport: 5, invert: false });
      service.setFreePositioningMode(true, 'floor');
      // A later plot span change must not move the frozen span.
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 7, endSupport: 8, invert: false });
      expect(service.frozenSpan()).toBe(4);
    });

    it('should re-capture the current span when re-entering free positioning', () => {
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 2, endSupport: 3, invert: false });
      service.setFreePositioningMode(true, 'floor');
      service.setFreePositioningMode(false, 'floor');
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 6, endSupport: 7, invert: false });
      service.setFreePositioningMode(true, 'floor');
      expect(service.frozenSpan()).toBe(6);
    });

    it('should reset the frozen span to 0 on reset', () => {
      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 4, endSupport: 5, invert: false });
      service.setFreePositioningMode(true, 'floor');
      service.reset();
      expect(service.frozenSpan()).toBe(0);
    });
  });

  describe('reset', () => {
    it('should reset plotOptions to defaults', () => {
      service.plotOptions.set({ view: '2d', side: 'face', startSupport: 5, endSupport: 10, invert: true });
      service.reset();
      const opts = service.plotOptions();
      expect(opts.view).toBe('3d');
      expect(opts.side).toBe('profile');
      expect(opts.startSupport).toBe(0);
      expect(opts.endSupport).toBe(1);
      expect(opts.invert).toBe(false);
    });

    it('should reset camera to null', () => {
      const mockCamera: Camera = { eye: { x: 1, y: 1, z: 1 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      service.camera.set(mockCamera);
      service.reset();
      expect(service.camera()).toBeNull();
    });

    it('should reset pendingCameraRestore to null', () => {
      const mockCamera: Camera = { eye: { x: 1, y: 1, z: 1 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      service.pendingCameraRestore.set(mockCamera);
      service.reset();
      expect(service.pendingCameraRestore()).toBeNull();
    });

    it('should reset isFreePositioningMode to false', () => {
      service.isFreePositioningMode.set(true);
      service.reset();
      expect(service.isFreePositioningMode()).toBe(false);
    });

    it('should reset scalingFactors to defaults', () => {
      service.setScalingFactors({ x: 5, y: 5, z: 5, aspectMode: 'cube' });
      service.reset();
      expect(service.scalingFactors()).toEqual({ x: 1, y: 1, z: 1, aspectMode: 'data' });
    });

    it('should reset plotOptions even when called multiple times', () => {
      const opts: PlotOptions = { view: '2d', side: 'face', startSupport: 5, endSupport: 10, invert: true };
      service.plotOptions.set(opts);
      service.reset();
      service.plotOptions.set(opts);
      service.reset();
      expect(service.plotOptions().view).toBe('3d');
    });
  });

  describe('setFreePositioningMode', () => {
    it('should start with no free positioning source', () => {
      expect(service.isFreePositioningMode()).toBe(false);
      expect(service.freePositioningSource()).toBeNull();
    });

    it('should record which feature drives the mode, so the matching plot renders', () => {
      service.setFreePositioningMode(true, 'floor');

      expect(service.isFreePositioningMode()).toBe(true);
      expect(service.freePositioningSource()).toBe('floor');
    });

    it('should clear the source when the mode is turned off', () => {
      service.setFreePositioningMode(true, 'obstacle');

      service.setFreePositioningMode(false, 'obstacle');

      expect(service.isFreePositioningMode()).toBe(false);
      expect(service.freePositioningSource()).toBeNull();
    });

    it('should switch the source when another feature takes over', () => {
      service.setFreePositioningMode(true, 'obstacle');

      service.setFreePositioningMode(true, 'floor');

      expect(service.freePositioningSource()).toBe('floor');
    });

    it('should keep the mode a new source just took over when the previous one is destroyed', () => {
      service.setFreePositioningMode(true, 'floor');
      service.setFreePositioningMode(true, 'obstacle');

      // The floor plot component is destroyed by the handover: its ngOnDestroy safety net fires last.
      service.setFreePositioningMode(false, 'floor');

      expect(service.isFreePositioningMode()).toBe(true);
      expect(service.freePositioningSource()).toBe('obstacle');
    });

    it('should clear the source on reset', () => {
      service.setFreePositioningMode(true, 'floor');

      service.reset();

      expect(service.isFreePositioningMode()).toBe(false);
      expect(service.freePositioningSource()).toBeNull();
    });
  });

  describe('freePositioningSavedView', () => {
    const viewOptions: PlotOptions = { view: '3d', side: 'face', startSupport: 2, endSupport: 6, invert: true };

    it('should initialize to null', () => {
      expect(service.freePositioningSavedView()).toBeNull();
    });

    it('should snapshot the current plot options and live camera when the mode is switched on', () => {
      const cam: Camera = { eye: { x: 1, y: 1, z: 1 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      document.getElementById = vi.fn().mockReturnValue({ _fullLayout: { scene: { camera: cam } } });
      service.plotOptions.set(viewOptions);

      service.setFreePositioningMode(true, 'floor');

      expect(service.freePositioningSavedView()).toEqual({ plotOptions: viewOptions, camera: cam });
    });

    it('should keep the pre-fp snapshot when the forced 2D reprojection changes the options', () => {
      service.plotOptions.set(viewOptions);
      service.setFreePositioningMode(true, 'floor');

      service.plotOptions.set({ view: '2d', side: 'profile', startSupport: 3, endSupport: 4, invert: false });

      expect(service.freePositioningSavedView()?.plotOptions).toEqual(viewOptions);
    });

    it('should keep the snapshot when the mode is switched off so PlotService can restore it', () => {
      service.plotOptions.set(viewOptions);
      service.setFreePositioningMode(true, 'floor');

      service.setFreePositioningMode(false, 'floor');

      expect(service.freePositioningSavedView()?.plotOptions).toEqual(viewOptions);
    });

    it('should re-capture the view when re-entering free positioning', () => {
      service.plotOptions.set(viewOptions);
      service.setFreePositioningMode(true, 'floor');
      service.setFreePositioningMode(false, 'floor');
      const newOptions: PlotOptions = { view: '2d', side: 'profile', startSupport: 1, endSupport: 2, invert: false };
      service.plotOptions.set(newOptions);

      service.setFreePositioningMode(true, 'floor');

      expect(service.freePositioningSavedView()?.plotOptions).toEqual(newOptions);
    });

    it('should clear the snapshot on reset', () => {
      service.plotOptions.set(viewOptions);
      service.setFreePositioningMode(true, 'floor');

      service.reset();

      expect(service.freePositioningSavedView()).toBeNull();
    });
  });

  describe('pendingCameraRestore', () => {
    it('should initialize to null', () => {
      expect(service.pendingCameraRestore()).toBeNull();
    });

    it('should store a camera when set', () => {
      const cam: Camera = { eye: { x: 1, y: 2, z: 3 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      service.pendingCameraRestore.set(cam);
      expect(service.pendingCameraRestore()).toEqual(cam);
    });

    it('should be cleared after set to null', () => {
      const cam: Camera = { eye: { x: 1, y: 2, z: 3 }, center: { x: 0, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } };
      service.pendingCameraRestore.set(cam);
      service.pendingCameraRestore.set(null);
      expect(service.pendingCameraRestore()).toBeNull();
    });
  });
});
