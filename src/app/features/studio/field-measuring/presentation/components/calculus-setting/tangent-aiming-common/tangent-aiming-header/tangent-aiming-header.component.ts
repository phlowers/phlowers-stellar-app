import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TooltipModule } from 'primeng/tooltip';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { ButtonComponent } from '@shared/components/atoms/button/button.component';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { ParameterHelpDialogComponent } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help-dialog.component';
import { getParameterHelpTitleKey } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help.helpers';

/**
 * Header of a tangent aiming form: help button (tooltip showing the diagram title) opening the diagram of the
 * variant, and mandatory data message.
 */
@Component({
  selector: 'app-tangent-aiming-header',
  imports: [IconComponent, ButtonComponent, ParameterHelpDialogComponent, TooltipModule, TranslocoModule],
  templateUrl: './tangent-aiming-header.component.html',
  styleUrl: './tangent-aiming-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TangentAimingHeaderComponent {
  /** Id of the mandatory message, referenced by the `aria-describedby` of the form inputs. */
  readonly mandatoryId = input.required<string>();
  /** Tangent aiming variant of the form, selecting the help diagram. */
  readonly calculationMethod = input.required<FieldMeasure['calculationMethod']>();
  /** i18n key of the diagram title, shown in the tooltip of the help button. */
  readonly helpTitleKey = computed(() => getParameterHelpTitleKey(this.calculationMethod()));
  /** Visibility of the help dialog. */
  readonly isHelpOpen = signal(false);
}
