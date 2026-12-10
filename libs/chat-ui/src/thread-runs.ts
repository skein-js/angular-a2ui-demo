import type { ChatRequest, Decision } from '../../contracts/src/shop';
import type { ShopThread } from './thread-state';

export type ChatOperation =
  { request: ChatRequest; outgoing: string } | { decision: Decision };

/** A retry first reads the checkpoint so it cannot repeat a completed turn or approval. */
export function canRetryOperation(
  thread: ShopThread,
  operation: ChatOperation,
): boolean {
  if (thread.status === 'busy') return false;
  if ('request' in operation) {
    return (
      thread.status === 'error' ||
      thread.request?.requestId !== operation.request.requestId
    );
  }
  const view = thread.reply?.view;
  return (
    thread.status === 'interrupted' &&
    Boolean(thread.interruptId) &&
    view?.kind === 'approval' &&
    view.data.approvalId === operation.decision.approvalId
  );
}

/** Queue acceptance can precede the checkpoint. Wait until this exact action is visible. */
export function hasObservedOperation(
  thread: ShopThread,
  operation?: ChatOperation,
  previousInterruptId?: string | null,
): boolean {
  if (!operation) return true;
  if ('request' in operation)
    return thread.request?.requestId === operation.request.requestId;
  return (
    thread.interruptId !== previousInterruptId &&
    (thread.status !== 'interrupted' || thread.interruptId !== null)
  );
}

interface ThreadPoll {
  load: () => Promise<ShopThread>;
  isCurrent: () => boolean;
  operation?: ChatOperation;
  interruptId?: string | null;
}

/** Stop polling when navigation invalidates the caller; it must also ignore the returned state. */
export async function waitForThread({
  load,
  isCurrent,
  operation,
  interruptId,
}: ThreadPoll): Promise<ShopThread> {
  let current = await load();
  for (let attempt = 0; attempt < 100 && isCurrent(); attempt += 1) {
    const observed = hasObservedOperation(current, operation, interruptId);
    if (current.status === 'error' || (observed && current.status !== 'busy'))
      return current;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (!isCurrent()) return current;
    current = await load();
  }
  if (!isCurrent()) return current;
  throw new Error(
    'This run is taking longer than expected. Retry to reconnect.',
  );
}
