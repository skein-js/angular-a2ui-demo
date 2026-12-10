import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatDividerModule } from '@angular/material/divider';

export const definition = primitiveDefinition('Divider');

@Component({
  selector: 'shop-divider-element',
  imports: [MatDividerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<mat-divider />`,
})
export class DividerElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Divider.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Divider.shape,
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
