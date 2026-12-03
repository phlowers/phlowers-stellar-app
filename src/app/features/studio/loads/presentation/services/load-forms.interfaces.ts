import { ChargeData } from '@shared/domain/models/charge.model';

/** Options of `LoadFormsService.saveTemporaryLoadDataInSection`. */
export interface SaveLoadCaseOptions {
  /**
   * In-memory change applied to the load case data before the calculation (deletions). Undone with the rest of the
   * unsaved data when the load case is restored from storage after a failure.
   */
  mutate?: (data: ChargeData) => void;
  /**
   * Section writes (manipulation / cable modification records), run only after a successful calculation, before the
   * load case is written.
   */
  persistSectionChanges?: () => Promise<void>;
}
