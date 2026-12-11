import {
  GenerateContentApiHandler,
  type GoogleChatApiHandlerFactory,
} from '@langchain/google';
import { EventSourceParserStream } from 'eventsource-parser/stream';
import { z } from 'zod';
import { GeminiArguments, streamedFunctionCall } from './gemini-arguments.js';

const streamingRequest = z
  .object({
    toolConfig: z
      .object({
        functionCallingConfig: z.record(z.string(), z.unknown()).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const responseChunk = z
  .object({
    candidates: z
      .array(
        z
          .object({
            content: z
              .object({
                parts: z.array(z.record(z.string(), z.unknown())).default([]),
              })
              .passthrough()
              .optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();
interface PendingCall {
  name: string;
  id?: string;
  arguments: GeminiArguments;
  part: Record<string, unknown>;
}

/** Normalize Google's partialArgs to completed calls for the installed LangChain adapter.
 * Render documents also take a preview-only path while their arguments are still arriving.
 */
export function geminiResponseStream(onDocument: (document: unknown) => void) {
  const pending = new Map<string, PendingCall>();
  const activeCallKeys = new Map<number, string>();
  return new TransformStream<{ data: string }, string>({
    transform(event, controller) {
      if (event.data === '[DONE]') {
        if (pending.size)
          throw new Error('Gemini ended with incomplete tool arguments.');
        controller.enqueue('data: [DONE]\n\n');
        return;
      }
      const response = responseChunk.parse(JSON.parse(event.data));
      for (const [candidateIndex, candidate] of (
        response.candidates ?? []
      ).entries()) {
        if (!candidate.content) continue;
        candidate.content.parts = candidate.content.parts.flatMap((part) => {
          if (!part['functionCall']) return [part];
          const call = streamedFunctionCall.parse(part['functionCall']);
          // Vertex sends the ID only on the first fragment; later fragments continue that call.
          const key = call.id
            ? `${candidateIndex}:${call.id}`
            : (activeCallKeys.get(candidateIndex) ??
              `${candidateIndex}:sequential`);
          // Providers can still return ordinary complete calls, especially for empty arguments.
          if (
            call.args &&
            !call.partialArgs &&
            !call.willContinue &&
            !pending.has(key)
          )
            return [part];
          let current = pending.get(key);
          if (!current) {
            if (!call.name)
              throw new Error('Gemini argument fragment has no function name.');
            current = {
              name: call.name,
              id: call.id,
              arguments: new GeminiArguments(),
              part: {},
            };
            pending.set(key, current);
            activeCallKeys.set(candidateIndex, key);
          } else if (call.name && call.name !== current.name) {
            throw new Error(
              'Gemini started a new tool before completing its arguments.',
            );
          }
          // Preserve provider metadata, including thought signatures, on the completed call.
          const { functionCall: ignored, ...metadata } = part;
          void ignored;
          Object.assign(current.part, metadata);
          for (const fragment of call.partialArgs ?? [])
            current.arguments.add(fragment);
          if (call.args) Object.assign(current.arguments.values, call.args);
          const document = current.arguments.values['document'];
          if (
            candidateIndex === 0 &&
            current.name === 'render_ui' &&
            document !== undefined
          )
            onDocument(document);
          if (call.willContinue) return [];
          const completedArguments = current.arguments.complete();
          pending.delete(key);
          if (activeCallKeys.get(candidateIndex) === key)
            activeCallKeys.delete(candidateIndex);
          return [
            {
              ...current.part,
              functionCall: {
                name: current.name,
                ...(current.id ? { id: current.id } : {}),
                args: completedArguments,
              },
            },
          ];
        });
      }
      controller.enqueue(`data: ${JSON.stringify(response)}\n\n`);
    },
    flush() {
      if (pending.size)
        throw new Error(
          'Gemini stream closed before its tool arguments completed.',
        );
    },
  });
}

/** Public LangChain extension point: retain its authentication, retries, text/usage parsing and history conversion. */
export function progressiveGeminiHandler(
  onDocument: (document: unknown) => void,
): GoogleChatApiHandlerFactory {
  return (params) => {
    const client = params.apiClient;
    return new GenerateContentApiHandler({
      ...params,
      apiClient: {
        hasApiKey: () => client.hasApiKey(),
        getProjectId: () => client.getProjectId(),
        async fetch(request) {
          if (!request.url.includes(':streamGenerateContent'))
            return client.fetch(request);
          const body = streamingRequest.parse(await request.clone().json());
          body.toolConfig = {
            ...body.toolConfig,
            functionCallingConfig: {
              ...body.toolConfig?.functionCallingConfig,
              // VALIDATED still permits text or tools, but enforces their parameter schemas.
              mode:
                !body.toolConfig?.functionCallingConfig?.['mode'] ||
                body.toolConfig.functionCallingConfig['mode'] === 'AUTO'
                  ? 'VALIDATED'
                  : body.toolConfig.functionCallingConfig['mode'],
              streamFunctionCallArguments: true,
            },
          };
          const response = await client.fetch(
            new Request(request, { body: JSON.stringify(body) }),
          );
          if (!response.ok || !response.body) return response;
          const stream = response.body
            .pipeThrough(new TextDecoderStream())
            .pipeThrough(new EventSourceParserStream())
            .pipeThrough(geminiResponseStream(onDocument))
            .pipeThrough(new TextEncoderStream());
          const headers = new Headers(response.headers);
          headers.delete('content-length');
          headers.delete('content-encoding');
          return new Response(stream, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        },
      },
    });
  };
}
