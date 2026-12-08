import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ShopChat } from '../../../../libs/chat-ui/src/chat';
import { NativeResult } from './native-result';
import { NativeUi } from './native-ui';

@Component({
  selector: 'shop-root',
  imports: [ShopChat, NativeResult],
  providers: [NativeUi],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <shop-chat format="native" label="Native Angular">
      <ng-template #resultRenderer let-reply>
        <shop-native-result [result]="reply" />
      </ng-template>
    </shop-chat>
  `,
})
export class App {
  private readonly chat = viewChild.required(ShopChat);

  constructor() {
    inject(NativeUi)
      .events$.pipe(takeUntilDestroyed())
      .subscribe((event) => this.chat().requestCategory(event));
  }
}
