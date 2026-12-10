import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';
import { DataTable } from '../cards/data-table';

export const definition = primitiveDefinition('Table');

@Component({
  selector: 'shop-table-element',
  imports: [DataTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<shop-data-table [data]="table()" />`,
})
export class TableElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Table.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Table.shape,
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
  protected readonly table = computed(() => ({
    ...this.data(),
    title: this.values().title,
  }));
}
