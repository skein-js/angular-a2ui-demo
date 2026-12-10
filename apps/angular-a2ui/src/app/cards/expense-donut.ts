import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  input,
  viewChild,
  type ElementRef,
} from '@angular/core';
import { ArcElement, Chart, DoughnutController } from 'chart.js';
import type { Breakdown } from '../../../../../libs/contracts/src/shop';

Chart.register(DoughnutController, ArcElement);

@Component({
  selector: 'shop-expense-donut',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: block;
      position: absolute;
      inset: 0;
    }
  `,
  template: '<canvas #donut></canvas>',
})
export class ExpenseDonut {
  readonly data = input.required<Breakdown>();
  readonly colors = input.required<string[]>();
  private readonly donut =
    viewChild.required<ElementRef<HTMLCanvasElement>>('donut');

  constructor() {
    // Chart.js measures the canvas after render. Angular removes it with this card.
    afterRenderEffect((onCleanup) => {
      const { total, categories } = this.data();
      const chart = new Chart(this.donut().nativeElement, {
        type: 'doughnut',
        data: {
          datasets: [
            {
              data: total ? categories.map(({ amount }) => amount) : [1],
              backgroundColor: total ? this.colors() : '#eee6f4',
              borderWidth: 0,
            },
          ],
        },
        options: {
          animation: false,
          cutout: '72%',
          events: [],
          maintainAspectRatio: false,
        },
      });
      onCleanup(() => chart.destroy());
    });
  }
}
