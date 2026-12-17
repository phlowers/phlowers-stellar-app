/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

import { FormControl, FormGroup } from '@angular/forms';
import { COMMENT_MAX_LENGTH } from './tools-shared.constantes';
import { createCommentControl, lockForm } from './tools-shared.helpers';

describe('lockForm', () => {
  function buildForm() {
    return new FormGroup({
      name: new FormControl('a'),
      nested: new FormGroup({ value: new FormControl(1) })
    });
  }

  it('disables every control, including those of a sub-form, then enables them again', () => {
    const form = buildForm();

    lockForm(form, true);
    expect(form.controls.name.disabled).toBe(true);
    expect(form.controls.nested.controls.value.disabled).toBe(true);

    lockForm(form, false);
    expect(form.controls.name.enabled).toBe(true);
    expect(form.controls.nested.controls.value.enabled).toBe(true);
  });

  it('emits no value change, so that the results shown are kept', () => {
    const form = buildForm();
    const onValueChange = vi.fn();
    form.valueChanges.subscribe(onValueChange);

    lockForm(form, true);
    lockForm(form, false);

    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('createCommentControl', () => {
  it('starts empty and never holds null', () => {
    const control = createCommentControl();

    expect(control.value).toBe('');
    control.reset();
    expect(control.value).toBe('');
  });

  it('accepts the maximum length and refuses one character more', () => {
    const control = createCommentControl();

    control.setValue('a'.repeat(COMMENT_MAX_LENGTH));
    expect(control.valid).toBe(true);

    control.setValue('a'.repeat(COMMENT_MAX_LENGTH + 1));
    expect(control.hasError('maxlength')).toBe(true);
  });
});
