import { randomUUID } from 'node:crypto';
import {
  receipt,
  type Proposal,
  type Receipt,
} from '../../../libs/contracts/src/shop.js';
import { database } from './database.js';
import { applyChange, describeChange } from './changes/dispatch.js';
import { ChangeConflict, type PendingChange } from './changes/records.js';
export { ChangeConflict, type PendingChange } from './changes/records.js';

/** Read a proposal and capture what Asha will review; this function never writes shop records. */
export async function prepareChange(
  proposal: Proposal,
): Promise<PendingChange> {
  return {
    approvalId: randomUUID(),
    proposal,
    ...(await describeChange(database('reader'), proposal)),
  };
}

/** Apply one reviewed change atomically, or return its already-saved receipt on retry. */
export async function commitChange(pending: PendingChange): Promise<Receipt> {
  const client = await database('writer').connect();
  let discardClient = false;
  try {
    await client.query('BEGIN');
    // Serialize this demo's approved writes before checking receipts and comparing evidence.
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
    // Reject stale evidence instead of silently applying a change Asha did not review.
    const current = await describeChange(client, pending.proposal);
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
