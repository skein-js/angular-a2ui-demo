import { Annotation, MessagesAnnotation } from '@langchain/langgraph';
import type {
  Reply,
  TraceRecord,
} from '../../../../libs/contracts/src/shop.js';
import type { PendingChange } from '../approval.js';
// External requests start as unknown; startTurn validates them with the shared Zod schema.
export const Input = Annotation.Root({ request: Annotation<unknown>() });

/** Saved conversation state. Nodes return only changed fields; LangGraph merges each update. */
export const State = Annotation.Root({
  ...Input.spec,
  // The built-in message reducer appends messages and updates existing message IDs.
  ...MessagesAnnotation.spec,
  reply: Annotation<Reply | null>(),
  // Unlike conversation history, the inspector trace is replaced on every turn.
  trace: Annotation<TraceRecord[]>({
    reducer: (_prior, next) => next,
    default: () => [],
  }),
  // Keep the reviewed proposal in the checkpoint; never accept replacement write data from the browser.
  pending: Annotation<PendingChange | null>(),
  approved: Annotation<boolean>(),
  // An uncertain save must reuse this approval ID so the receipt can prevent a duplicate write.
  retryApproval: Annotation<boolean>(),
  rounds: Annotation<number>(),
  uiRepairs: Annotation<number>({
    reducer: (_old, next) => next,
    default: () => 0,
  }),
  finished: Annotation<boolean>(),
});
export type ShopState = typeof State.State;
