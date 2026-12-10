import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { injectRenderContext, JrChildren } from 'ngx-json-render';
import { primitiveSchemas } from '../../../../../libs/contracts/src/ui-primitives';
import { MatExpansionModule } from '@angular/material/expansion';

@Component({
  selector: 'shop-accordion-element',
  imports: [JrChildren, MatExpansionModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `<mat-expansion-panel
    ><mat-expansion-panel-header
      ><mat-panel-title>{{
        props().title
      }}</mat-panel-title></mat-expansion-panel-header
    ><jr-children
  /></mat-expansion-panel>`,
})
export class AccordionElement {
  private readonly render = injectRenderContext();
  protected readonly props = computed(() =>
    primitiveSchemas.Accordion.parse(
      Object.fromEntries(
        Object.entries(this.render.props()).filter(
          ([key]) => key in primitiveSchemas.Accordion.shape,
        ),
      ),
    ),
  );
}
