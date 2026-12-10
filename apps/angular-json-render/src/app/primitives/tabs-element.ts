import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext, JrElement } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatTabsModule } from '@angular/material/tabs';

@Component({
  selector: 'shop-tabs-element',
  imports: [JrElement, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<mat-tab-group>
    @for (
      child of render.element().children ?? [];
      track child;
      let index = $index
    ) {
      <mat-tab [label]="props().labels[index]"
        ><jr-element [elementKey]="child"
      /></mat-tab>
    }
  </mat-tab-group>`,
})
export class TabsElement {
  protected readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Tabs.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Tabs.shape,
        ),
      ),
    ),
  );
}
