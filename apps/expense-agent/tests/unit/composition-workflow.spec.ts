import { randomUUID } from 'node:crypto';
import { AIMessage, AIMessageChunk } from '@langchain/core/messages';
import { Command, MemorySaver } from '@langchain/langgraph';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { graph as jsonGraph } from '../../src/json-render-graph';
import { graph as a2uiGraph } from '../../src/a2ui-graph';
import { compositionWire } from '../../../../libs/contracts/src/composition';

const boundaries = vi.hoisted(() => ({
  model: vi.fn(),
  prepare: vi.fn(),
  commit: vi.fn(),
}));
vi.mock('@langchain/google/node', () => ({
  ChatGoogle: class {
    bindTools() {
      return {
        stream: async function* (...args: unknown[]) {
          const answer = await boundaries.model(...args);
          yield new AIMessageChunk({
            content: answer.content,
            tool_calls: answer.tool_calls,
          });
        },
      };
    }
  },
}));
vi.mock('../../src/approval.js', async (original) => ({
  ...(await original<typeof import('../../src/approval.js')>()),
  prepareChange: boundaries.prepare,
  commitChange: boundaries.commit,
}));

const cases = [
  { renderer: 'json-render' as const, graph: jsonGraph },
  { renderer: 'a2ui' as const, graph: a2uiGraph },
];
const nodes = [
  { id: 'root', component: 'Form', actionId: 'buy', children: ['quantity'] },
  {
    id: 'quantity',
    component: 'NumberInput',
    name: 'quantity',
    label: 'Bags',
    min: 1,
    max: 500,
    initial: 24,
  },
];
function formDocument(renderer: 'json-render' | 'a2ui') {
  const common = {
    text: 'Choose how many bags to order.',
    actions: [
      {
        id: 'buy',
        kind: 'proposal',
        name: 'purchase',
        label: 'Review purchase',
        params: { sku: 'RICE-2KG', supplierId: 'SUP-EAST' },
      },
    ],
  };
  return renderer === 'a2ui'
    ? { ...common, layout: { components: nodes } }
    : {
        ...common,
        spec: {
          root: 'root',
          elements: {
            root: {
              type: 'Form',
              props: { actionId: 'buy' },
              children: ['quantity'],
            },
            quantity: {
              type: 'NumberInput',
              props: {
                name: 'quantity',
                label: 'Bags',
                min: 1,
                max: 500,
                initial: 24,
              },
              children: [],
            },
          },
        },
      };
}
function render(document: unknown, decoded = false) {
  return new AIMessage({
    content: '',
    tool_calls: [
      {
        id: randomUUID(),
        name: 'render_ui',
        args: { document: decoded ? document : JSON.stringify(document) },
      },
    ],
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('GOOGLE_CLOUD_PROJECT', 'synthetic-test');
  boundaries.prepare.mockImplementation(async (proposal) => ({
    approvalId: randomUUID(),
    proposal,
    title: 'Create purchase order',
    details: ['24 bags'],
    observed: '{}',
  }));
  boundaries.commit.mockResolvedValue({
    reference: 'PO-TEST',
    summary: 'Order created',
    amount: 6720,
  });
});
afterEach(() => vi.unstubAllEnvs());

test.each(cases)(
  '$renderer submits a saved form, checkpoints approval and resumes without another model decision',
  async ({ graph, renderer }) => {
    const checkpoint = new MemorySaver();
    const config = { configurable: { thread_id: randomUUID() } };
    const running = graph.builder.compile({ checkpointer: checkpoint });
    // Exercise both provider transports: a JSON string and an already-decoded argument.
    boundaries.model.mockResolvedValueOnce(
      render(formDocument(renderer), renderer === 'a2ui'),
    );
    const shown = await running.invoke(
      {
        request: {
          renderer,
          turn: { kind: 'text', text: 'Show a rice order form.' },
        },
      },
      config,
    );
    expect(shown.reply?.ui?.renderer).toBe(renderer);
    const pending = await running.invoke(
      {
        request: {
          renderer,
          turn: {
            kind: 'ui-action',
            detail: {
              replyId: shown.reply?.id,
              actionId: 'buy',
              values: { quantity: 24 },
            },
          },
        },
      },
      config,
    );
    expect(boundaries.prepare).toHaveBeenCalledWith({
      kind: 'purchase',
      sku: 'RICE-2KG',
      supplierId: 'SUP-EAST',
      quantity: 24,
    });
    expect(boundaries.commit).not.toHaveBeenCalled();
    const resumed = graph.builder.compile({ checkpointer: checkpoint });
    const saved = await resumed.invoke(
      new Command({
        resume: {
          decision: 'approve',
          approvalId: pending.pending?.approvalId,
        },
      }),
      config,
    );
    expect(saved.reply?.text).toContain('KSh 6,720');
    expect(boundaries.model).toHaveBeenCalledTimes(1);
  },
);

test.each(cases)(
  '$renderer preserves edited form values after a failed proposal and checkpoint restore',
  async ({ graph, renderer }) => {
    const checkpoint = new MemorySaver();
    const config = { configurable: { thread_id: randomUUID() } };
    const running = graph.builder.compile({ checkpointer: checkpoint });
    boundaries.model.mockResolvedValueOnce(render(formDocument(renderer)));
    const shown = await running.invoke(
      { request: { renderer, turn: { kind: 'text', text: 'Order rice.' } } },
      config,
    );
    boundaries.prepare.mockRejectedValueOnce(
      new Error('Supplier unavailable.'),
    );
    const failed = await running.invoke(
      {
        request: {
          renderer,
          turn: {
            kind: 'ui-action',
            detail: {
              replyId: shown.reply?.id,
              actionId: 'buy',
              values: { quantity: 32 },
            },
          },
        },
      },
      config,
    );
    expect(failed.reply?.text).toBe('Supplier unavailable.');
    expect(failed.reply?.id).not.toBe(shown.reply?.id);
    expect(boundaries.commit).not.toHaveBeenCalled();
    const restored = graph.builder.compile({ checkpointer: checkpoint });
    const saved = (await restored.getState(config)).values.reply;
    expect(saved.ui.fields.buy[0].initial).toBe(32);
    expect(JSON.stringify(compositionWire(saved.ui, saved.id))).toContain(
      '"quantity":32',
    );
    const retried = await restored.invoke(
      {
        request: {
          renderer,
          turn: {
            kind: 'ui-action',
            detail: {
              replyId: saved.id,
              actionId: 'buy',
              values: { quantity: 32 },
            },
          },
        },
      },
      config,
    );
    expect(retried.pending?.proposal).toMatchObject({ quantity: 32 });
    expect(boundaries.model).toHaveBeenCalledTimes(1);
    expect(boundaries.commit).not.toHaveBeenCalled();
  },
);

test.each(cases)(
  '$renderer allows one composition repair and ends after a second invalid document',
  async ({ graph, renderer }) => {
    boundaries.model.mockImplementation(async () =>
      render({ text: 'Bad', actions: [] }),
    );
    const result = await graph.invoke({
      request: { renderer, turn: { kind: 'text', text: 'Show a chart.' } },
    });
    expect(boundaries.model).toHaveBeenCalledTimes(2);
    expect(result.reply?.ui).toBeUndefined();
    expect(result.reply?.text).toContain('valid display');
  },
);

test.each(cases)(
  '$renderer rejects stale form submissions and renderer mismatches',
  async ({ graph, renderer }) => {
    const result = await graph.invoke({
      request: {
        renderer,
        turn: {
          kind: 'ui-action',
          detail: {
            replyId: randomUUID(),
            actionId: 'buy',
            values: { quantity: 24 },
          },
        },
      },
    });
    expect(result.reply?.text).toContain('out of date');
    expect(boundaries.prepare).not.toHaveBeenCalled();
    await expect(
      graph.invoke({
        request: { renderer: 'native', turn: { kind: 'text', text: 'Hello' } },
      }),
    ).rejects.toThrow('different renderer');
  },
);
