import { cloneDeep } from 'lodash';
import { WritableSignal } from '@angular/core';
import { ChargeData } from '@shared/domain/models/charge.model';
import { SaveLoadCaseOptions } from './load-forms.interfaces';

/**
 * Stand-in for `LoadFormsService.saveTemporaryLoadDataInSection` in component specs, following its contract on the
 * `temporaryLoadData` of `host` (the `PlotService` mock): on success it applies `mutate`, then runs
 * `persistSectionChanges`; on failure it runs neither; a rejected `persistSectionChanges` reverts `mutate` and rejects.
 */
export const fakeSaveLoadCase =
  (host: { temporaryLoadData?: ChargeData | null }, succeeds = true) =>
  async (options: SaveLoadCaseOptions = {}): Promise<boolean> => {
    if (!succeeds) return false;
    const data = host.temporaryLoadData;
    const snapshot = cloneDeep(data);
    if (data) options.mutate?.(data);
    try {
      await options.persistSectionChanges?.();
    } catch (error) {
      if (options.mutate) host.temporaryLoadData = snapshot;
      throw error;
    }
    return true;
  };

/**
 * Stand-in for a failed `LoadFormsService.saveTemporaryLoadDataInSection` in component specs: like the real service,
 * it restores the saved load case (`savedData`) into `host.temporaryLoadData`, bumps `restoredLoadCase` and resolves
 * false.
 */
export const fakeFailedSaveLoadCase =
  (
    host: { temporaryLoadData?: ChargeData | null },
    loadForms: { restoredLoadCase: WritableSignal<number> },
    savedData: ChargeData
  ) =>
  async (): Promise<boolean> => {
    host.temporaryLoadData = cloneDeep(savedData);
    loadForms.restoredLoadCase.update((revision) => revision + 1);
    return false;
  };
