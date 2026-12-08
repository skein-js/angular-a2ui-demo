import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  A2uiRendererService,
  AngularCatalog,
  CatalogComponent,
  createComponentImplementation,
} from '@a2ui/angular';
import { z } from 'zod/v4';
import { z as catalogSchema } from 'zod3';
import {
  category,
  shopCatalogId,
  view,
} from '../../../../libs/contracts/src/shop';
import {
  ApprovalSummary,
  DataTable,
  ExpenseChart,
} from '../../../../libs/chat-ui/src/result-cards';

const component = {
  name: 'ShopResult',
  schema: catalogSchema.object({ dataPath: catalogSchema.string() }),
};
const payload = z.object({ replyId: z.uuid(), view, interactive: z.boolean() });

@Component({
  selector: 'shop-surface-result',
  imports: [ExpenseChart, DataTable, ApprovalSummary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (current(); as result) {
      @switch (result.view.kind) {
        @case ('breakdown') {
          <shop-expense-chart
            [data]="result.view.data"
            [interactive]="result.interactive"
            (categorySelected)="select($event)"
          />
        }
        @case ('table') {
          <shop-data-table [data]="result.view.data" />
        }
        @case ('approval') {
          <shop-approval-summary [data]="result.view.data" />
        }
      }
    }
  `,
})
class ShopResult extends CatalogComponent<typeof component> {
  private readonly renderer = inject(A2uiRendererService);
  private readonly raw = signal<unknown>(undefined);
  protected readonly current = computed(
    () => payload.safeParse(this.raw()).data,
  );

  constructor() {
    super();
    effect((feedback) => {
      const surface = this.renderer.surfaceGroup.getSurface(this.surfaceId());
      const path = this.props()?.dataPath?.value();
      if (!surface || !path) return;
      const subscription = surface.dataModel.subscribe(path, (value) =>
        this.raw.set(value),
      );
      this.raw.set(subscription.value);
      feedback(() => subscription.unsubscribe());
    });
  }

  protected select(selected: z.infer<typeof category>) {
    const result = this.current();
    const surface = this.renderer.surfaceGroup.getSurface(this.surfaceId());
    if (result?.view.kind !== 'breakdown' || !result.interactive || !surface)
      return;
    void surface.dispatchAction(
      {
        name: 'open_category',
        context: {
          category: selected,
          month: result.view.data.month,
          replyId: result.replyId,
        },
      },
      this.componentId(),
    );
  }
}

export const shopCatalog = new AngularCatalog(shopCatalogId, '1.0', [
  createComponentImplementation(component, ShopResult),
]);
