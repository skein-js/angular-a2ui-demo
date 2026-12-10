import { randomUUID } from 'node:crypto';
import { AIMessage } from '@langchain/core/messages';
import type { Reply, ShopView } from '../../../../libs/contracts/src/shop.js';
import type { ShopState } from './state.js';
export function createReply(text: string, view: ShopView | null = null): Reply {
  return { id: randomUUID(), text, view };
}

/** Save the structured reply with the assistant message so older cards can be reconstructed. */
export function replyMessage(response: Reply) {
  return new AIMessage({
    content: response.text,
    additional_kwargs: { shopReply: response },
  });
}

export function finishReply(
  text: string,
  view: ShopView | null = null,
): Partial<ShopState> {
  const response = createReply(text, view);
  return {
    reply: response,
    messages: [replyMessage(response)],
    finished: true,
  };
}
