import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import {
  currency,
  percent,
  type ApprovalView,
  type Breakdown,
  type Table,
} from '../../contracts/src/shop';

const colors = ['#7c3bb5', '#cc356f', '#4c63b6', '#278381'];
type ExpenseCategory = Breakdown['categories'][number]['category'];

@Component({
  selector: 'shop-expense-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .chart-legend li[aria-current='true'] {
      background: var(--wash);
    }
  `,
  template: `
    <section class="result-card">
      <h3>Where the money went</h3>
      <div class="donut-layout">
        <div class="donut" [style.background]="gradient()" aria-hidden="true">
          <span
            ><small>Total expenses</small
            ><strong>{{ money(data().total) }}</strong></span
          >
        </div>
        <ul class="chart-legend">
          @for (
            item of data().categories;
            track item.category;
            let index = $index
          ) {
            <li
              [attr.aria-current]="
                selectedCategory() === item.category ? 'true' : null
              "
            >
              <span class="dot" [style.background]="colors[index]"></span>
              @if (interactive()) {
                <button
                  type="button"
                  class="chart-button"
                  (click)="selectCategory(item.category)"
                >
                  {{ item.category }}
                </button>
              } @else {
                <strong>{{ item.category }}</strong>
              }
              <span>{{ money(item.amount) }}</span><strong>{{
                share(item.share)
              }}</strong>
            </li>
          }
        </ul>
      </div>
    </section>
  `,
})
export class ExpenseChart {
  readonly data = input.required<Breakdown>();
  readonly interactive = input(false);
  readonly categorySelected = output<ExpenseCategory>();
  private readonly month = computed(() => this.data().month);
  protected readonly selectedCategory = linkedSignal<
    string,
    ExpenseCategory | null
  >({
    source: this.month,
    computation: () => null,
  });
  protected readonly colors = colors;
  protected readonly money = currency;
  protected readonly share = percent;
  protected readonly gradient = computed(() => {
    let start = 0;
    const stops = this.data().categories.map((item, index) => {
      const end = start + item.share * 100;
      const range = colors[index] + ' ' + start + '% ' + end + '%';
      start = end;
      return range;
    });
    return stops.length ? 'conic-gradient(' + stops.join(',') + ')' : '#eee6f4';
  });

  protected selectCategory(category: ExpenseCategory) {
    this.selectedCategory.set(category);
    this.categorySelected.emit(category);
  }
}

@Component({
  selector: 'shop-data-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
              <tr>
                @for (col of columns(); track col) {
                  <th scope="col">{{ label(col) }}</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (row of data().rows; track $index) {
                <tr>
                  @for (col of columns(); track col) {
                    <td>{{ cell(col, row[col]) }}</td>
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
  protected readonly columns = computed(() =>
    Object.keys(this.data().rows[0] ?? {}),
  );

  protected label(column: string) {
    return column.replaceAll('_', ' ');
  }

  protected cell(
    column: string,
    value: string | number | boolean | null | undefined,
  ) {
    if (value === null || value === undefined) return '—';
    if (typeof value !== 'number') return String(value);
    if (column.endsWith('percent')) return value + '%';
    const moneyColumns = [
      'amount',
      'price',
      'cost',
      'unit_price',
      'gross_profit',
      'revenue',
      'budget',
      'actual',
      'variance',
    ];
    return moneyColumns.includes(column)
      ? currency(value)
      : new Intl.NumberFormat('en-KE').format(value);
  }
}

@Component({
  selector: 'shop-approval-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="result-card approval">
      <h3>{{ data().title }}</h3>
      <ul>
        @for (line of data().details; track $index) {
          <li>{{ line }}</li>
        }
      </ul>
    </section>
  `,
})
export class ApprovalSummary {
  readonly data = input.required<ApprovalView>();
}
