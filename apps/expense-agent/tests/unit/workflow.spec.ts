import { randomUUID } from 'node:crypto';
import { AIMessage } from '@langchain/core/messages';
import { Command, MemorySaver } from '@langchain/langgraph';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { graph as shopGraph } from '../../src/graph.js';

// Fake only provider/database boundaries; the graph, interrupt and checkpoint are real.
const boundaries = vi.hoisted(() => ({
  model: vi.fn(),
  prepare: vi.fn(),
  commit: vi.fn(),
}));
vi.mock('@langchain/google/node', () => ({
  ChatGoogle: class {
    bindTools() {
      return { invoke: boundaries.model };
    }
  },
}));
vi.mock('../../src/approval.js', async (original) => ({
  ...(await original<typeof import('../../src/approval.js')>()),
  prepareChange: boundaries.prepare,
  commitChange: boundaries.commit,
}));

const proposal = {
  kind: 'purchase' as const,
  sku: 'RICE-2KG',
  supplierId: 'SUP-EAST',
  quantity: 24,
};
const receipt = {
  reference: 'PO-TEACHING',
  summary: 'Purchase order created',
  amount: 6720,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('GOOGLE_CLOUD_PROJECT', 'synthetic-test-project');
  boundaries.model.mockResolvedValue(
    new AIMessage({
      content: '',
      tool_calls: [
        { id: 'proposal-call', name: 'propose_change', args: proposal },
      ],
    }),
  );
  boundaries.prepare.mockResolvedValue({
    approvalId: randomUUID(),
    proposal,
    title: 'Create purchase order',
    details: ['24 bags · KSh 6,720'],
    observed: '{}',
  });
  boundaries.commit.mockResolvedValue(receipt);
});

afterEach(() => vi.unstubAllEnvs());

async function pendingConversation() {
  const checkpoint = new MemorySaver();
  const config = { configurable: { thread_id: randomUUID() } };
  const graph = shopGraph.builder.compile({ checkpointer: checkpoint });
  const state = await graph.invoke(
    {
      request: {
        renderer: 'native',
        turn: { kind: 'text', text: 'Draft 24 bags of rice.' },
      },
    },
    config,
  );
  return { checkpoint, config, state };
}

test('a rebuilt graph resumes the reviewed proposal before writing its receipt', async () => {
  const { checkpoint, config, state } = await pendingConversation();
  expect(
    (
      await shopGraph.builder
        .compile({ checkpointer: checkpoint })
        .getState(config)
    ).tasks.flatMap((task) => task.interrupts),
  ).toHaveLength(1);
  expect(boundaries.commit).not.toHaveBeenCalled();
  const resumed = shopGraph.builder.compile({ checkpointer: checkpoint });
  const result = await resumed.invoke(
    new Command({
      resume: {
        decision: 'approve',
        approvalId: state.pending?.approvalId,
      },
    }),
    config,
  );
  expect(boundaries.commit).toHaveBeenCalledWith(state.pending);
  expect(result.reply?.view).toEqual({
    kind: 'table',
    data: { title: 'Receipt', rows: [receipt] },
  });
  expect(result.pending).toBeNull();
});

test('an unrelated approval ID cannot authorize the pending write', async () => {
  const { checkpoint, config } = await pendingConversation();
  const resumed = shopGraph.builder.compile({ checkpointer: checkpoint });
  await expect(
    resumed.invoke(
      new Command({
        resume: {
          decision: 'approve',
          approvalId: randomUUID(),
        },
      }),
      config,
    ),
  ).rejects.toThrow('no longer matches');
  expect(boundaries.commit).not.toHaveBeenCalled();
});

test('an uncertain save keeps the same approval for receipt recovery', async () => {
  const { checkpoint, config, state } = await pendingConversation();
  boundaries.commit.mockRejectedValueOnce(
    new Error('Connection lost after save'),
  );
  const resumed = shopGraph.builder.compile({ checkpointer: checkpoint });
  const decision = {
    decision: 'approve',
    approvalId: state.pending?.approvalId,
  };
  const uncertain = await resumed.invoke(
    new Command({ resume: decision }),
    config,
  );
  expect(uncertain.retryApproval).toBe(true);
  expect(uncertain.pending).toEqual(state.pending);
  expect(
    (await resumed.getState(config)).tasks.flatMap((task) => task.interrupts),
  ).toHaveLength(1);
  const recovered = await resumed.invoke(
    new Command({ resume: decision }),
    config,
  );
  expect(recovered.retryApproval).toBe(false);
  expect(
    boundaries.commit.mock.calls.map(([pending]) => pending.approvalId),
  ).toEqual([state.pending?.approvalId, state.pending?.approvalId]);
  expect(recovered.reply?.text).toContain('KSh 6,720');
});
