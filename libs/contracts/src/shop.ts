import { z } from 'zod';
import { composition, uiActionRequest } from './composition';

export const renderer = z.enum(['native', 'json-render', 'a2ui']);
export type Renderer = z.infer<typeof renderer>;
export const month = z.enum(['2026-10', '2026-11']);
export const category = z.enum(['Stock', 'Wages', 'Rent', 'Utilities']);
const key = z.string().trim().min(1).max(80);
const notes = z.string().trim().min(1).max(1200);
const amount = z.int().min(1).max(1_000_000);
const quantity = z.int().min(1).max(500);

// The kind field narrows the union: a purchase needs quantity, while a price change needs price.
export const proposal = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('purchase'),
    sku: key,
    supplierId: key,
    quantity,
  }),
  z.object({ kind: z.literal('receive'), orderId: key }),
  z.object({ kind: z.literal('price'), sku: key, price: amount }),
  z.object({ kind: z.literal('reserve'), sku: key, customerId: key, quantity }),
  z.object({ kind: z.literal('cancel'), orderId: key }),
  z.object({ kind: z.literal('report'), month, title: key, notes }),
  z.object({
    kind: z.literal('review'),
    title: key,
    notes,
    expenseId: key.nullable(),
  }),
]);
// z.infer keeps TypeScript and runtime validation on the same source of truth.
export type Proposal = z.infer<typeof proposal>;
export const decision = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('approve'), approvalId: z.uuid() }),
  z.object({ decision: z.literal('reject'), approvalId: z.uuid() }),
  z.object({
    decision: z.literal('revise'),
    approvalId: z.uuid(),
    note: notes,
  }),
]);
export type Decision = z.infer<typeof decision>;
export const categoryAction = z.object({
  action: z.literal('open_category'),
  replyId: z.uuid(),
  category,
  month,
});
export const chatRequest = z.object({
  renderer,
  requestId: z.uuid().optional(),
  turn: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('text'), text: notes }),
    z.object({ kind: z.literal('category'), detail: categoryAction }),
    z.object({ kind: z.literal('ui-action'), detail: uiActionRequest }),
  ]),
});
export type ChatRequest = z.infer<typeof chatRequest>;
const cell = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export const table = z.object({
  title: z.string(),
  rows: z.array(z.record(z.string(), cell)),
});
export type Table = z.infer<typeof table>;
export const breakdown = z.object({
  month,
  total: z.int().nonnegative(),
  categories: z.array(
    z.object({ category, amount: z.int().nonnegative(), share: z.number() }),
  ),
});
export type Breakdown = z.infer<typeof breakdown>;
export const approval = z.object({
  approvalId: z.uuid(),
  title: z.string(),
  details: z.array(z.string()),
});
// Each allowed component name is paired with exactly the inputs that component accepts.
export const nativeReply = z.discriminatedUnion('component', [
  z.strictObject({
    component: z.literal('ExpenseChart'),
    inputs: z.strictObject({
      data: breakdown,
      interactive: z.boolean(),
    }),
  }),
  z.strictObject({
    component: z.literal('DataTable'),
    inputs: z.strictObject({ data: table }),
  }),
  z.strictObject({
    component: z.literal('ApprovalSummary'),
    inputs: z.strictObject({ data: approval }),
  }),
]);

export const view = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('breakdown'), data: breakdown }),
  z.object({ kind: z.literal('table'), data: table }),
  z.object({ kind: z.literal('approval'), data: approval }),
]);
export type ShopView = z.infer<typeof view>;
export type ApprovalView = z.infer<typeof approval>;
export const receipt = z.object({
  reference: z.string(),
  summary: z.string(),
  amount: z.number().nullable(),
});
export type Receipt = z.infer<typeof receipt>;
export const reply = z.object({
  id: z.uuid(),
  text: z.string(),
  view: view.nullable(),
  wire: z.unknown().optional(),
  ui: composition.optional(),
  interactive: z.boolean().optional(),
});
export type Reply = z.infer<typeof reply>;
export const traceRecord = z.object({
  id: z.string().optional(),
  tool: z.string(),
  request: z.unknown(),
  result: z.unknown(),
});
export type TraceRecord = z.infer<typeof traceRecord>;
export function currency(amount: number) {
  return (
    'KSh ' +
    new Intl.NumberFormat('en-KE', { maximumFractionDigits: 2 }).format(amount)
  );
}

export function percent(share: number) {
  return new Intl.NumberFormat('en-KE', {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(share);
}

export function shopSurfaceId(replyId: string) {
  return 'shop_' + replyId.replaceAll('-', '');
}
