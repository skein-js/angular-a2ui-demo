import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';
import { formatValue } from '../../../../../libs/contracts/src/chart-data';

export const definition = primitiveDefinition('Statistic');

@Component({
  selector: 'shop-statistic-element',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<dl>
    <dt class="text-sm text-muted">{{ values().label }}</dt>
    <dd class="text-2xl font-bold text-accent">
      {{ format(data().rows[values().row]?.[values().field], values().format) }}
    </dd>
  </dl>`,
})
export class StatisticElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Statistic.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Statistic.shape,
        ),
      ),
    ),
  );
  private propsBound() {
    return Object.fromEntries(
      Object.entries(this.props() ?? {}).map(([key, bound]) => [
        key,
        bound.value(),
      ]),
    );
  }
  protected readonly data = computed(
    () =>
      dataset.safeParse(this.props()?.['data']?.value()).data ?? {
        title: '',
        rows: [],
      },
  );
  protected readonly format = formatValue;
}
