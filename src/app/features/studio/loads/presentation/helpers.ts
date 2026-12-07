import { SpanLoad } from '@shared/domain';
import { ChargeData, LoadType } from '@shared/domain/models/charge.model';

/** Default empty span load used as a template for new span loads. */
export const emptySpanLoad: SpanLoad = {
  supportUuid: '',
  loadPosition: 0,
  loadWeight: 0,
  type: LoadType.PUNCTUAL,
  referenceSupport: 'LEFT'
};

/**
 * Resets, in place, the span load of the given support to an empty load. Meant as the `mutate` option of
 * `LoadFormsService.saveTemporaryLoadDataInSection`, which reverts it if the calculation fails.
 */
export function resetSpanLoad(data: ChargeData, supportUuid: string): void {
  const spanLoad = data.spanLoads?.find((s) => s.supportUuid === supportUuid);
  if (!spanLoad) return;
  Object.assign(spanLoad, { ...emptySpanLoad, supportUuid });
}
