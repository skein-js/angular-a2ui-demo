import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ShopChat } from './chat/chat';
import { A2uiResult } from './a2ui-result';

@Component({
  selector: 'shop-root',
  imports: [ShopChat, A2uiResult],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <shop-chat format="a2ui" label="A2UI v1.0">
      <ng-template #resultRenderer let-reply let-category="category">
        <shop-a2ui-result [result]="reply" (selected)="category($event)" />
      </ng-template>
    </shop-chat>
  `,
})
export class App {}
