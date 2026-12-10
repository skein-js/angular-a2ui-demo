import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent, ComponentHostComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatCardModule } from '@angular/material/card';

export const definition = primitiveDefinition('Card');

@Component({
  selector: 'shop-card-element',
  imports: [ComponentHostComponent, MatCardModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<mat-card appearance="outlined"
    ><mat-card-header
      ><mat-card-title>{{ values().title }}</mat-card-title></mat-card-header
    ><mat-card-content class="pt-4">
      @for (child of props()['children'].value() ?? []; track child.id) {
        <a2ui-v09-component-host
          [componentKey]="child"
          [surfaceId]="surfaceId()"
        />
      }</mat-card-content
  ></mat-card>`,
})
export class CardElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Card.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Card.shape,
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
}
