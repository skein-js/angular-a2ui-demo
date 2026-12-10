import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Table } from '../../../../../libs/contracts/src/shop';
import { DataTableView } from './data-table-view';

// Keep the table engine out of the initial chat bundle, just as the chart defers its canvas.
@Component({
  selector: 'shop-data-table',
  imports: [DataTableView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @defer (on immediate) {
      <shop-data-table-view [data]="data()" />
    } @placeholder {
      <p role="status" class="p-4">Loading table…</p>
    }
  `,
})
export class DataTable {
  readonly data = input.required<Table>();
}
