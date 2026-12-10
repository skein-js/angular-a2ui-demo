import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext, JrChildren } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'shop-card-element',
  imports: [JrChildren, MatCardModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<mat-card appearance="outlined"
    ><mat-card-header
      ><mat-card-title>{{ props().title }}</mat-card-title></mat-card-header
    ><mat-card-content class="pt-4"><jr-children /></mat-card-content
  ></mat-card>`,
})
export class CardElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Card.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Card.shape,
        ),
      ),
    ),
  );
}
