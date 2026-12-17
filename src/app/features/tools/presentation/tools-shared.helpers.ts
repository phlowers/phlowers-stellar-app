/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { AbstractControl, FormControl, Validators } from '@angular/forms';
import { COMMENT_MAX_LENGTH } from './tools-shared.constantes';

/**
 * Locks or unlocks every top-level control of a tool form while its calculation runs. No event is emitted: the form
 * value and validity are unchanged, so the results shown must stay (a `valueChanges` would hide them).
 */
export function lockForm(form: { controls: Record<string, AbstractControl> }, locked: boolean): void {
  for (const control of Object.values(form.controls)) {
    if (locked) {
      control.disable({ emitEvent: false });
    } else {
      control.enable({ emitEvent: false });
    }
  }
}

/** Comment of the results, limited to {@link COMMENT_MAX_LENGTH} characters. Kept out of the tool form. */
export function createCommentControl(): FormControl<string> {
  return new FormControl('', { nonNullable: true, validators: Validators.maxLength(COMMENT_MAX_LENGTH) });
}
