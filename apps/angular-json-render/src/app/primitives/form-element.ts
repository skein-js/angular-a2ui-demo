import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  effect,
} from '@angular/core';
import { injectRenderContext, JrChildren } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatButtonModule } from '@angular/material/button';
import { CompositionContext } from './composition-context';
import { GeneratedForm } from './generated-form';

@Component({
  selector: 'shop-form-element',
  imports: [JrChildren, MatButtonModule],
  providers: [GeneratedForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<form
    class="grid gap-3"
    (submit)="send($event)"
    novalidate
    aria-label="Shop form"
  >
    <jr-children /><button
      mat-flat-button
      type="submit"
      [disabled]="context.disabled() || form.tree().submitting()"
    >
      {{ context.action(props().actionId)?.label }}
    </button>
  </form>`,
})
export class FormElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Form.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Form.shape,
        ),
      ),
    ),
  );
  protected readonly context = inject(CompositionContext);
  protected readonly form = inject(GeneratedForm);
  constructor() {
    effect(() => this.form.actionId.set(this.props().actionId));
  }
  protected send(event: Event) {
    void this.form.send(event, () => this.render.emit('submit'));
  }
}
