import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';
import { ChartView } from './chart-view';

export const definition = primitiveDefinition('Chart');

@Component({
  selector: 'shop-chart-element',
  imports: [ChartView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<shop-chart-view [options]="values()" [data]="data()" />`,
})
export class ChartElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Chart.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Chart.shape,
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
}
