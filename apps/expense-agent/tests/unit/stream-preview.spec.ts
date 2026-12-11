import { AIMessageChunk } from '@langchain/core/messages';
import { expect, test } from 'vitest';
import { streamPreview } from '../../src/composition/stream-preview';

test.each(['json-render', 'a2ui'] as const)(
  '%s previews split tool arguments and validates the layout before exposing UI',
  (renderer) => {
    const document = {
      text: 'Your report',
      actions: [],
      ...(renderer === 'json-render'
        ? {
            spec: {
              root: 'root',
              elements: {
                root: { type: 'Text', props: { text: 'Hello' }, children: [] },
              },
            },
          }
        : {
            layout: {
              components: [{ id: 'root', component: 'Text', text: 'Hello' }],
            },
          }),
    };
    const args = JSON.stringify({ document: JSON.stringify(document) });
    let aggregate = new AIMessageChunk({
      content: '',
      tool_call_chunks: [
        { name: 'render_ui', id: 'render', index: 0, args: args.slice(0, 50) },
      ],
    });
    expect(streamPreview(aggregate, renderer, [])?.ui).toBeUndefined();
    aggregate = aggregate.concat(
      new AIMessageChunk({
        content: '',
        tool_call_chunks: [{ index: 0, args: args.slice(50) }],
      }),
    );
    const preview = streamPreview(aggregate, renderer, []);
    expect(preview?.ui?.renderer).toBe(renderer);
    expect(preview?.interactive).toBe(false);
  },
);

test('streams response text without exposing proposal arguments', () => {
  expect(
    streamPreview(new AIMessageChunk({ content: 'Hello' }), 'a2ui', [])?.text,
  ).toBe('Hello');
  expect(
    streamPreview(
      new AIMessageChunk({
        content: '',
        tool_call_chunks: [
          {
            name: 'propose_change',
            id: 'write',
            index: 0,
            args: '{"quantity":24}',
          },
        ],
      }),
      'a2ui',
      [],
    ),
  ).toBeNull();
});

test.each(['json-render', 'a2ui'] as const)(
  '%s reveals completed components before later siblings arrive',
  (renderer) => {
    const nodes = [
      {
        id: 'root',
        type: 'Column',
        props: {},
        children: ['first', 'later', 'form'],
      },
      {
        id: 'first',
        type: 'Heading',
        props: { text: 'Sales overview' },
        children: [],
      },
      {
        id: 'form',
        type: 'Form',
        props: { actionId: 'buy' },
        children: ['quantity'],
      },
    ];
    const preview = () =>
      streamPreview(
        new AIMessageChunk({
          content: '',
          tool_calls: [
            {
              id: 'render',
              name: 'render_ui',
              args: {
                document: {
                  text: 'Sales increased.',
                  actions: [],
                  ...(renderer === 'json-render'
                    ? {
                        spec: {
                          root: 'root',
                          elements: Object.fromEntries(
                            nodes.map(({ id, ...node }) => [id, node]),
                          ),
                        },
                      }
                    : {
                        layout: {
                          components: nodes.map(
                            ({ id, type, props, children }) => ({
                              id,
                              component: type,
                              ...props,
                              children,
                            }),
                          ),
                        },
                      }),
                },
              },
            },
          ],
        }),
        renderer,
        [],
      );
    const first = preview();
    expect(first?.ui).toBeDefined();
    expect(JSON.stringify(first?.ui)).toContain('Sales overview');
    expect(JSON.stringify(first?.ui)).not.toContain('quantity');
    expect(JSON.stringify(first?.ui)).not.toContain('later');
    nodes.push({
      id: 'later',
      type: 'Text',
      props: { text: 'Revenue details' },
      children: [],
    });
    const next = preview();
    expect(JSON.stringify(next?.ui)).toContain('Sales overview');
    expect(JSON.stringify(next?.ui)).toContain('Revenue details');
    expect(next?.interactive).toBe(false);
  },
);

test('keeps the last validated visual while a later component is incomplete', () => {
  const valid = new AIMessageChunk({
    content: '',
    tool_calls: [
      {
        id: 'render',
        name: 'render_ui',
        args: {
          document: {
            text: 'Revenue increased.',
            actions: [],
            spec: {
              root: 'root',
              elements: {
                root: {
                  type: 'Text',
                  props: { text: 'Revenue overview' },
                  children: [],
                },
              },
            },
          },
        },
      },
    ],
  });
  const previous = streamPreview(valid, 'json-render', []);
  const incomplete = new AIMessageChunk({
    content: '',
    tool_calls: [
      {
        id: 'render',
        name: 'render_ui',
        args: {
          document: { text: 'Revenue increased by 12%.', spec: {} },
        },
      },
    ],
  });
  const next = streamPreview(incomplete, 'json-render', [], previous);
  expect(next?.text).toBe('Revenue increased by 12%.');
  expect(next?.ui).toEqual(previous?.ui);
  expect(next?.interactive).toBe(false);
});

test('does not expose text alongside a completed non-render tool call', () => {
  const answer = new AIMessageChunk({
    content: 'Internal tool commentary',
    tool_calls: [
      { id: 'write', name: 'propose_change', args: { quantity: 24 } },
    ],
  });
  expect(streamPreview(answer, 'a2ui', [])).toBeNull();
});
