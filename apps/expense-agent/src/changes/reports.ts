import { currency, type Receipt } from '../../../../libs/contracts/src/shop.js';
import { monthlyExpenses } from '../analysis.js';
import {
  expenseRow,
  readRequiredRow,
  savedRecord,
  type ChangeDescription,
  type ChangeOf,
  type ShopQuery,
} from './records.js';

export async function describeReport(
  change: ChangeOf<'report'>,
): Promise<ChangeDescription> {
  const evidence = await monthlyExpenses(change.month);
  return {
    title: 'Save monthly report',
    details: [
      change.title,
      change.month + ' · ' + currency(evidence.total),
      change.notes,
    ],
    observed: JSON.stringify(evidence),
  };
}

export async function applyReport(
  db: ShopQuery,
  change: ChangeOf<'report'>,
  observed: string,
): Promise<Receipt> {
  const row = await readRequiredRow(
    db,
    savedRecord,
    'INSERT INTO shop.reports (month,title,notes,evidence) VALUES ($1,$2,$3,$4) RETURNING id',
    [change.month + '-01', change.title, change.notes, observed],
  );
  return {
    reference: row.id,
    summary: 'Monthly report saved',
    amount: null,
  };
}

export async function describeReview(
  db: ShopQuery,
  change: ChangeOf<'review'>,
): Promise<ChangeDescription> {
  const row = change.expenseId
    ? await readRequiredRow(
        db,
        expenseRow,
        'SELECT description, amount FROM shop.expenses WHERE id=$1',
        [change.expenseId],
      )
    : null;
  return {
    title: 'Open internal review task',
    details: [
      change.title,
      change.notes,
      ...(row ? [row.description + ' · ' + currency(row.amount)] : []),
    ],
    observed: JSON.stringify(row),
  };
}

export async function applyReview(
  db: ShopQuery,
  change: ChangeOf<'review'>,
): Promise<Receipt> {
  const row = await readRequiredRow(
    db,
    savedRecord,
    'INSERT INTO shop.review_tasks (title,notes,expense_id) VALUES ($1,$2,$3) RETURNING id',
    [change.title, change.notes, change.expenseId],
  );
  return {
    reference: row.id,
    summary: 'Internal review task opened',
    amount: null,
  };
}
