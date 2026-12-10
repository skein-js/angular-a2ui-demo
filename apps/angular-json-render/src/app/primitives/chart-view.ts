import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  Chart,
  BarController,
  LineController,
  DoughnutController,
  PieController,
  ScatterController,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Legend,
  Tooltip,
} from 'chart.js';
import type {
  ChartProps,
  Dataset,
} from '../../../../../libs/contracts/src/ui-primitives';
import {
  chartRows,
  formatValue,
} from '../../../../../libs/contracts/src/chart-data';

Chart.register(
  BarController,
  LineController,
  DoughnutController,
  PieController,
  ScatterController,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Legend,
  Tooltip,
);

@Component({
  selector: 'shop-chart-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="min-w-0">
      <h3>{{ options().title }}</h3>
      @if (rows().length) {
        <div class="relative h-72 min-w-0" aria-hidden="true">
          <canvas #canvas></canvas>
        </div>
        <details class="mt-3">
          <summary class="cursor-pointer text-accent">
            View chart data: {{ options().title }}
          </summary>
          <div
            class="overflow-auto"
            tabindex="0"
            role="region"
            [attr.aria-label]="options().title + ' data'"
          >
            <table class="w-full text-left text-sm">
              <thead>
                <tr>
                  <th scope="col">{{ options().x }}</th>
                  @for (series of options().series; track series.field) {
                    <th scope="col">{{ series.label }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track $index) {
                  <tr>
                    <th scope="row">{{ row[options().x] }}</th>
                    @for (series of options().series; track series.field) {
                      <td>{{ format(row[series.field], series.format) }}</td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </details>
      } @else {
        <p role="status">No data matches this chart.</p>
      }
    </section>
  `,
})
export class ChartView {
  readonly options = input.required<ChartProps>();
  readonly data = input.required<Dataset>();
  protected readonly rows = computed(() =>
    chartRows(this.data(), this.options()),
  );
  protected readonly format = formatValue;
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  constructor() {
    // Chart.js needs a measured canvas. Dispose it whenever this composition changes or unmounts.
    afterRenderEffect((cleanup) => {
      const canvas = this.canvas()?.nativeElement;
      const rows = this.rows();
      if (!canvas || !rows.length) return;
      const options = this.options();
      const style = getComputedStyle(this.host.nativeElement);
      const colors = Array.from({ length: 6 }, (_, i) =>
        style.getPropertyValue('--color-chart-' + (i + 1)).trim(),
      );
      const circular = options.kind === 'pie' || options.kind === 'doughnut';
      const chart = new Chart(canvas, {
        type: options.kind === 'area' ? 'line' : options.kind,
        data: {
          labels: rows.map((row) => String(row[options.x])),
          datasets: options.series.map((series, index) => ({
            label: series.label,
            data: rows.map((row) =>
              options.kind === 'scatter'
                ? { x: Number(row[options.x]), y: Number(row[series.field]) }
                : Number(row[series.field]),
            ),
            backgroundColor: circular
              ? colors
              : colors[index] + (options.kind === 'area' ? '55' : ''),
            borderColor: colors[index],
            borderWidth: 2,
            fill: options.kind === 'area',
            tension: 0,
          })),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          indexAxis: options.kind === 'bar' && options.horizontal ? 'y' : 'x',
          scales: circular
            ? {}
            : {
                x: { stacked: options.stacked },
                y: { stacked: options.stacked, beginAtZero: true },
              },
          plugins: {
            tooltip: {
              callbacks: {
                label: (item) => {
                  const series = options.series[item.datasetIndex];
                  const value = rows[item.dataIndex]?.[series.field];
                  return (
                    series.label + ': ' + formatValue(value, series.format)
                  );
                },
              },
            },
          },
        },
      });
      cleanup(() => chart.destroy());
    });
  }
}
