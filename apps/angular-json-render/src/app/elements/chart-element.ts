import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { breakdown } from '../../../../../libs/contracts/src/shop';
import { ExpenseBreakdown } from '../cards/expense-breakdown';

@Component({
  selector: 'shop-json-chart',
  imports: [ExpenseBreakdown],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<shop-expense-breakdown [data]="data()" />',
})
export class ChartElement {
  // Validate the spec’s props before binding them to the local chart.
  private readonly context = injectRenderContext();
  protected readonly data = computed(() =>
    breakdown.parse(this.context.props()['data']),
  );
}
