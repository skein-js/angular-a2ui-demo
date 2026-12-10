import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext, JrChildren } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';

@Component({
  selector: 'shop-column-element',
  imports: [JrChildren],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<div
    class="flex flex-col"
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
export class ColumnElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Column.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Column.shape,
        ),
      ),
    ),
  );
}
