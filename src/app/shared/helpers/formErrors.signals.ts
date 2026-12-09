/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { map } from 'rxjs';
import { getRequiredNumberInputErrorParams } from './formErrors.helpers';
import { NumberInputErrorParams } from './formErrors.interfaces';

/**
 * Signal of the error to display for a number input (see {@link getRequiredNumberInputErrorParams}), once the control
 * is edited or touched; null before. Must be called in an injection context.
 */
export function toNumberInputErrorSignal(control: FormControl<number | null>): Signal<NumberInputErrorParams | null> {
  return toSignal(
    control.events.pipe(
      map(() => (control.dirty || control.touched ? getRequiredNumberInputErrorParams(control) : null))
    ),
    { initialValue: null }
  );
}
