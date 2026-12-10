import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext, JrChildren } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';

@Component({
  selector: 'shop-row-element',
  imports: [JrChildren],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<div
    class="flex flex-wrap items-start"
    [style.gap]="
      props().gap === 'small'
        ? '0.5rem'
        : props().gap === 'large'
          ? '1.5rem'
          : '1rem'
    "
  >
    <jr-children />
  </div>`,
})
export class RowElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Row.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Row.shape,
        ),
      ),
    ),
  );
}
