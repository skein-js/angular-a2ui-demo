import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { JsonRenderer, type Spec } from 'ngx-json-render';
import { uiActionRequest } from '../../../../libs/contracts/src/composition';
import type { Reply } from '../../../../libs/contracts/src/shop';
import { catalog, registry } from './catalog';
import { CompositionContext } from './primitives/composition-context';
import { ApprovalSummary } from './cards/approval-summary';
import { DataTable } from './cards/data-table';

@Component({
  selector: 'shop-json-result',
  imports: [JsonRenderer, ApprovalSummary, DataTable],
  providers: [CompositionContext],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let view = result().view;
    @if (result().ui) {
      @if (spec(); as current) {
        <div class="shop-generated-ui p-4">
          <json-render
            [spec]="current"
            [catalog]="catalog"
            [registry]="registry"
            validate="strict"
            [onAction]="handle"
          />
        </div>
      } @else {
        <p role="status">This result couldn’t be displayed.</p>
      }
    } @else if (view?.kind === 'approval') {
      <shop-approval-summary [data]="view.data" />
    } @else if (view?.kind === 'table') {
      <shop-data-table [data]="view.data" />
    }
  `,
})
export class JsonResult {
  readonly result = input.required<Reply>();
  readonly busy = input(false);
  readonly selected = output<unknown>();
  private readonly context = inject(CompositionContext);
  protected readonly catalog = catalog;
  protected readonly registry = registry;
  protected readonly spec = computed(() => {
    const wire = this.result().wire;
    if (!catalog.validate(wire).success) return null;
    // catalog.validate projects out events/state. Strict rendering validates the original spec too.
    return wire as Spec;
  });
  constructor() {
    effect(() => {
      this.context.result.set(this.result());
      this.context.busy.set(this.busy());
    });
  }
  protected readonly handle = (
    action: string,
    params?: Record<string, unknown>,
  ) => {
    const parsed = uiActionRequest.safeParse(params);
    if (action === 'shop_action' && parsed.success && !this.context.disabled())
      this.selected.emit(parsed.data);
  };
}
