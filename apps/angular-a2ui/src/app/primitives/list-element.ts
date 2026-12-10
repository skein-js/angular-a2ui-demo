import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';

export const definition = primitiveDefinition('List');

@Component({
  selector: 'shop-list-element',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<section>
    <h3>{{ values().title }}</h3>
    <ul class="list-disc pl-5">
      @for (row of data().rows; track $index) {
        <li>{{ row[values().field] }}</li>
      } @empty {
        <li>No matching items.</li>
      }
    </ul>
  </section>`,
})
export class ListElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.List.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.List.shape,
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
  protected readonly data = computed(
    () =>
      dataset.safeParse(this.props()?.['data']?.value()).data ?? {
        title: '',
        rows: [],
      },
  );
}
