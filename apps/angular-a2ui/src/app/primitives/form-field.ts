import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { FormField } from '@angular/forms/signals';
import type { FieldValue } from '../../../../../libs/contracts/src/ui-primitives';
import { GeneratedForm } from './generated-form';
import { CompositionContext } from './composition-context';
import { FieldControl } from './field-control';

@Component({
  selector: 'shop-form-field',
  imports: [FormField, FieldControl],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (definition(); as definition) {
      @let field = form.tree[name()];
      <shop-field-control
        [definition]="definition"
        [fieldId]="fieldId()"
        [formField]="field"
        (valueChange)="changed.emit($event)"
      />
      @if (field().touched()) {
        @for (error of field().errors(); track $index) {
          <p role="alert" class="text-error text-sm">{{ error.message }}</p>
        }
      }
    }
  `,
})
export class ShopFormField {
  readonly name = input.required<string>();
  readonly changed = output<FieldValue>();
  protected readonly form = inject(GeneratedForm);
  private readonly context = inject(CompositionContext);
  protected readonly definition = computed(() =>
    this.form.fields().find((field) => field.name === this.name()),
  );
  protected readonly fieldId = computed(
    () =>
      'field_' +
      this.context.result()?.id +
      '_' +
      this.form.actionId() +
      '_' +
      this.name(),
  );
}
