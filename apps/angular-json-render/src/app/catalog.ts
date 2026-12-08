import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { defineCatalog } from '@json-render/core';
import {
  JrChildren,
  injectRenderContext,
  type ComponentRegistry,
} from 'ngx-json-render';
import { schema } from 'ngx-json-render/schema';
import { z } from 'zod';
import {
  approval,
  breakdown,
  table,
} from '../../../../libs/contracts/src/shop';
import {
  ApprovalSummary,
  DataTable,
  ExpenseChart,
} from '../../../../libs/chat-ui/src/result-cards';

export const catalog = defineCatalog(schema, {
  components: {
    Stack: {
      props: z.object({}),
      slots: ['default'],
      description: 'Groups the result and its actions.',
    },
    ExpenseChart: {
      props: z.object({ data: breakdown }),
      description: 'Expense donut and totals.',
    },
    DataTable: {
      props: z.object({ data: table }),
      description: 'Rows returned by a shop tool.',
    },
    ApprovalSummary: {
      props: z.object({ data: approval }),
      description: 'An exact proposed change to review.',
    },
    CategoryButton: {
      props: z.object({ label: z.string() }),
      description: 'Open one expense category.',
    },
  },
  actions: { open_category: { description: 'Ask for the selected category.' } },
});

@Component({
  selector: 'shop-json-stack',
  imports: [JrChildren],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<div class="renderer-stack"><jr-children /></div>',
})
class Stack {}

@Component({
  selector: 'shop-json-chart',
  imports: [ExpenseChart],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<shop-expense-chart [data]="data()" />',
})
class ChartElement {
  private readonly context = injectRenderContext();
  protected readonly data = computed(() =>
    breakdown.parse(this.context.props()['data']),
  );
}

@Component({
  selector: 'shop-json-table',
  imports: [DataTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<shop-data-table [data]="data()" />',
})
class TableElement {
  private readonly context = injectRenderContext();
  protected readonly data = computed(() =>
    table.parse(this.context.props()['data']),
  );
}

@Component({
  selector: 'shop-json-approval',
  imports: [ApprovalSummary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<shop-approval-summary [data]="data()" />',
})
class ApprovalElement {
  private readonly context = injectRenderContext();
  protected readonly data = computed(() =>
    approval.parse(this.context.props()['data']),
  );
}

@Component({
  selector: 'shop-json-category',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template:
    '<button class="secondary" type="button" (click)="context.emit(\'press\')">{{ context.props().label }}</button>',
})
class CategoryButton {
  protected readonly context = injectRenderContext<{ label: string }>();
}

export const registry = {
  Stack,
  ExpenseChart: ChartElement,
  DataTable: TableElement,
  ApprovalSummary: ApprovalElement,
  CategoryButton,
} satisfies ComponentRegistry;
