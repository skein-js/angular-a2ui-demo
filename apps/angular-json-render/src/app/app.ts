import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ShopChat } from './chat/chat';
import { JsonResult } from './json-result';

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
