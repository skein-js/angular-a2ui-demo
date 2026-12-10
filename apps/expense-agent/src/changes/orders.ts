import { type Receipt } from '../../../../libs/contracts/src/shop.js';
import {
  ChangeConflict,
  orderRow,
  readRequiredRow,
  type ChangeDescription,
  type ChangeOf,
  type ShopQuery,
} from './records.js';

export async function describeReceive(
  db: ShopQuery,
  change: ChangeOf<'receive'>,
): Promise<ChangeDescription> {
  const row = await readRequiredRow(
    db,
    orderRow,
    'SELECT sku, quantity, status FROM shop.purchase_orders WHERE id=$1',
    [change.orderId],
  );
  if (row.status !== 'ordered')
    throw new ChangeConflict('This purchase order has already been received.');
  return {
    title: 'Receive purchase order',
    details: [
      change.orderId,
      'Add ' + row.quantity + ' units of ' + row.sku + ' to stock.',
    ],
    observed: JSON.stringify(row),
  };
}

export async function applyReceive(
  db: ShopQuery,
  change: ChangeOf<'receive'>,
): Promise<Receipt> {
  const row = await readRequiredRow(
    db,
    orderRow.pick({ sku: true, quantity: true }),
    "UPDATE shop.purchase_orders SET status='received' WHERE id=$1 AND status='ordered' RETURNING sku,quantity",
    [change.orderId],
  );
  await db.query('UPDATE shop.products SET on_hand=on_hand+$2 WHERE sku=$1', [
    row.sku,
    row.quantity,
  ]);
  return {
    reference: change.orderId,
    summary: 'Purchase order received and stock updated',
    amount: null,
  };
}

export async function describeCancel(
  db: ShopQuery,
  change: ChangeOf<'cancel'>,
): Promise<ChangeDescription> {
  const row = await readRequiredRow(
    db,
    orderRow,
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

export async function applyCancel(
  db: ShopQuery,
  change: ChangeOf<'cancel'>,
): Promise<Receipt> {
  const row = await readRequiredRow(
    db,
    orderRow.pick({ sku: true, quantity: true }),
    "UPDATE shop.customer_orders SET status='cancelled' WHERE id=$1 AND status='reserved' RETURNING sku,quantity",
    [change.orderId],
  );
  await db.query('UPDATE shop.products SET reserved=reserved-$2 WHERE sku=$1', [
    row.sku,
    row.quantity,
  ]);
  return {
    reference: change.orderId,
    summary: 'Customer order cancelled and stock released',
    amount: null,
  };
}
