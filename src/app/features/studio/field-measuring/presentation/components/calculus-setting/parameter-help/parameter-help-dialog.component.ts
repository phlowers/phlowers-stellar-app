/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DialogModule } from 'primeng/dialog';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '@shared/components/atoms/icon/icon.component';
import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { PARAMETER_HELP_KEY_BY_METHOD } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help.constantes';
import {
  getParameterHelpImage,
  getParameterHelpTitleKey
} from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help.helpers';

/**
 * Modal showing the help diagram of a parameter calculation method (PAPOTO, tangent aiming support / exterior /
 * interior, PEP), in the active language (French, English for any other language). Its header shows the title of the
 * diagram in the same language.
 * The diagram fills the dialog; the dialog can be dragged only when `draggable` is set.
 */
@Component({
  selector: 'app-parameter-help-dialog',
  imports: [DialogModule, IconComponent, TranslocoModule],
  templateUrl: './parameter-help-dialog.component.html',
  styleUrl: './parameter-help-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ParameterHelpDialogComponent {
  /** Calculation method whose diagram is displayed. */
  readonly calculationMethod = input.required<FieldMeasure['calculationMethod']>();
  /** Whether the user can move the dialog by its header. */
  readonly draggable = input(false);
  /** Visibility of the dialog, bound two-way. */
  readonly visible = model(false);

  private readonly translocoService = inject(TranslocoService);
  private readonly activeLang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });

  /** Key of the method in the diagram file names and the i18n entries. */
  readonly helpKey = computed(() => PARAMETER_HELP_KEY_BY_METHOD[this.calculationMethod()]);
  /** i18n key of the diagram title shown in the header. */
  readonly titleKey = computed(() => getParameterHelpTitleKey(this.calculationMethod()));
  /** Diagram matching the method and the active language. */
  readonly imageSrc = computed(() => getParameterHelpImage(this.calculationMethod(), this.activeLang()));
}
