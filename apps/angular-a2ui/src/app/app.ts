import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ShopChat } from './chat/chat';
import { A2uiResult } from './a2ui-result';

@Component({
  selector: 'shop-root',
  imports: [ShopChat, A2uiResult],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <shop-chat format="a2ui" label="A2UI v1.0">
      <ng-template
        #resultRenderer
        let-reply
        let-category="category"
        let-busy="busy"
      >
        @defer (on immediate) {
          <shop-a2ui-result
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
