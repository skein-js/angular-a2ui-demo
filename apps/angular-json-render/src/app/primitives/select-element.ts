import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { ShopFormField } from './form-field';

@Component({
  selector: 'shop-select-element',
  imports: [ShopFormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<shop-form-field
    [name]="props().name"
    (changed)="render.setBound('value', $event)"
  />`,
})
export class SelectElement {
  protected readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Select.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Select.shape,
        ),
      ),
    ),
  );
}
