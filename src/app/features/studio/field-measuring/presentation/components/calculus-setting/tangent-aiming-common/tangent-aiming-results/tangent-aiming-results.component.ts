import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MessageModule } from 'primeng/message';
import { TranslocoModule } from '@jsverse/transloco';
import { LocalizedNumberPipe } from '@shared/pipes/localized-number.pipe';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { TangentAimingSupportResult } from '@features/studio/field-measuring/domain/types';

/**
 * Calculation error and results (parameter, uncertainty, criterion) of a tangent aiming form, plus the computed
 * cable tangent angle when the parameter was the entered value (`parametre` calculation type).
 * Parameter and uncertainty are shown in whole meters, the tangent angle in grads with 3 decimals, with the
 * separators of the active language.
 */
@Component({
  selector: 'app-tangent-aiming-results',
  imports: [LocalizedNumberPipe, MessageModule, IconComponent, TranslocoModule],
  templateUrl: './tangent-aiming-results.component.html',
  styleUrl: './tangent-aiming-results.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TangentAimingResultsComponent {
  readonly result = input<TangentAimingSupportResult | null>(null);
  readonly hasError = input(false);
  /** Transloco key of the calculation failure message (one per tangent aiming mode). */
  readonly errorKey = input.required<string>();
  readonly isCalculating = input(false);
  /** Prefix of the result `data-testid`s, e.g. `tangent-aiming-support`. */
  readonly testIdPrefix = input.required<string>();
}
