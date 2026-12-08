import {
  ChangeDetectionStrategy,
  Component,
  ViewContainerRef,
  effect,
  input,
  inputBinding,
  output,
  outputBinding,
  viewChild,
} from '@angular/core';
import { z } from 'zod';
import {
  view,
  type Reply,
  type Breakdown,
} from '../../../../libs/contracts/src/shop';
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
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-container #outlet />',
})
export class NativeResult {
  readonly result = input.required<Reply>();
  readonly selected = output<unknown>();
  private readonly outlet = viewChild.required('outlet', {
    read: ViewContainerRef,
  });

  constructor() {
    effect(() => {
      const outlet = this.outlet();
      const response = this.result();
      const instruction = native.parse(response.wire);
      const decoded = view.parse({
        kind: componentKinds[instruction.component],
        data: instruction.inputs.data,
      });
      outlet.clear();
      const bindings = [inputBinding('data', () => decoded.data)];
      if (decoded.kind === 'breakdown') {
        bindings.push(
          inputBinding('interactive', () => instruction.inputs.interactive),
        );
        bindings.push(
          outputBinding<Breakdown['categories'][number]['category']>(
            'categorySelected',
            (category) => {
              this.selected.emit({
                action: 'open_category',
                replyId: response.id,
                month: decoded.data.month,
                category,
              });
            },
          ),
        );
      }
      outlet.createComponent<unknown>(registry[instruction.component], {
        bindings,
      });
    });
  }
}
