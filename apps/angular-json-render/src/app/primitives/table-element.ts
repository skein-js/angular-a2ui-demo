import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';
import { DataTable } from '../cards/data-table';

@Component({
  selector: 'shop-table-element',
  imports: [DataTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<shop-data-table [data]="table()" />`,
})
export class TableElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Table.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Table.shape,
        ),
      ),
    ),
  );
  protected readonly data = computed(
    () =>
      dataset.safeParse(this.render.props()['data']).data ?? {
        title: '',
        rows: [],
      },
  );
  protected readonly table = computed(() => ({
    ...this.data(),
    title: this.props().title,
  }));
}
