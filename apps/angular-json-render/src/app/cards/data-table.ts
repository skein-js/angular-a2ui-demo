import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import {
  FlexRender,
  injectTable,
  tableFeatures,
  type ColumnDef,
} from '@tanstack/angular-table';
import { currency, type Table } from '../../../../../libs/contracts/src/shop';

const features = tableFeatures({});
const number = new Intl.NumberFormat('en-KE');
const moneyColumns = new Set([
  'amount',
  'price',
  'cost',
  'unit_price',
  'gross_profit',
  'revenue',
  'budget',
  'actual',
  'variance',
]);
type ReportRow = Table['rows'][number];

function formatCell(column: string, value: ReportRow[string] | undefined) {
  if (value == null) return '—';
  if (typeof value !== 'number') return String(value);
  if (column.endsWith('percent')) return value + '%';
  return moneyColumns.has(column) ? currency(value) : number.format(value);
}

@Component({
  selector: 'shop-data-table',
  imports: [FlexRender],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .table-scroll {
      overflow: auto;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      text-align: left;
      font-size: 0.9rem;
    }
    td,
    th {
      padding: 0.48rem 0.5rem;
      border-bottom: 1px solid var(--line);
      white-space: nowrap;
    }
    th {
      text-transform: capitalize;
      background: #f7f1fa;
      color: #624180;
    }
  `,
  template: `
    <section class="result-card">
      <h3>{{ data().title }}</h3>
      @if (data().rows.length) {
        <div
          class="table-scroll"
          tabindex="0"
          role="region"
          [attr.aria-label]="data().title"
        >
          <table>
            <thead>
              @for (group of table.getHeaderGroups(); track group.id) {
                <tr>
                  @for (header of group.headers; track header.id) {
                    <th scope="col">
                      <ng-container *flexRenderHeader="header; let label">{{
                        label
                      }}</ng-container>
                    </th>
                  }
                </tr>
              }
            </thead>
            <tbody>
              @for (row of table.getRowModel().rows; track row.id) {
                <tr>
                  @for (cell of row.getAllCells(); track cell.id) {
                    <td>
                      <ng-container *flexRenderCell="cell; let value">{{
                        value
                      }}</ng-container>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p>No rows match this request.</p>
      }
    </section>
  `,
})
export class DataTable {
  readonly data = input.required<Table>();
  // Each tool supplies a different set of columns. Keep the report's order.
  private readonly columns = computed<ColumnDef<typeof features, ReportRow>[]>(
    () =>
      Object.keys(this.data().rows[0] ?? {}).map((key) => ({
        id: key,
        header: key.replaceAll('_', ' '),
        accessorFn: (row) => row[key],
        cell: ({ row }) => formatCell(key, row.original[key]),
      })),
  );
  protected readonly table = injectTable(() => ({
    features,
    data: this.data().rows,
    columns: this.columns(),
  }));
}
