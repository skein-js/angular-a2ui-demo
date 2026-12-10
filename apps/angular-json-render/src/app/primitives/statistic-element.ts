import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';
import { formatValue } from '../../../../../libs/contracts/src/chart-data';

@Component({
  selector: 'shop-statistic-element',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<dl>
    <dt class="text-sm text-muted">{{ props().label }}</dt>
    <dd class="text-2xl font-bold text-accent">
      {{ format(data().rows[props().row]?.[props().field], props().format) }}
    </dd>
  </dl>`,
})
export class StatisticElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Statistic.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Statistic.shape,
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
  protected readonly format = formatValue;
}
