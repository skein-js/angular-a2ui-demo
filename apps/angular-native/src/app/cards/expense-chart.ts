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
  type Breakdown,
} from '../../../../../libs/contracts/src/shop';

import { ExpenseDonut } from './expense-donut';

const colors = ['#7c3bb5', '#cc356f', '#4c63b6', '#278381'];
type ExpenseCategory = Breakdown['categories'][number]['category'];

@Component({
  selector: 'shop-expense-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ExpenseDonut],
  template: `
    <section class="min-w-0 p-4 [&_li]:my-[0.15rem]">
      <h3>Where the money went</h3>
      <div
        class="grid grid-cols-[minmax(120px,180px)_minmax(0,1fr)] items-center gap-3.5 max-[480px]:grid-cols-1 @max-[400px]:grid-cols-1"
      >
        <div
          class="relative aspect-square max-[480px]:max-w-40 @max-[400px]:w-[min(150px,100%)] @max-[400px]:justify-self-center"
        >
          @defer (on immediate) {
            <shop-expense-donut [data]="data()" [colors]="colors" />
          }
          <span
            class="pointer-events-none absolute inset-0 grid place-content-center text-center [&>small]:block [&>strong]:block"
          >
            <small>Total expenses</small>
            <strong>{{ money(data().total) }}</strong>
          </span>
        </div>
        <ul class="m-0 list-none p-0 text-[0.85rem]">
          @for (
            item of data().categories;
            track item.category;
            let index = $index
          ) {
            <li
              class="grid grid-cols-[10px_1fr_auto_auto] items-center gap-[0.4rem] border-b border-line py-[0.35rem] aria-current:bg-wash"
              [attr.aria-current]="
                selectedCategory() === item.category ? 'true' : null
              "
            >
              <span
                class="size-[9px] rounded-[3px]"
                [style.background]="colors[index]"
              ></span>
              @if (interactive()) {
                <button
                  type="button"
                  class="justify-self-start border-line bg-white px-[0.4rem] py-1 text-accent"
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
  // A new month starts with no category selected.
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

  protected selectCategory(category: ExpenseCategory) {
    this.selectedCategory.set(category);
    this.categorySelected.emit(category);
  }
}
