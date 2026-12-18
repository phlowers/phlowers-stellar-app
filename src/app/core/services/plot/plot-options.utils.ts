/**
 * Copyright (c) 2025, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Camera } from 'plotly.js-dist-min';
import { AspectRatio, PlotOptions, Zoom2d } from '@shared/types/plot.types';

/**
 * Checks whether a projection refresh is needed based on changed plot options.
 * @param oldOptions - Previous plot options
 * @param newOptions - New plot options
 * @param loading - Whether a calculation is currently in progress
 * @returns `true` if the projection should be refreshed
 */
export const checkIfProjectionNeedRefresh = (
  oldOptions: PlotOptions,
  newOptions: PlotOptions,
  loading: boolean
): boolean => {
  if (loading) {
    return false;
  }
  const oldView = oldOptions.view;
  const newView = newOptions.view;
  const oldSide = oldOptions.side;
  const newSide = newOptions.side;
  if (oldView !== newView || oldSide !== newSide) {
    return true;
  }
  if (newView !== '2d') {
    return false;
  }
  const oldStartSupport = oldOptions.startSupport;
  const oldEndSupport = oldOptions.endSupport;
  const newStartSupport = newOptions.startSupport;
  const newEndSupport = newOptions.endSupport;
  if (oldStartSupport !== newStartSupport || oldEndSupport !== newEndSupport) {
    return true;
  }
  return false;
};

/**
 * Reads the current 3D camera directly from a Plotly DOM element's internal state,
 * bypassing whatever camera value the Angular signal layer last recorded.
 *
 * The WebGL scene camera (`_scene.getCamera()`) is the source of truth: scroll-wheel
 * zoom only mutates the WebGL camera and never syncs `_fullLayout.scene.camera`, so
 * reading the latter after a wheel zoom returns a stale value — feeding it back into
 * the layout on the next Plotly.react snaps the view back (bug #1032). The layout
 * camera is only used as a fallback before the gl scene exists.
 * @param el - The Plotly chart element, attached to the document or not (its state outlives its detachment).
 * @returns The live camera, or `null` if the element or its camera data doesn't exist yet.
 */
export const readLiveCamera = (el: HTMLElement | null): Camera | null => {
  const scene = (
    el as
      | (HTMLElement & {
          _fullLayout?: { scene?: { camera?: Camera; _scene?: { getCamera?: () => Camera } } };
        })
      | null
  )?._fullLayout?.scene;
  return scene?._scene?.getCamera?.() ?? scene?.camera ?? null;
};

/**
 * `readLiveCamera` on the element of the document having the given id.
 * @param documentRef - The document to look up the plot element in.
 * @param plotId - The DOM id of the Plotly chart container.
 */
export const getLiveCamera = (documentRef: Document, plotId: string): Camera | null =>
  readLiveCamera(documentRef.getElementById(plotId));

const isRange = (range: unknown): range is [number, number] =>
  Array.isArray(range) && range.length === 2 && range.every((value) => Number.isFinite(value));

/**
 * Validates an untrusted (persisted) value as 2D axis ranges.
 * @returns The ranges when both axes hold two finite numbers, otherwise `null`.
 */
export const toZoom2d = (value: unknown): Zoom2d | null => {
  const { x, y } = (value ?? {}) as Partial<Zoom2d>;
  return isRange(x) && isRange(y) ? { x: [x[0], x[1]], y: [y[0], y[1]] } : null;
};

/**
 * Validates an untrusted (persisted) value as a 3D aspect ratio.
 * @returns The ratio when its three components are finite and positive, otherwise `null`.
 */
export const toAspectRatio = (value: unknown): AspectRatio | null => {
  const { x, y, z } = (value ?? {}) as Partial<AspectRatio>;
  const isValid = (component: unknown): component is number => Number.isFinite(component) && (component as number) > 0;
  return isValid(x) && isValid(y) && isValid(z) ? { x, y, z } : null;
};

/**
 * Reads the 2D axis ranges currently displayed by Plotly.
 * @param el - The Plotly chart element, attached to the document or not.
 * @returns The ranges, or `null` when the plot is not a zoomed/panned 2D plot (autorange still active).
 */
export const readLiveZoom2d = (el: HTMLElement | null): Zoom2d | null => {
  const { xaxis, yaxis } =
    (
      el as
        | (HTMLElement & {
            _fullLayout?: { xaxis?: { range?: unknown; autorange?: unknown }; yaxis?: { range?: unknown } };
          })
        | null
    )?._fullLayout ?? {};
  // Plotly turns autorange off on the x axis as soon as the user zooms or pans
  return xaxis?.autorange === false ? toZoom2d({ x: xaxis.range, y: yaxis?.range }) : null;
};

/**
 * `readLiveZoom2d` on the element of the document having the given id.
 * @param documentRef - The document used to locate the plot element.
 * @param plotId - The DOM id of the Plotly chart container.
 */
export const getLiveZoom2d = (documentRef: Document, plotId: string): Zoom2d | null =>
  readLiveZoom2d(documentRef.getElementById(plotId));
