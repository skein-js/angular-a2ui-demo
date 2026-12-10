import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent, ComponentHostComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';

export const definition = primitiveDefinition('Column');

@Component({
  selector: 'shop-column-element',
  imports: [ComponentHostComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<div
    class="flex flex-col"
    [style.gap]="
      values().gap === 'small'
        ? '0.5rem'
        : values().gap === 'large'
          ? '1.5rem'
          : '1rem'
    "
  >
    @for (child of props()['children'].value() ?? []; track child.id) {
      <a2ui-v09-component-host
        [componentKey]="child"
        [surfaceId]="surfaceId()"
      />
    }
  </div>`,
})
export class ColumnElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Column.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Column.shape,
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
