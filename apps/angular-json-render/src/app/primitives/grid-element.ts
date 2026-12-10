import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext, JrChildren } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';

@Component({
  selector: 'shop-grid-element',
  imports: [JrChildren],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<div
    class="grid shop-primitive-grid"
    [style.--columns]="props().columns"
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
export class GridElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Grid.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Grid.shape,
        ),
      ),
    ),
  );
}
