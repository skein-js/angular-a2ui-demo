import { AIMessageChunk } from '@langchain/core/messages';
import { ChatGoogle } from '@langchain/google/node';
import { expect, test, vi } from 'vitest';
import {
  geminiResponseStream,
  progressiveGeminiHandler,
} from '../../src/workflow/gemini-stream';
import { streamPreview } from '../../src/composition/stream-preview';
import type { Reply } from '../../../../libs/contracts/src/shop';

function frame(
  functionCall: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) {
  return {
    candidates: [
      { content: { role: 'model', parts: [{ functionCall, ...extra }] } },
    ],
  };
}

/** Read one transformed event before feeding the next, proving no whole-response buffering. */
async function exchange(
  writer: WritableStreamDefaultWriter<{ data: string }>,
  reader: ReadableStreamDefaultReader<string>,
  value: unknown,
) {
  const next = reader.read();
  await writer.write({ data: JSON.stringify(value) });
  const result = await next;
  if (!result.value) throw new Error('Expected a transformed SSE event.');
  return JSON.parse(result.value.slice(6));
}

test.each(['json-render', 'a2ui'] as const)(
  '%s previews a component before Gemini finishes the document',
  async (renderer) => {
    const firstNode =
      renderer === 'json-render'
        ? '"spec":{"root":"root","elements":{"root":{"type":"Column","props":{},"children":["heading","later"]},"heading":{"type":"Heading","props":{"text":"Sales overview"},"children":[]}'
        : '"layout":{"components":[{"id":"root","component":"Column","children":["heading","later"]},{"id":"heading","component":"Heading","text":"Sales overview"}';
    const end =
      renderer === 'json-render'
        ? ',"later":{"type":"Text","props":{"text":"Revenue details"},"children":[]}}}}'
        : ',{"id":"later","component":"Text","text":"Revenue details"}]}}';
    const prefix = '{"text":"Revenue increased.","actions":[],' + firstNode;
    let preview: Reply | null = null;
    const stream = geminiResponseStream((document) => {
      preview = streamPreview(
        new AIMessageChunk({
          content: '',
          tool_calls: [{ name: 'render_ui', args: { document }, id: 'render' }],
        }),
        renderer,
        [],
        preview,
      );
    });
    const writer = stream.writable.getWriter();
    const reader = stream.readable.getReader();
    const first = await exchange(
      writer,
      reader,
      frame(
        {
          name: 'render_ui',
          partialArgs: [
            { jsonPath: '$.document', stringValue: prefix, willContinue: true },
          ],
          willContinue: true,
        },
        { thoughtSignature: 'signature' },
      ),
    );
    expect(first.candidates[0].content.parts).toEqual([]); // Nothing executable yet.
    expect(JSON.stringify(preview)).toContain('Sales overview');
    expect(JSON.stringify(preview)).not.toContain('Revenue details');
    const last = await exchange(
      writer,
      reader,
      frame({ partialArgs: [{ jsonPath: '$.document', stringValue: end }] }),
    );
    expect(JSON.stringify(preview)).toContain('Revenue details');
    expect(last.candidates[0].content.parts[0]).toEqual({
      thoughtSignature: 'signature',
      functionCall: { name: 'render_ui', args: { document: prefix + end } },
    });
    const done = reader.read();
    await writer.close();
    expect((await done).done).toBe(true);
  },
);

test('an interrupted function call cannot become an executable tool', async () => {
  const stream = geminiResponseStream(() => undefined);
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  const result = await exchange(
    writer,
    reader,
    frame({
      name: 'propose_change',
      partialArgs: [{ jsonPath: '$.quantity', numberValue: 24 }],
      willContinue: true,
    }),
  );
  expect(result.candidates[0].content.parts).toEqual([]);
  await expect(writer.close()).rejects.toThrow(
    'before its tool arguments completed',
  );
  await expect(reader.read()).rejects.toThrow(
    'before its tool arguments completed',
  );
});

