import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { afterAll, expect, test } from 'vitest';
import { commitChange, prepareChange } from '../../src/approval.js';
import { monthlyExpenses } from '../../src/analysis.js';
import { readShopTool } from '../../src/composition/operations.js';
import { closeDatabases, database, readRows } from '../../src/database.js';
import { queryReporting } from '../../src/reporting.js';

process.loadEnvFile(existsSync('.env') ? '.env' : '.env.example');
afterAll(closeDatabases);

test('sales trends aggregate the ledger chronologically with exact numeric series', async () => {
  const daily = await readShopTool('sales_trend', {
    month: '2026-11',
    interval: 'day',
  });
  expect(
    daily.rows.map((row: Record<string, unknown>) => [
      row['period'],
      row['revenue'],
      row['gross_profit'],
    ]),
  ).toEqual([
    ['2026-11-04', 16380, 4620],
    ['2026-11-11', 7410, 2090],
    ['2026-11-18', 5640, 1368],
    ['2026-11-26', 2720, 935],
  ]);
  const monthly = await readShopTool('sales_trend', {
    month: '2026-11',
    interval: 'month',
  });
  expect(monthly.rows).toHaveLength(1);
  expect(monthly.rows[0]).toMatchObject({
    period: '2026-11-01',
    revenue: 32150,
    gross_profit: 9013,
  });
});

test('calculates the November amounts from the same PostgreSQL rows used for drill-down', async () => {
  const expenses = await monthlyExpenses('2026-11');
  expect(expenses.total).toBe(120_000);
  expect(expenses.categories.map((row) => row.share)).toEqual([
    0.55, 0.25, 0.15, 0.05,
  ]);
  const result = await queryReporting(
    "SELECT sum(amount) AS stock FROM reporting.expenses WHERE category = 'Stock' AND expense_date >= '2026-11-01'",
  );
  expect(Number(result.rows[0].stock)).toBe(66_000);
});

test('PostgreSQL itself rejects reads and writes beyond the SQL role grants', async () => {
  const role = database('sql');
  await expect(
    role.query('SELECT amount FROM shop.expenses'),
  ).rejects.toMatchObject({ code: '42501' });
  await expect(
    role.query('UPDATE reporting.expenses SET amount = 1'),
  ).rejects.toMatchObject({ code: '42501' });
  const permissions = await role.query(
    "SELECT has_table_privilege(current_user, 'reporting.expenses', 'UPDATE') AS can_update",
  );
  expect(permissions.rows[0].can_update).toBe(false);
});

test('a duplicate approval returns one receipt and receiving it moves inventory once', async () => {
  const before = await readRows(
    "SELECT on_hand FROM shop.products WHERE sku='RICE-2KG'",
  );
  const pending = await prepareChange({
    kind: 'purchase',
    sku: 'RICE-2KG',
    supplierId: 'SUP-EAST',
    quantity: 24,
  });
  expect(pending.details.join(' ')).toContain('KSh 6,720');
  const [first, duplicate] = await Promise.all([
    commitChange(pending),
    commitChange(pending),
  ]);
  expect(first).toEqual(duplicate);
  expect(first.amount).toBe(6720);
  const receive = await prepareChange({
    kind: 'receive',
    orderId: first.reference,
  });
  await commitChange(receive);
  await commitChange(receive);
  const after = await readRows(
    "SELECT on_hand FROM shop.products WHERE sku='RICE-2KG'",
  );
  expect(after[0].on_hand - before[0].on_hand).toBe(24);
});

test('reserve and cancel update availability, and a stale price proposal cannot overwrite an approved change', async () => {
  const [before] = await readRows(
    "SELECT reserved, price FROM shop.products WHERE sku='FLOUR-2KG'",
  );
  const reserve = await prepareChange({
    kind: 'reserve',
    sku: 'FLOUR-2KG',
    customerId: 'CUST-001',
    quantity: 3,
  });
  const order = await commitChange(reserve);
  const [reserved] = await readRows(
    "SELECT reserved FROM shop.products WHERE sku='FLOUR-2KG'",
  );
  expect(reserved.reserved).toBe(before.reserved + 3);
  await commitChange(
    await prepareChange({ kind: 'cancel', orderId: order.reference }),
  );
  const [after] = await readRows(
    "SELECT reserved FROM shop.products WHERE sku='FLOUR-2KG'",
  );
  expect(after.reserved).toBe(before.reserved);

  const stale = await prepareChange({
    kind: 'price',
    sku: 'FLOUR-2KG',
    price: before.price + 2,
  });
  const current = await prepareChange({
    kind: 'price',
    sku: 'FLOUR-2KG',
    price: before.price + 1,
  });
  try {
    await commitChange(current);
    await expect(commitChange(stale)).rejects.toThrow('shop record changed');
  } finally {
    await commitChange(
      await prepareChange({
        kind: 'price',
        sku: 'FLOUR-2KG',
        price: before.price,
      }),
    );
  }
});

test('a report and an internal task store the approved evidence and copy', async () => {
  const suffix = createHash('sha256')
    .update(String(Date.now()))
    .digest('hex')
    .slice(0, 5);
  const title = 'November review ' + suffix;
  const report = await commitChange(
    await prepareChange({
      kind: 'report',
      month: '2026-11',
      title,
      notes: 'Review stock spend.',
    }),
  );
  const task = await commitChange(
    await prepareChange({
      kind: 'review',
      title,
      notes: 'Check dry goods invoice.',
      expenseId: 'EXP-NOV-1',
    }),
  );
  const [saved] = await readRows(
    'SELECT title, evidence FROM shop.reports WHERE id=$1',
    [report.reference],
  );
  const [review] = await readRows(
    'SELECT title, expense_id FROM shop.review_tasks WHERE id=$1',
    [task.reference],
  );
  expect(saved.evidence.total).toBe(120_000);
  expect(review).toEqual({ title, expense_id: 'EXP-NOV-1' });
});
