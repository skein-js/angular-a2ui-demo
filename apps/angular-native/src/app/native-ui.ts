import { Injectable, type Type } from '@angular/core';
import { BehaviorSubject, filter, skip } from 'rxjs';
import { z } from 'zod';
import {
  categoryAction,
  nativeReply,
} from '../../../../libs/contracts/src/shop';
import { ApprovalSummary } from './cards/approval-summary';
import { DataTable } from './cards/data-table';
import { ExpenseChart } from './cards/expense-chart';

type NativeEvent = z.infer<typeof categoryAction>;
type NativeCard = { component: Type<unknown>; inputs: Record<string, unknown> };

@Injectable()
export class NativeUi {
  private readonly catalog = { ExpenseChart, DataTable, ApprovalSummary };
  private readonly events = new BehaviorSubject<NativeEvent | null>(null);
  readonly events$ = this.events.pipe(
    skip(1),
    filter((event) => event !== null),
  );

  resolve(wire: unknown): NativeCard | null {
    const result = nativeReply.safeParse(wire);
    if (!result.success) return null;
    const { component, inputs } = result.data;
    return { component: this.catalog[component], inputs };
  }

  publish(event: NativeEvent) {
    const result = categoryAction.safeParse(event);
    if (result.success) this.events.next(result.data);
  }
}
