import type { PoolClient } from 'pg';
import { z } from 'zod';
import {
  approval,
  proposal,
  type Proposal,
} from '../../../../libs/contracts/src/shop.js';

// Derive the checkpoint type from schemas instead of duplicating the public approval fields.
export const pendingChange = approval.extend({
  proposal,
  observed: z.string(),
});
export type PendingChange = z.infer<typeof pendingChange>;
export type ChangeOf<Kind extends Proposal['kind']> = Extract<
  Proposal,
  { kind: Kind }
>;
export type ChangeDescription = Pick<
  PendingChange,
  'title' | 'details' | 'observed'
>;
export type ShopQuery = Pick<PoolClient, 'query'>;
export class ChangeConflict extends Error {}

export const orderRow = z.object({
  sku: z.string(),
  quantity: z.int(),
  status: z.string(),
});
export const productPrice = z.object({ name: z.string(), price: z.number() });
export const supplierOffer = z.object({
  unit_price: z.number(),
  min_quantity: z.int(),
  lead_days: z.int(),
  supplier: z.string(),
  product: z.string(),
});
export const availableStock = z.object({
  name: z.string(),
  price: z.number(),
  available: z.int(),
  label: z.string(),
});
export const expenseRow = z.object({
  description: z.string(),
  amount: z.number(),
});
export const savedRecord = z.object({ id: z.string() });

/** PostgreSQL rows cross a runtime boundary; validate them before domain code uses their fields. */
export async function readRequiredRow<Schema extends z.ZodType>(
  db: ShopQuery,
  schema: Schema,
  text: string,
  params: unknown[],
): Promise<z.output<Schema>> {
  const result = await db.query<Record<string, unknown>>(text, params);
  const row = result.rows[0];
  if (!row) throw new ChangeConflict('That shop record was not found.');
  return schema.parse(row);
}
