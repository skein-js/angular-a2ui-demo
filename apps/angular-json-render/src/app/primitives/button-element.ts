import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatButtonModule } from '@angular/material/button';
import { CompositionContext } from './composition-context';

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
    {{ context.action(props().actionId)?.label }}
  </button>`,
})
export class ButtonElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Button.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Button.shape,
        ),
      ),
    ),
  );
  protected readonly context = inject(CompositionContext);
  protected press() {
    if (!this.context.disabled()) this.render.emit('press');
  }
}
