import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ShopChat } from '../../../../libs/chat-ui/src/chat';
import { NativeResult } from './native-result';

@Component({
  selector: 'shop-root',
  imports: [ShopChat, NativeResult],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <shop-chat format="native" label="Native Angular">
      <ng-template #resultRenderer let-reply let-category="category">
        <shop-native-result [result]="reply" (selected)="category($event)" />
      </ng-template>
    </shop-chat>
  `,
})
export class App {}
