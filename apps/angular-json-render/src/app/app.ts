import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ShopChat } from './chat/chat';
import { JsonResult } from './json-result';

@Component({
  selector: 'shop-root',
  imports: [ShopChat, JsonResult],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <shop-chat format="json-render" label="json-render">
      <ng-template
        #resultRenderer
        let-reply
        let-category="category"
        let-busy="busy"
      >
        @defer (on immediate) {
          <shop-json-result
            [result]="reply"
            [busy]="busy"
            (selected)="category($event)"
          />
        } @placeholder {
          <p role="status" class="p-4">Loading result…</p>
        }
      </ng-template>
    </shop-chat>
  `,
})
export class App {}
