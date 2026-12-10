import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { category, month } from '../../../libs/contracts/src/shop.js';
import { monthlyExpenses, statements } from './analysis.js';
import { readRows } from './database.js';
import { queryReporting } from './reporting.js';

const empty = z.object({});
const lookup = z.string().trim().min(1).max(80);
const monthly = z.object({ month });
const search = z.object({ text: lookup });
const sku = z.object({ sku: lookup });
const writeFields = z.object({
  kind: z.enum([
    'purchase',
    'receive',
    'price',
    'reserve',
    'cancel',
    'report',
    'review',
  ]),
  sku: lookup.optional(),
  supplierId: lookup.optional(),
  customerId: lookup.optional(),
  quantity: z.int().min(1).max(500).optional(),
  orderId: lookup.optional(),
  price: z.int().positive().optional(),
  month: month.optional(),
  title: lookup.optional(),
  notes: z.string().max(1200).optional(),
  expenseId: lookup.nullable().optional(),
});

function rows<T extends z.ZodType>(
  name: keyof typeof statements,
  description: string,
  schema: T,
  params: (value: z.infer<T>) => unknown[],
) {
  return tool(
    async (value) => ({
      kind: 'table',
      title: description,
      rows: await readRows(statements[name], params(schema.parse(value))),
    }),
    { name, description, schema },
  );
}

export const readTools = [
  tool(
    async (input) => ({
      kind: 'breakdown',
      data: await monthlyExpenses(input.month),
    }),
    {
      name: 'monthly_expenses',
      description:
        'Get a month’s complete expense breakdown, shares and total.',
      schema: monthly,
    },
  ),
  rows(
    'compare_sales',
    'Compare October and November sales and gross profit',
    empty,
    () => [],
  ),
  rows(
    'top_products',
    'List the top products for a month by revenue',
    monthly,
    (x) => [x.month + '-01'],
  ),
  rows(
    'find_products',
    'Look up a product’s price, gross margin and available stock by SKU or name',
    search,
    (x) => ['%' + x.text + '%'],
  ),
  rows(
    'expense_details',
    'Show individual expense transactions for one category and month',
    z.object({ month, category }),
    (x) => [x.month + '-01', x.category],
  ),
  rows(
    'budget_comparison',
    'Compare expenses with budgets for a month',
    monthly,
    (x) => [x.month + '-01'],
  ),
  rows(
    'invoices_due',
    'List unpaid supplier invoices, balances and due dates',
    empty,
    () => [],
  ),
  rows(
    'low_stock',
    'List products with availability below their reorder threshold',
    empty,
    () => [],
  ),
  rows(
    'supplier_offers',
    'Compare supplier prices, minimum quantities and lead times for a SKU',
    sku,
    (x) => [x.sku],
  ),
  rows(
    'customer_orders',
    'Find customer orders by order ID or customer label',
    search,
    (x) => ['%' + x.text + '%'],
  ),
  rows(
    'purchase_orders',
    'Find purchase orders by order ID or SKU',
    search,
    (x) => ['%' + x.text + '%'],
  ),
  rows('customers', 'List synthetic customers and their IDs', empty, () => []),
  tool(
    async (input) => ({
      kind: 'table',
      title: 'Reporting query',
      ...(await queryReporting(input.sql)),
    }),
    {
      name: 'query_shop',
      schema: z.object({ sql: z.string().max(2000) }),
      description:
        'For questions the named tools do not answer, write one SELECT from a single view. reporting.expenses(expense_date, category, description, amount), reporting.sales(sold_on, sku, product, quantity, revenue, gross_profit), reporting.stock(sku, name, price, on_hand, reserved, available, reorder_at). Supports basic comparisons, grouping, COUNT/SUM/AVG/MIN/MAX, sorting and LIMIT. No joins, casts, nested statements or other functions.',
    },
  ),
];

export const presentSchema = z.object({
  view: z.enum(['chart', 'table', 'text']),
  source: z.string().optional(),
  text: z.string().trim().min(1).max(600),
});
const presentTool = tool((value) => value, {
  name: 'show_result',
  description:
    'Finish the turn with concise text. For a chart or table, set source to the name of the successful tool you just used. Use chart for monthly_expenses and table for other data. Use text when asked for plain text.',
  schema: presentSchema,
});
const proposeTool = tool((value) => value, {
  name: 'propose_change',
  description:
    'Ask the shop owner to review one write. purchase: sku, supplierId, quantity. receive or cancel: orderId. price: sku, price. reserve: sku, customerId, quantity. report: month, title, notes. review: title, notes, optional expenseId. This only prepares approval.',
  schema: writeFields,
});
export const tools = [...readTools, presentTool, proposeTool];
