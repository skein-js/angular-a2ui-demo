import { Injectable, type Type } from '@angular/core';
import { Subject } from 'rxjs';
import { z } from 'zod';
import {
  approval,
  breakdown,
  categoryAction,
  table,
} from '../../../../libs/contracts/src/shop';
import {
  ApprovalSummary,
  DataTable,
  ExpenseChart,
} from '../../../../libs/chat-ui/src/result-cards';

const catalog = {
  ExpenseChart: {
    component: ExpenseChart,
    inputs: z.object({
      data: breakdown,
      interactive: z.boolean().default(true),
    }),
  },
  DataTable: { component: DataTable, inputs: z.object({ data: table }) },
  ApprovalSummary: {
    component: ApprovalSummary,
    inputs: z.object({ data: approval }),
  },
};

const instruction = z.object({
  component: z.custom<keyof typeof catalog>(
    (name) => typeof name === 'string' && Object.hasOwn(catalog, name),
  ),
  inputs: z.unknown(),
});

type NativeEvent = z.infer<typeof categoryAction>;
type NativeCard = { component: Type<unknown>; inputs: Record<string, unknown> };

@Injectable()
export class NativeUi {
  private readonly events = new Subject<NativeEvent>();
  readonly events$ = this.events.asObservable();

  resolve(wire: unknown): NativeCard | null {
    const reply = instruction.safeParse(wire);
    if (!reply.success) return null;
    const entry = catalog[reply.data.component];
    const inputs = entry.inputs.safeParse(reply.data.inputs);
    if (!inputs.success) return null;
    return { component: entry.component, inputs: inputs.data };
  }

  publish(event: NativeEvent) {
    const result = categoryAction.safeParse(event);
    if (result.success) this.events.next(result.data);
  }
}
