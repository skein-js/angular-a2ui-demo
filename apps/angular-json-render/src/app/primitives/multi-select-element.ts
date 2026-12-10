import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { ShopFormField } from './form-field';

@Component({
  selector: 'shop-multi-select-element',
  imports: [ShopFormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<shop-form-field
    [name]="props().name"
    (changed)="render.setBound('value', $event)"
  />`,
})
export class MultiSelectElement {
  protected readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.MultiSelect.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.MultiSelect.shape,
        ),
      ),
    ),
  );
}
