import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { CatalogComponent, ComponentHostComponent } from '@a2ui/angular';
import { primitiveDefinition } from './a2ui-definition';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatTabsModule } from '@angular/material/tabs';

export const definition = primitiveDefinition('Tabs');

@Component({
  selector: 'shop-tabs-element',
  imports: [ComponentHostComponent, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<mat-tab-group>
    @for (
      child of props()['children'].value() ?? [];
      track child.id;
      let index = $index
    ) {
      <mat-tab [label]="values().labels[index]"
        ><a2ui-v09-component-host
          [componentKey]="child"
          [surfaceId]="surfaceId()"
      /></mat-tab>
    }
  </mat-tab-group>`,
})
export class TabsElement extends CatalogComponent<typeof definition> {
  protected readonly values = computed(() =>
    primitiveSchemas.Tabs.parse(
      Object.fromEntries(
        Object.entries(this.propsBound()).filter(
          ([key]) => key in primitiveSchemas.Tabs.shape,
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
