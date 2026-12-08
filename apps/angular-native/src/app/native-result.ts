import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  computed,
  input,
  output,
  viewChild,
  type Type,
} from '@angular/core';
import { z } from 'zod';
import { view, type Reply } from '../../../../libs/contracts/src/shop';
import {
  ApprovalSummary,
  DataTable,
  ExpenseChart,
} from '../../../../libs/chat-ui/src/result-cards';

const registry = { ExpenseChart, DataTable, ApprovalSummary };
const native = z.object({
  component: z.enum(['ExpenseChart', 'DataTable', 'ApprovalSummary']),
  inputs: z.object({
    data: z.unknown(),
    interactive: z.boolean().default(true),
  }),
});
const componentKinds = {
  ExpenseChart: 'breakdown',
  DataTable: 'table',
  ApprovalSummary: 'approval',
} as const;

@Component({
  selector: 'shop-native-result',
  imports: [NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let current = card();
    <ng-container
      *ngComponentOutlet="current.component; inputs: current.inputs"
    />
  `,
})
export class NativeResult {
  readonly result = input.required<Reply>();
  readonly selected = output<unknown>();
  private readonly outlet =
    viewChild.required<NgComponentOutlet<unknown>>(NgComponentOutlet);

  protected readonly card = computed<{
    component: Type<unknown>;
    inputs: Record<string, unknown>;
  }>(() => {
    const response = this.result();
    const instruction = native.parse(response.wire);
    const decoded = view.parse({
      kind: componentKinds[instruction.component],
      data: instruction.inputs.data,
    });
    return {
      component: registry[instruction.component],
      inputs:
        decoded.kind === 'breakdown'
          ? { data: decoded.data, interactive: instruction.inputs.interactive }
          : { data: decoded.data },
    };
  });

  constructor() {
    afterRenderEffect({
      read: (onCleanup) => {
        const { id } = this.result();
        const chart = this.outlet().componentInstance;
        if (!(chart instanceof ExpenseChart)) return;

        const selection = chart.categorySelected.subscribe((category) => {
          this.selected.emit({
            action: 'open_category',
            replyId: id,
            month: chart.data().month,
            category,
          });
        });
        onCleanup(() => selection.unsubscribe());
      },
    });
  }
}
