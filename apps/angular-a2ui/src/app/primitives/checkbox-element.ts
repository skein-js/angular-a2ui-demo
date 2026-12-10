import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { ShopFormField } from './form-field';

export const definition = primitiveDefinition('Checkbox');

@Component({
  selector: 'shop-checkbox-element',
  imports: [ShopFormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<shop-form-field
    [name]="values().name"
    (changed)="props()['value'].onUpdate($event)"
  />`,
})
export class CheckboxElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Checkbox.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Checkbox.shape,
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
}
