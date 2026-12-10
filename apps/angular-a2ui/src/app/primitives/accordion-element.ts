import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent, ComponentHostComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatExpansionModule } from '@angular/material/expansion';

export const definition = primitiveDefinition('Accordion');

@Component({
  selector: 'shop-accordion-element',
  imports: [ComponentHostComponent, MatExpansionModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<mat-expansion-panel
    ><mat-expansion-panel-header
      ><mat-panel-title>{{
        values().title
      }}</mat-panel-title></mat-expansion-panel-header
    >
    @for (child of props()['children'].value() ?? []; track child.id) {
      <a2ui-v09-component-host
        [componentKey]="child"
        [surfaceId]="surfaceId()"
      />
    }
  </mat-expansion-panel>`,
})
export class AccordionElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Accordion.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Accordion.shape,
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