test('the public LangChain adapter enables argument streaming and retains complete calls', async () => {
  const preview = vi.fn();
  const fetch = vi.fn(async (request: Request) => {
    const body = await request.json();
    expect(body.toolConfig.functionCallingConfig.mode).toBe('VALIDATED');
    expect(
      body.toolConfig.functionCallingConfig.streamFunctionCallArguments,
    ).toBe(true);
    const events = [
      frame({
        name: 'render_ui',
        id: 'provider-call',
        partialArgs: [
          {
            jsonPath: '$.document',
            stringValue: '{"text":"Nai',
            willContinue: true,
          },
        ],
        willContinue: true,
      }),
      frame(
        { partialArgs: [{ jsonPath: '$.document', stringValue: 'robi 🛒"}' }] },
        { thoughtSignature: 'preserved' },
      ),
    ];
    const bytes = new TextEncoder().encode(
      events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(''),
    );
    return new Response(
      new ReadableStream({
        start(controller) {
          // Include byte boundaries inside both SSE fields and UTF-8 characters.
          for (let index = 0; index < bytes.length; index += 7)
            controller.enqueue(bytes.slice(index, index + 7));
          controller.close();
        },
      }),
      { headers: { 'content-type': 'text/event-stream' } },
    );
  });
  const model = new ChatGoogle({
    model: 'gemini-3.5-flash-lite',
    platformType: 'gcp',
    apiKey: '',
    maxRetries: 0,
    apiClient: {
      fetch,
      hasApiKey: () => false,
      getProjectId: async () => 'test-project',
    },
    apiHandler: progressiveGeminiHandler(preview),
  });
  let answer: AIMessageChunk | undefined;
  for await (const chunk of await model.stream('Render a greeting.'))
    answer = answer ? answer.concat(chunk) : chunk;
  expect(preview.mock.calls.map(([document]) => document)).toEqual([
    '{"text":"Nai',
    '{"text":"Nairobi 🛒"}',
  ]);
  expect(answer?.tool_calls).toHaveLength(1);
  expect(answer?.tool_calls?.[0].id).toBe('provider-call');
  expect(answer?.tool_calls?.[0].args).toEqual({
    document: '{"text":"Nairobi 🛒"}',
  });
});

test('keeps sequential calls separate and passes text and usage metadata through', async () => {
  const onDocument = vi.fn();
  const stream = geminiResponseStream(onDocument);
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  await exchange(
    writer,
    reader,
    frame({ name: 'monthly_expenses', id: 'october', willContinue: true }),
  );
  const october = await exchange(
    writer,
    reader,
    frame({ partialArgs: [{ jsonPath: '$.month', stringValue: '2026-10' }] }),
  );
  await exchange(
    writer,
    reader,
    frame({ name: 'monthly_expenses', id: 'november', willContinue: true }),
  );
  const november = await exchange(
    writer,
    reader,
    frame({ partialArgs: [{ jsonPath: '$.month', stringValue: '2026-11' }] }),
  );
  expect(october.candidates[0].content.parts[0].functionCall).toEqual({
    name: 'monthly_expenses',
    id: 'october',
    args: { month: '2026-10' },
  });
  expect(november.candidates[0].content.parts[0].functionCall).toEqual({
    name: 'monthly_expenses',
    id: 'november',
    args: { month: '2026-11' },
  });
  const text = {
    candidates: [
      {
        content: { parts: [{ text: 'Revenue increased.' }] },
        finishReason: 'STOP',
      },
    ],
    usageMetadata: { candidatesTokenCount: 20 },
  };
  expect(await exchange(writer, reader, text)).toEqual(text);
  expect(onDocument).not.toHaveBeenCalled();
  const done = reader.read();
  await writer.close();
  await done;
});

test('previews nested document objects and preserves them across container-end markers', async () => {
  const documents: unknown[] = [];
  const stream = geminiResponseStream((document) =>
    documents.push(structuredClone(document)),
  );
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();
  await exchange(
    writer,
    reader,
    frame({
      name: 'render_ui',
      id: 'nested',
      willContinue: true,
      partialArgs: [
        { jsonPath: '$.document.text', stringValue: 'Revenue increased.' },
      ],
    }),
  );
  expect(documents).toEqual([{ text: 'Revenue increased.' }]);
  const complete = await exchange(
    writer,
    reader,
    frame({
      partialArgs: [
        { jsonPath: '$.document.actions[]' },
        { jsonPath: '$.document{}' },
        { jsonPath: '${}' },
      ],
    }),
  );
  expect(complete.candidates[0].content.parts[0].functionCall.args).toEqual({
    document: { text: 'Revenue increased.', actions: [] },
  });
  const done = reader.read();
  await writer.close();
  await done;
});
