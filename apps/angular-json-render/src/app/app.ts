import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { JsonRenderer, type Spec } from 'ngx-json-render';
import type { Reply } from '../../../../libs/contracts/src/shop';
import { ShopChat } from '../../../../libs/chat-ui/src/chat';
import { catalog, registry } from './catalog';

@Component({
  selector: 'shop-json-result',
  imports: [JsonRenderer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<json-render [spec]="spec()" [catalog]="catalog" [registry]="registry" validate="strict" [onAction]="handle" />',
})
class JsonResult {
  readonly result = input.required<Reply>();
  readonly selected = output<unknown>();
  protected readonly catalog = catalog;
  protected readonly registry = registry;
  protected readonly spec = computed(() => this.result().wire as Spec);
  // The spec binds a component event to a named action. Shared chat validates the action details.
  protected readonly handle = (
    action: string,
    params?: Record<string, unknown>,
  ) => {
    if (action === 'open_category') this.selected.emit({ action, ...params });
  };
}

@Component({
  selector: 'shop-root',
  imports: [ShopChat, JsonResult],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <shop-chat format="json-render" label="json-render">
      <ng-template #resultRenderer let-reply let-category="category">
        <shop-json-result [result]="reply" (selected)="category($event)" />
      </ng-template>
    </shop-chat>
  `,
})
export class App {}
