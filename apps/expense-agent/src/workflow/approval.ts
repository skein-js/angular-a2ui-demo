import { HumanMessage } from '@langchain/core/messages';
import { interrupt } from '@langchain/langgraph';
import { currency, decision } from '../../../../libs/contracts/src/shop.js';
import { ChangeConflict, commitChange } from '../approval.js';
import { createReply, replyMessage, finishReply } from './replies.js';
import type { ShopState } from './state.js';
/** Pause with display-only approval data. On resume, validate the decision against saved state. */
export function reviewChange(state: ShopState): Partial<ShopState> {
  const pending = state.pending;
  if (!pending)
    return {
      ...finishReply('There is no change waiting for approval.'),
      approved: false,
    };
  // interrupt throws internally to pause execution: keep it outside try/catch and before writes.
  const choice = decision.parse(
    interrupt({
      approvalId: pending.approvalId,
      title: pending.title,
      details: pending.details,
    }),
  );
  // A previous approval may have committed before the connection failed.
  if (state.retryApproval) {
    return {
      approved:
        choice.decision === 'approve' &&
        choice.approvalId === pending.approvalId,
    };
  }
  if (choice.approvalId !== pending.approvalId)
    throw new Error('That approval no longer matches the pending change.');
  if (choice.decision === 'reject')
    return {
      ...finishReply('Rejected. The shop records were not changed.'),
      pending: null,
      approved: false,
    };
  if (choice.decision === 'revise')
    return {
      pending: null,
      approved: false,
      rounds: 0,
      finished: false,
      messages: [
        new HumanMessage(
          'Revise the pending ' +
            pending.title +
            ' proposal as follows, then request a fresh approval: ' +
            choice.note,
        ),
      ],
    };
  return { approved: true };
}

/** A separate node makes the approved database write a clear recovery boundary. */
export async function applyApprovedChange(
  state: ShopState,
): Promise<Partial<ShopState>> {
  if (!state.approved || !state.pending)
    return finishReply('No approved change to apply.');
  try {
    const result = await commitChange(state.pending);
    const text =
      result.summary +
      ' · ' +
      result.reference +
      (result.amount === null ? '' : ' · ' + currency(result.amount));
    return {
      ...finishReply(text, {
        kind: 'table',
        data: { title: 'Receipt', rows: [result] },
      }),
      pending: null,
      approved: false,
      retryApproval: false,
    };
  } catch (error) {
    if (error instanceof ChangeConflict) {
      return {
        ...finishReply(error.message),
        pending: null,
        approved: false,
        retryApproval: false,
      };
    }
    const response = createReply(
      'I couldn’t confirm the save. Retry to apply this approval or recover its receipt.',
      { kind: 'approval', data: state.pending },
    );
    return {
      reply: response,
      messages: [replyMessage(response)],
      approved: false,
      retryApproval: true,
    };
  }
}
