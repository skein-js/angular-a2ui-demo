import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  effect,
} from '@angular/core';
import {
  CatalogComponent,
  ComponentHostComponent,
  A2uiRendererService,
} from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatButtonModule } from '@angular/material/button';
import { CompositionContext } from './composition-context';
import { GeneratedForm } from './generated-form';

export const definition = primitiveDefinition('Form');

@Component({
  selector: 'shop-form-element',
  imports: [ComponentHostComponent, MatButtonModule],
  providers: [GeneratedForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<form
    class="grid gap-3"
    (submit)="send($event)"
    novalidate
    aria-label="Shop form"
  >
    @for (child of props()['children'].value() ?? []; track child.id) {
      <a2ui-v09-component-host
        [componentKey]="child"
        [surfaceId]="surfaceId()"
      />
    }
    <button
      mat-flat-button
      type="submit"
      [disabled]="context.disabled() || form.tree().submitting()"
    >
      {{ context.action(values().actionId)?.label }}
    </button>
  </form>`,
})
export class FormElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Form.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Form.shape,
        ),
      ),
    ),
  );
  private propsBound() {
    return Object.fromEntries(
      Object.entries(this.props() ?? {}).map(([key, bound]) => [
        key,
        bound.value(),
      ]),
    );
  }
  protected readonly context = inject(CompositionContext);
  private readonly renderer = inject(A2uiRendererService);
  private activate() {
    if (this.context.disabled()) return;
    const action = this.props()?.['action']?.value();
    // A2UI's node resolver supplies an action callback with its bound event context.
    if (typeof action === 'function') {
      void action();
      return;
    }
    void this.renderer.surfaceGroup
      .getSurface(this.surfaceId())
      ?.dispatchAction(action, this.componentId());
  }
  protected readonly form = inject(GeneratedForm);
  constructor() {
    super();
    effect(() => this.form.actionId.set(this.values().actionId));
  }
  protected send(event: Event) {
    void this.form.send(event, () => this.activate());
  }
}
