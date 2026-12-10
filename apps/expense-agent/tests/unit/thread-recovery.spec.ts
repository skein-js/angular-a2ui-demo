import { expect, test } from 'vitest';
import {
  canRetryOperation,
  hasObservedOperation,
  type ChatOperation,
  type ShopThread,
} from '../../../../libs/chat-ui/src/shop-stream';

const request = {
  renderer: 'native' as const,
  requestId: 'turn-1',
  turn: { kind: 'text' as const, text: 'November expenses' },
};
const operation: ChatOperation = { request, outgoing: request.turn.text };
const thread: ShopThread = {
  id: 'thread-1',
  status: 'idle',
  request,
  interruptId: null,
  retryApproval: false,
  messages: [],
  reply: null,
  trace: [],
};

test('retry waits for accepted turns and does not submit an already completed turn again', () => {
  expect(hasObservedOperation({ ...thread, request: null }, operation)).toBe(
    false,
  );
  expect(canRetryOperation({ ...thread, status: 'busy' }, operation)).toBe(
    false,
  );
  expect(canRetryOperation(thread, operation)).toBe(false);
  expect(canRetryOperation({ ...thread, status: 'error' }, operation)).toBe(
    true,
  );
});

test('an approval waits for its interrupt to change and cannot retry a different proposal', () => {
  const pending: ShopThread = {
    ...thread,
    status: 'interrupted',
    interruptId: 'pause-1',
    reply: {
      id: 'reply-1',
      text: 'Review change',
      view: {
        kind: 'approval',
        data: { approvalId: 'approval-1', title: 'Buy rice', details: [] },
      },
    },
  };
  const approval: ChatOperation = {
    decision: { decision: 'approve', approvalId: 'approval-1' },
  };
  expect(hasObservedOperation(pending, approval, 'pause-1')).toBe(false);
  expect(
    hasObservedOperation(
      { ...pending, interruptId: null },
      approval,
      'pause-1',
    ),
  ).toBe(false);
  expect(hasObservedOperation(thread, approval, 'pause-1')).toBe(true);
  expect(canRetryOperation(pending, approval)).toBe(true);
  expect(
    canRetryOperation(pending, {
      decision: { decision: 'approve', approvalId: 'approval-2' },
    }),
  ).toBe(false);
});
