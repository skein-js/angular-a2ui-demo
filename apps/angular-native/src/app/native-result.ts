import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import type { Reply } from '../../../../libs/contracts/src/shop';
import { ExpenseChart } from '../../../../libs/chat-ui/src/result-cards';
import { NativeUi } from './native-ui';

@Component({
  selector: 'shop-native-result',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (card(); as current) {
      <ng-container
        *ngComponentOutlet="current.component; inputs: current.inputs"
      />
    } @else {
      <p role="status">This result couldn’t be displayed.</p>
    }
  `,
})
export class NativeResult {
  readonly result = input.required<Reply>();
  private readonly nativeUi = inject(NativeUi);
  private readonly outlet = viewChild(NgComponentOutlet);
  protected readonly card = computed(() =>
    this.nativeUi.resolve(this.result().wire),
  );

  constructor() {
    // The outlet creates the chart during render. Read its output once the instance exists.
    afterRenderEffect({
      read: (onCleanup) => {
        const replyId = this.result().id;
        const chart = this.outlet()?.componentInstance;
        if (!(chart instanceof ExpenseChart)) return;

        const selection = chart.categorySelected.subscribe((category) => {
          this.nativeUi.publish({
            action: 'open_category',
            replyId,
            month: chart.data().month,
            category,
          });
        });
        onCleanup(() => selection.unsubscribe());
      },
    });
  }
}
