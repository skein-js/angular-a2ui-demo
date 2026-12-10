import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { A2uiRendererService, CatalogComponent } from '@a2ui/angular';
import { z } from 'zod/v4';
import { z as catalogSchema } from 'zod3';
import { category, view } from '../../../../libs/contracts/src/shop';
import { ApprovalSummary } from './cards/approval-summary';
import { DataTable } from './cards/data-table';
import { ExpenseBreakdown } from './cards/expense-breakdown';

export const shopResultDefinition = {
  name: 'ShopResult',
  schema: catalogSchema.object({ dataPath: catalogSchema.string() }),
};
const payload = z.object({ replyId: z.uuid(), view, interactive: z.boolean() });

@Component({
  selector: 'shop-surface-result',
  imports: [ExpenseBreakdown, DataTable, ApprovalSummary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (current(); as result) {
      @switch (result.view.kind) {
        @case ('breakdown') {
          <shop-expense-breakdown
            [data]="result.view.data"
            [interactive]="result.interactive"
            [selectedCategory]="selectedCategory()"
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
export class ShopResult extends CatalogComponent<typeof shopResultDefinition> {
  private readonly renderer = inject(A2uiRendererService);
  private readonly raw = signal<unknown>(undefined);
  protected readonly current = computed(
    () => payload.safeParse(this.raw()).data,
  );

  private readonly chartMonth = computed(() => {
    const view = this.current()?.view;
    return view?.kind === 'breakdown' ? view.data.month : null;
  });
  protected readonly selectedCategory = linkedSignal({
    source: this.chartMonth,
    computation: (): z.infer<typeof category> | null => null,
  });

  constructor() {
    super();
    // Follow this surface’s data path and release the subscription when it changes.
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
    this.selectedCategory.set(selected);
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
