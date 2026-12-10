import { z } from 'zod';
import {
  breakdown,
  category,
  type Breakdown,
} from '../../../libs/contracts/src/shop.js';
import { readRows } from './database.js';

const expenseTotals = z.array(
  z.object({ category, amount: z.int().nonnegative() }),
);

/** Read the ordered database totals, then calculate shares without further I/O. */
export async function monthlyExpenses(month: string): Promise<Breakdown> {
  const rows = await readRows(
    "SELECT category, sum(amount)::int AS amount FROM shop.expenses WHERE date_trunc('month', expense_date) = $1::date GROUP BY category ORDER BY amount DESC",
    [month + '-01'],
  );
  return calculateBreakdown(month, expenseTotals.parse(rows));
}

function calculateBreakdown(
  month: string,
  rows: z.infer<typeof expenseTotals>,
): Breakdown {
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  return breakdown.parse({
    month,
    total,
    categories: rows.map((row) => ({
      ...row,
      share: total ? row.amount / total : 0,
    })),
  });
}

export const statements = {
  sales_trend:
    "SELECT to_char(date_trunc($2, sold_on), 'YYYY-MM-DD') AS period, sum(quantity)::int AS units, sum(revenue)::int AS revenue, sum(gross_profit)::int AS gross_profit FROM reporting.sales WHERE sold_on >= $1::date AND sold_on < $1::date + interval '1 month' GROUP BY date_trunc($2, sold_on) ORDER BY date_trunc($2, sold_on)",
  compare_sales:
    "SELECT to_char(sold_on, 'YYYY-MM') AS month, sum(revenue)::int AS revenue, sum(gross_profit)::int AS gross_profit FROM reporting.sales GROUP BY month ORDER BY month",
  top_products:
    "SELECT sku, product, sum(quantity)::int AS units, sum(revenue)::int AS revenue FROM reporting.sales WHERE date_trunc('month', sold_on) = $1::date GROUP BY sku, product ORDER BY revenue DESC",
  find_products:
    'SELECT sku, name, cost, price, round((price - cost)::numeric * 100 / price, 1)::float AS gross_margin_percent, on_hand, reserved, on_hand - reserved AS available FROM shop.products WHERE sku ILIKE $1 OR name ILIKE $1 ORDER BY sku',
  expense_details:
    "SELECT id, expense_date::text AS date, description, amount FROM shop.expenses WHERE date_trunc('month', expense_date) = $1::date AND category = $2 ORDER BY expense_date",
  budget_comparison:
    "SELECT b.category, b.amount AS budget, coalesce(sum(e.amount), 0)::int AS actual, (coalesce(sum(e.amount), 0) - b.amount)::int AS variance FROM shop.budgets b LEFT JOIN shop.expenses e ON date_trunc('month', e.expense_date) = b.month AND e.category = b.category WHERE b.month = $1::date GROUP BY b.category, b.amount ORDER BY variance DESC",
  invoices_due:
    'SELECT i.id, s.name AS supplier, i.due_on::text, i.amount FROM shop.invoices i JOIN shop.suppliers s ON s.id = i.supplier_id WHERE NOT paid ORDER BY due_on',
  low_stock:
    'SELECT sku, name, on_hand, reserved, on_hand - reserved AS available, reorder_at FROM shop.products WHERE on_hand - reserved < reorder_at ORDER BY available',
  supplier_offers:
    'SELECT s.id AS supplier_id, s.name AS supplier, o.sku, o.unit_price, o.min_quantity, o.lead_days FROM shop.offers o JOIN shop.suppliers s ON s.id = o.supplier_id WHERE o.sku = $1 ORDER BY o.unit_price, o.lead_days',
  customer_orders:
    'SELECT o.id, c.label AS customer, o.sku, o.quantity, o.unit_price, o.status FROM shop.customer_orders o JOIN shop.customers c ON c.id = o.customer_id WHERE o.id ILIKE $1 OR c.label ILIKE $1 ORDER BY o.created_at DESC LIMIT 20',
  purchase_orders:
    'SELECT o.id, s.name AS supplier, o.sku, o.quantity, o.unit_price, o.status FROM shop.purchase_orders o JOIN shop.suppliers s ON s.id = o.supplier_id WHERE o.id ILIKE $1 OR o.sku ILIKE $1 ORDER BY o.created_at DESC LIMIT 20',
  customers: 'SELECT id, label FROM shop.customers ORDER BY id',
};
