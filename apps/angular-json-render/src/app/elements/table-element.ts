import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { table } from '../../../../../libs/contracts/src/shop';
import { DataTable } from '../cards/data-table';

@Component({
  selector: 'shop-json-table',
  imports: [DataTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<shop-data-table [data]="data()" />',
})
export class TableElement {
  private readonly context = injectRenderContext();
  protected readonly data = computed(() =>
    table.parse(this.context.props()['data']),
  );
}
