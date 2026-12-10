import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';

export const definition = primitiveDefinition('Heading');

@Component({
  selector: 'shop-heading-element',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<h3>{{ values().text }}</h3>`,
})
export class HeadingElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Heading.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Heading.shape,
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
