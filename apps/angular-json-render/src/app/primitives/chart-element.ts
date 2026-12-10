import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';
import { ChartView } from './chart-view';

@Component({
  selector: 'shop-chart-element',
  imports: [ChartView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<shop-chart-view [options]="props()" [data]="data()" />`,
})
export class ChartElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Chart.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Chart.shape,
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
}
