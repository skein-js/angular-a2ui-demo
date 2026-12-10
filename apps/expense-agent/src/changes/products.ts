import { currency, type Receipt } from '../../../../libs/contracts/src/shop.js';
import {
  ChangeConflict,
  availableStock,
  orderRow,
  productPrice,
  readRequiredRow,
  savedRecord,
  supplierOffer,
  type ChangeDescription,
  type ChangeOf,
  type ShopQuery,
} from './records.js';

export async function describePurchase(
  db: ShopQuery,
  change: ChangeOf<'purchase'>,
): Promise<ChangeDescription> {
  const row = await readRequiredRow(
    db,
    supplierOffer,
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

export async function applyPurchase(
  db: ShopQuery,
  change: ChangeOf<'purchase'>,
  observed: string,
): Promise<Receipt> {
  const unitPrice = supplierOffer.parse(JSON.parse(observed)).unit_price;
  const order = await readRequiredRow(
    db,
    savedRecord,
    'INSERT INTO shop.purchase_orders (supplier_id,sku,quantity,unit_price) VALUES ($1,$2,$3,$4) RETURNING id',
    [change.supplierId, change.sku, change.quantity, unitPrice],
  );
  return {
    reference: order.id,
    summary: 'Purchase order created',
    amount: unitPrice * change.quantity,
  };
}

export async function describePrice(
  db: ShopQuery,
  change: ChangeOf<'price'>,
): Promise<ChangeDescription> {
  const row = await readRequiredRow(
    db,
    productPrice,
    'SELECT name, price FROM shop.products WHERE sku=$1',
    [change.sku],
  );
  return {
    title: 'Change shelf price',
    details: [row.name, currency(row.price) + ' → ' + currency(change.price)],
    observed: JSON.stringify(row),
  };
}

export async function applyPrice(
  db: ShopQuery,
  change: ChangeOf<'price'>,
  observed: string,
): Promise<Receipt> {
  await readRequiredRow(
    db,
    orderRow.pick({ sku: true }),
    'UPDATE shop.products SET price=$2 WHERE sku=$1 AND price=$3 RETURNING sku',
    [change.sku, change.price, productPrice.parse(JSON.parse(observed)).price],
  );
  return {
    reference: change.sku,
    summary: 'Shelf price updated',
    amount: change.price,
  };
}

export async function describeReserve(
  db: ShopQuery,
  change: ChangeOf<'reserve'>,
): Promise<ChangeDescription> {
  const row = await readRequiredRow(
    db,
    availableStock,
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

export async function applyReserve(
  db: ShopQuery,
  change: ChangeOf<'reserve'>,
  observed: string,
): Promise<Receipt> {
  const product = await readRequiredRow(
    db,
    productPrice.pick({ price: true }),
    'UPDATE shop.products SET reserved=reserved+$2 WHERE sku=$1 AND on_hand-reserved >= $2 AND price=$3 RETURNING price',
    [
      change.sku,
      change.quantity,
      availableStock.parse(JSON.parse(observed)).price,
    ],
  );
  const order = await readRequiredRow(
    db,
    savedRecord,
    'INSERT INTO shop.customer_orders (customer_id,sku,quantity,unit_price) VALUES ($1,$2,$3,$4) RETURNING id',
    [change.customerId, change.sku, change.quantity, product.price],
  );
  return {
    reference: order.id,
    summary: 'Customer order reserved',
    amount: product.price * change.quantity,
  };
}
