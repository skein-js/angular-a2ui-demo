import { expect, test } from 'vitest';
import { checkedSelect } from '../../src/reporting.js';

test('allows one reporting view with filtering, grouping and aggregation', async () => {
  const sql =
    "SELECT category, sum(amount) AS total FROM reporting.expenses WHERE expense_date >= '2026-11-01' GROUP BY category ORDER BY total DESC";
  await expect(checkedSelect(sql)).resolves.toContain('reporting.expenses');
});

test.each([
  'SELECT amount FROM shop.expenses',
  'UPDATE reporting.expenses SET amount = 0',
  'SELECT amount INTO unexpected FROM reporting.expenses',
  'SELECT amount FROM reporting.expenses; SELECT amount FROM reporting.expenses',
  'SELECT pg_sleep(1) FROM reporting.expenses',
  'SELECT amount FROM reporting.expenses UNION SELECT amount FROM reporting.expenses',
  'WITH rows AS (SELECT * FROM shop.expenses) SELECT * FROM reporting.expenses',
  'SELECT amount FROM reporting.expenses WHERE amount OPERATOR(pg_catalog.=) 1000',
])('rejects a query outside the reporting contract: %s', async (sql) => {
  await expect(checkedSelect(sql)).rejects.toThrow();
});
