import type { Data } from 'plotly.js-dist-min';
import type { Section, SpanLoad, CableSupportManipulation } from '@shared/domain';
import type { Support } from '@shared/domain/models/support.model';
import type { ChargeData } from '@shared/domain/models/charge.model';
import type { PlotOptions, SelectedDisplayOptions } from '@shared/types/plot.types';
import type { GetSectionOutput } from '@services/worker_python/tasks/types';
import { mergeCableSupportManips } from '@shared/domain/helpers/cable-support-manip.helpers';
import { createPlotData } from './createPlotData';
import { createShadowPlotData } from './createShadowPlotData';
import { LoadType } from './createLoadAnnotations';
import type { SectionPlotParams, SectionPlotParamsInput } from './sectionPlotParams.interfaces';

/**
 * Span loads to display for the visible span window: one entry per visible span (`null` when it has none).
 * Empty when loads are hidden or no section is loaded.
 */
export const getSpanLoadsToDisplay = (
  displayOptions: SelectedDisplayOptions,
  plotOptions: PlotOptions,
  section: Section | null,
  temporaryLoadData: ChargeData | null
): (SpanLoad | null)[] => {
  if (!displayOptions.loads || !section) {
    return [];
  }

  const supportsUuids = section.supports
    .slice(plotOptions.startSupport, plotOptions.endSupport)
    .map((support) => support.uuid);

  const spanLoads =
    temporaryLoadData?.spanLoads?.filter(
      (load) =>
        !!load &&
        (load.type === LoadType.MARKING ? load.loadPosition !== 0 : load.loadWeight !== 0 || load.loadPosition !== 0)
    ) ?? [];

  return supportsUuids.map((supportUuid) => spanLoads.find((load) => load.supportUuid === supportUuid) ?? null);
};

/** Saved cable support manipulations of the displayed load case, resolved like the engine load initialization does. */
export const getSavedCableSupportManips = (section: Section | null | undefined): CableSupportManipulation[] => {
  const chargeUuid = section?.selected_charge_uuid;
  if (!section || !chargeUuid) return [];

  const charge = section.charges?.find((c) => c?.uuid === chargeUuid);
  return mergeCableSupportManips(charge?.data?.supportManipParams, section.cable_support_manipulations, chargeUuid);
};

/** Builds the section traces, prepended with the base-state shadow traces when enabled. */
export const buildPlotData = (
  litData: GetSectionOutput,
  baseLitData: GetSectionOutput | null,
  plotOptions: PlotOptions,
  displayOptions: SelectedDisplayOptions,
  supports: Support[]
): Data[] => {
  const sectionPlotData = createPlotData(litData, plotOptions, supports);
  const plotData: Data[] = Array.isArray(sectionPlotData) ? sectionPlotData : [];
  if (!displayOptions.baseState || !baseLitData) {
    return plotData;
  }
  const shadowData = createShadowPlotData(baseLitData, plotOptions);
  const safeShadowData: Data[] = Array.isArray(shadowData) ? shadowData : [];
  return [...safeShadowData, ...plotData];
};

/**
 * Assembles the `createPlot` parameters (except the DOM element, document and translation) from a section state.
 * Shared by the studio plot and the snapshot service, so both draw the same traces from the same inputs.
 */
export const buildSectionPlotParams = (input: SectionPlotParamsInput): SectionPlotParams => {
  const { plotOptions, section, displayOptions } = input;
  const supports = section?.supports ?? [];
  // A span starts at its left support, so `endSupport` itself belongs to the next span and is excluded.
  const visibleSupportUuids = new Set(
    supports.slice(plotOptions.startSupport, plotOptions.endSupport).map((s) => s.uuid)
  );
  const isMeasureSupportVisible = !!input.measureSupportUuid && visibleSupportUuids.has(input.measureSupportUuid);

  return {
    data: buildPlotData(input.litData, input.baseLitData, plotOptions, displayOptions, supports),
    invert: plotOptions.invert,
    view: plotOptions.view,
    side: plotOptions.side,
    spanLoads: getSpanLoadsToDisplay(displayOptions, plotOptions, section, input.temporaryLoadData),
    litData: input.litData,
    startSupport: plotOptions.startSupport,
    endSupport: plotOptions.endSupport,
    currentObstacleUuid: input.currentObstacleUuid,
    currentObstaclePointIndex: input.currentObstaclePointIndex,
    obstacles: input.obstacles,
    supports,
    floors: section?.floors ?? [],
    selectedFloorUuid: input.selectedFloorUuid,
    selectedFloorPointIndex: input.selectedFloorPointIndex,
    camera: input.camera,
    pendingRestore: input.pendingRestore,
    aspectRatio: input.aspectRatio,
    scalingFactors: input.scalingFactors,
    distances: input.distances,
    distanceType: input.distanceType,
    distanceMeasuringPoints: isMeasureSupportVisible ? input.distanceMeasuringPoints : [],
    selectedDisplayOptions: displayOptions,
    cableModifications: input.temporaryLoadData?.cableModifParams ?? [],
    spanUuidToIndex: new Map<string, number>(supports.map((support, index) => [support.uuid, index])),
    cableSupportManips: getSavedCableSupportManips(section),
    cutStrands: section?.rrts_cut_strands ?? null
  };
};
