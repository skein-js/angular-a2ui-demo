import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { dataset } from '../../../../../libs/contracts/src/ui-primitives';

@Component({
  selector: 'shop-list-element',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<section>
    <h3>{{ props().title }}</h3>
    <ul class="list-disc pl-5">
      @for (row of data().rows; track $index) {
        <li>{{ row[props().field] }}</li>
      } @empty {
        <li>No matching items.</li>
      }
    </ul>
  </section>`,
})
export class ListElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.List.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.List.shape,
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
