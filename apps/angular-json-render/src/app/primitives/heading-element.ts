import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';

@Component({
  selector: 'shop-heading-element',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<h3>{{ props().text }}</h3>`,
})
export class HeadingElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Heading.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Heading.shape,
        ),
      ),
    ),
  );
}
