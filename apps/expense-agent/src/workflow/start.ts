import { AIMessage, HumanMessage } from '@langchain/core/messages';
import { chatRequest } from '../../../../libs/contracts/src/shop.js';
import { createReply } from './replies.js';
import type { ShopState } from './state.js';
/** Begin a new turn while keeping the conversation messages and last reply. */
export function startTurn(state: ShopState): Partial<ShopState> {
  const { turn } = chatRequest.parse(state.request);
  const initial: Partial<ShopState> = {
    trace: [],
    pending: null,
    approved: false,
    retryApproval: false,
    rounds: 0,
    finished: false,
  };
  if (turn.kind === 'text')
    return { ...initial, messages: [new HumanMessage(turn.text)] };
  if (turn.kind === 'ui-action')
    throw new Error(
      'Generated UI actions require a renderer-specific shop graph.',
    );
  const { detail } = turn;
  const period = detail.month === '2026-11' ? 'November' : 'October';
  const question = 'Show ' + detail.category + ' expenses for ' + period + '.';
  // Older cards remain readable, but only the current chart may initiate a follow-up.
  const chart = state.reply?.view;
  if (
    state.reply?.id !== detail.replyId ||
    chart?.kind !== 'breakdown' ||
    chart.data.month !== detail.month ||
    !chart.data.categories.some((entry) => entry.category === detail.category)
  ) {
    return {
      ...initial,
      reply: createReply(
        'That chart is out of date. Ask for the expense breakdown again.',
      ),
      finished: true,
      messages: [
        new HumanMessage(question),
        new AIMessage(
          'That chart is out of date. Ask for the expense breakdown again.',
        ),
      ],
    };
  }
  return {
    ...initial,
    messages: [new HumanMessage(question)],
  };
}
