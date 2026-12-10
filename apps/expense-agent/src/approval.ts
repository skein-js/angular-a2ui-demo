import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import {
  currency,
  receipt,
  type Proposal,
  type Receipt,
} from '../../../libs/contracts/src/shop.js';
import { monthlyExpenses } from './analysis.js';
import { database } from './database.js';

export interface PendingChange {
  approvalId: string;
  proposal: Proposal;
  title: string;
  details: string[];
  observed: string;
}

export class ChangeConflict extends Error {}

type Query = Pick<PoolClient, 'query'>;

async function one(db: Query, text: string, params: unknown[]) {
  const result = await db.query(text, params);
  const row = result.rows[0];
  if (!row) throw new ChangeConflict('That shop record was not found.');
  return row;
}

async function describe(db: Query, change: Proposal) {
  switch (change.kind) {
    case 'purchase': {
      const row = await one(
        db,
        'SELECT o.unit_price, o.min_quantity, o.lead_days, s.name AS supplier, p.name AS product FROM shop.offers o JOIN shop.suppliers s ON s.id=o.supplier_id JOIN shop.products p ON p.sku=o.sku WHERE o.sku=$1 AND s.id=$2',
        [change.sku, change.supplierId],
      );
      if (change.quantity < row.min_quantity)
        throw new ChangeConflict(
          'Quantity is below the supplier minimum of ' + row.min_quantity + '.',
        );
      return {
        title: 'Create purchase order',
        details: [
          row.product + ' · ' + change.quantity + ' bags or units',
          row.supplier + ' · ' + row.lead_days + ' days',
          currency(row.unit_price) +
            ' each · ' +
            currency(row.unit_price * change.quantity) +
            ' total',
        ],
        observed: JSON.stringify(row),
      };
    }
    case 'receive': {
      const row = await one(
        db,
        'SELECT sku, quantity, status FROM shop.purchase_orders WHERE id=$1',
        [change.orderId],
      );
      if (row.status !== 'ordered')
        throw new ChangeConflict(
          'This purchase order has already been received.',
        );
      return {
        title: 'Receive purchase order',
        details: [
          change.orderId,
          'Add ' + row.quantity + ' units of ' + row.sku + ' to stock.',
        ],
        observed: JSON.stringify(row),
      };
    }
    case 'price': {
      const row = await one(
        db,
        'SELECT name, price FROM shop.products WHERE sku=$1',
        [change.sku],
      );
      return {
        title: 'Change shelf price',
        details: [
          row.name,
          currency(row.price) + ' → ' + currency(change.price),
        ],
        observed: JSON.stringify(row),
      };
    }
    case 'reserve': {
      const row = await one(
        db,
        'SELECT p.name, p.price, p.on_hand - p.reserved AS available, c.label FROM shop.products p CROSS JOIN shop.customers c WHERE p.sku=$1 AND c.id=$2',
        [change.sku, change.customerId],
      );
      if (row.available < change.quantity)
        throw new ChangeConflict(
          'Only ' + row.available + ' units are available to reserve.',
        );
      return {
        title: 'Reserve customer order',
        details: [
          row.label,
          row.name + ' × ' + change.quantity,
          currency(row.price * change.quantity) + ' total',
        ],
        observed: JSON.stringify(row),
      };
    }
    case 'cancel': {
      const row = await one(
        db,
        'SELECT sku, quantity, status FROM shop.customer_orders WHERE id=$1',
        [change.orderId],
      );
      if (row.status !== 'reserved')
        throw new ChangeConflict('This order is no longer reserved.');
      return {
        title: 'Cancel customer order',
        details: [
          change.orderId,
          'Release ' + row.quantity + ' units of ' + row.sku + '.',
        ],
        observed: JSON.stringify(row),
      };
    }
    case 'report': {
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
    case 'review': {
      const row = change.expenseId
        ? await one(
            db,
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
  }
}

export async function prepareChange(
  proposal: Proposal,
): Promise<PendingChange> {
  return {
    approvalId: randomUUID(),
    proposal,
    ...(await describe(database('reader'), proposal)),
  };
}

async function applyChange(
  db: PoolClient,
  change: Proposal,
  observed: string,
): Promise<Receipt> {
  switch (change.kind) {
    case 'purchase': {
      const unitPrice = Number(JSON.parse(observed).unit_price);
      const order = await one(
        db,
        'INSERT INTO shop.purchase_orders (supplier_id,sku,quantity,unit_price) VALUES ($1,$2,$3,$4) RETURNING id',
        [change.supplierId, change.sku, change.quantity, unitPrice],
      );
      return {
        reference: order.id,
        summary: 'Purchase order created',
        amount: unitPrice * change.quantity,
      };
    }
    case 'receive': {
      const row = await one(
        db,
        "UPDATE shop.purchase_orders SET status='received' WHERE id=$1 AND status='ordered' RETURNING sku,quantity",
        [change.orderId],
      );
      await db.query(
        'UPDATE shop.products SET on_hand=on_hand+$2 WHERE sku=$1',
        [row.sku, row.quantity],
      );
      return {
        reference: change.orderId,
        summary: 'Purchase order received and stock updated',
        amount: null,
      };
    }
    case 'price':
      await one(
        db,
        'UPDATE shop.products SET price=$2 WHERE sku=$1 AND price=$3 RETURNING sku',
        [change.sku, change.price, JSON.parse(observed).price],
      );
      return {
        reference: change.sku,
        summary: 'Shelf price updated',
        amount: change.price,
      };
    case 'reserve': {
      const product = await one(
        db,
        'UPDATE shop.products SET reserved=reserved+$2 WHERE sku=$1 AND on_hand-reserved >= $2 AND price=$3 RETURNING price',
        [change.sku, change.quantity, JSON.parse(observed).price],
      );
      const order = await one(
        db,
        'INSERT INTO shop.customer_orders (customer_id,sku,quantity,unit_price) VALUES ($1,$2,$3,$4) RETURNING id',
        [change.customerId, change.sku, change.quantity, product.price],
      );
      return {
        reference: order.id,
        summary: 'Customer order reserved',
        amount: product.price * change.quantity,
      };
    }
    case 'cancel': {
      const row = await one(
        db,
        "UPDATE shop.customer_orders SET status='cancelled' WHERE id=$1 AND status='reserved' RETURNING sku,quantity",
        [change.orderId],
      );
      await db.query(
        'UPDATE shop.products SET reserved=reserved-$2 WHERE sku=$1',
        [row.sku, row.quantity],
      );
      return {
        reference: change.orderId,
        summary: 'Customer order cancelled and stock released',
        amount: null,
      };
    }
    case 'report': {
      const row = await one(
        db,
        'INSERT INTO shop.reports (month,title,notes,evidence) VALUES ($1,$2,$3,$4) RETURNING id',
        [change.month + '-01', change.title, change.notes, observed],
      );
      return {
        reference: row.id,
        summary: 'Monthly report saved',
        amount: null,
      };
    }
    case 'review': {
      const row = await one(
        db,
        'INSERT INTO shop.review_tasks (title,notes,expense_id) VALUES ($1,$2,$3) RETURNING id',
        [change.title, change.notes, change.expenseId],
      );
      return {
        reference: row.id,
        summary: 'Internal review task opened',
        amount: null,
      };
    }
  }
}

export async function commitChange(pending: PendingChange): Promise<Receipt> {
  const client = await database('writer').connect();
  let discardClient = false;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(90741)');
    const { rows } = await client.query(
      'SELECT receipt FROM shop.approval_receipts WHERE approval_id=$1',
      [pending.approvalId],
    );
    const existing = rows[0]?.receipt;
    if (existing) {
      await client.query('COMMIT');
      return receipt.parse(existing);
    }
    const current = await describe(client, pending.proposal);
    if (current.observed !== pending.observed) {
      throw new ChangeConflict(
        'The shop record changed while you were reviewing it. Ask for a fresh proposal.',
      );
    }
    const result = await applyChange(
      client,
      pending.proposal,
      current.observed,
    );
    await client.query(
      'INSERT INTO shop.approval_receipts (approval_id,receipt) VALUES ($1,$2)',
      [pending.approvalId, JSON.stringify(result)],
    );
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {
      discardClient = true;
    });
    throw error;
  } finally {
    client.release(discardClient);
  }
}
