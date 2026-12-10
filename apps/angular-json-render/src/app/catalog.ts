import { defineCatalog } from '@json-render/core';
import type { ComponentRegistry } from 'ngx-json-render';
import { schema } from 'ngx-json-render/schema';
import { z } from 'zod';
import {
  approval,
  breakdown,
  table,
} from '../../../../libs/contracts/src/shop';
import { ApprovalElement } from './elements/approval-element';
import { CategoryButton } from './elements/category-button';
import { ChartElement } from './elements/chart-element';
import { Stack } from './elements/stack';
import { TableElement } from './elements/table-element';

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

export const registry = {
  Stack,
  ExpenseChart: ChartElement,
  DataTable: TableElement,
  ApprovalSummary: ApprovalElement,
  CategoryButton,
} satisfies ComponentRegistry;
