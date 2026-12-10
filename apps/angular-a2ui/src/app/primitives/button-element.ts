import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { CatalogComponent, A2uiRendererService } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatButtonModule } from '@angular/material/button';
import { CompositionContext } from './composition-context';

export const definition = primitiveDefinition('Button');

@Component({
  selector: 'shop-button-element',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<button
    mat-stroked-button
    type="button"
    [disabled]="context.disabled()"
    (click)="press()"
  >
    {{ context.action(values().actionId)?.label }}
  </button>`,
})
export class ButtonElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Button.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Button.shape,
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
  protected press() {
    this.activate();
  }
}
