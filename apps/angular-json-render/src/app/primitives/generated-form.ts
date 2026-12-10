import {
  Injectable,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  disabled,
  form,
  submit,
  validateStandardSchema,
} from '@angular/forms/signals';
import { z } from 'zod';
import {
  fieldValue,
  type FieldValue,
} from '../../../../../libs/contracts/src/ui-primitives';
import {
  initialFieldValue,
  fieldError,
} from '../../../../../libs/contracts/src/form-values';
import { CompositionContext } from './composition-context';

/** One Signal Form per Form node; changing busy state must not recreate its field tree. */
@Injectable()
export class GeneratedForm {
  private readonly context = inject(CompositionContext);
  readonly actionId = signal('');
  readonly fields = computed(() => this.context.fields(this.actionId()), {
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });
  private readonly values = linkedSignal<Record<string, FieldValue>>(() =>
    Object.fromEntries(
      this.fields().map((field) => [field.name, initialFieldValue(field)]),
    ),
  );
  private readonly schema = computed(() =>
    z.object(
      Object.fromEntries(
        this.fields().map((field) => [
          field.name,
          fieldValue.superRefine((value, ctx) => {
            const message = fieldError(field, value);
            if (message) ctx.addIssue({ code: 'custom', message });
          }),
        ]),
      ),
    ),
  );
  // form() creates lifecycle effects, so construct it here, outside computed().
  readonly tree = form(this.values, (path) => {
    validateStandardSchema(path, () => this.schema());
    disabled(path, () => this.context.disabled());
  });

  async send(event: Event, onValid: () => void) {
    event.preventDefault();
    if (this.context.disabled()) return;
    await submit(this.tree, async () => {
      onValid();
    });
  }
}
