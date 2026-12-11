import { AIMessage, HumanMessage, ToolMessage } from '@langchain/core/messages';
import { chatRequest } from '../../../../libs/contracts/src/shop.js';
import { withSubmittedValues } from '../../../../libs/contracts/src/form-values.js';
import { createReply, replyMessage } from '../workflow/replies.js';
import { startTurn } from '../workflow/start.js';
import type { ShopState } from '../workflow/state.js';
import { runSavedAction } from './operations.js';
import { datasetsFromTrace } from './datasets.js';

/** Actions resolve against the saved reply. Browsers submit values, never replacement operations. */
export async function startCompositionTurn(
  state: ShopState,
  renderer: 'json-render' | 'a2ui',
): Promise<Partial<ShopState>> {
  const request = chatRequest.parse(state.request);
  if (request.renderer !== renderer)
    throw new Error('This request belongs to a different renderer.');
  // A follow-up such as “chart those figures” still needs the previous dataset IDs.
  if (request.turn.kind !== 'ui-action')
    return { ...startTurn(state), trace: state.trace, uiRepairs: 0 };
  const initial = {
    trace: [],
    pending: null,
    approved: false,
    retryApproval: false,
    rounds: 0,
    uiRepairs: 0,
    finished: false,
  };
  const { replyId, actionId, values } = request.turn.detail;
  const ui = state.reply?.ui;
  const action = ui?.actions.find((entry) => entry.id === actionId);
  if (state.reply?.id !== replyId || ui?.renderer !== renderer || !action) {
    const response = createReply(
      'That form or action is out of date. Ask for it again.',
    );
    return {
      ...initial,
      reply: response,
      messages: [replyMessage(response)],
      finished: true,
    };
  }
  const message = new HumanMessage(
    action.label +
      (Object.keys(values).length ? ': ' + JSON.stringify(values) : ''),
  );
  try {
    const result = await runSavedAction(
      action,
      ui.fields[actionId] ?? [],
      values,
    );
    const evidence = result.trace
      ? [
          new AIMessage({
            content: '',
            tool_calls: [
              { id: 'saved_action', name: action.name, args: action.params },
            ],
          }),
          new ToolMessage({
            tool_call_id: 'saved_action',
            name: action.name,
            content: JSON.stringify({
              datasets: datasetsFromTrace(result.trace),
            }),
          }),
        ]
      : [];
    return {
      ...initial,
      ...result,
      messages: [message, ...evidence, ...(result.messages ?? [])],
    };
  } catch (error) {
    const response = {
      ...createReply(
        error instanceof Error
          ? error.message
          : 'Please check the form and retry.',
      ),
      view: state.reply?.view ?? null,
      ui: {
        ...ui,
        fields: {
          ...ui.fields,
          [actionId]: withSubmittedValues(ui.fields[actionId] ?? [], values),
        },
      },
    };
    return {
      ...initial,
      reply: response,
      messages: [message, replyMessage(response)],
      finished: true,
    };
  }
}
