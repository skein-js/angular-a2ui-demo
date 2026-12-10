import type { StructuredToolInterface } from '@langchain/core/tools';
import {
  proposal,
  type TraceRecord,
} from '../../../../libs/contracts/src/shop.js';
import {
  readToolName,
  type UiAction,
} from '../../../../libs/contracts/src/composition.js';
import { validateFormValues } from '../../../../libs/contracts/src/form-values.js';
import type {
  FieldValue,
  FormFieldDefinition,
} from '../../../../libs/contracts/src/ui-primitives.js';
import { prepareChange } from '../approval.js';
import { readTools } from '../tools.js';
import { createReply, replyMessage } from '../workflow/replies.js';
import type { ShopState } from '../workflow/state.js';

const readableTools: readonly StructuredToolInterface[] = readTools;

export async function readShopTool(name: string, params: unknown) {
  const selected = readableTools.find((entry) => entry.name === name);
  if (!selected) throw new Error('Unknown shop read tool.');
  // Parse again at the I/O boundary, including requests originating from a generated form.
  return selected.invoke(params);
}

export async function proposeShopChange(
  params: unknown,
): Promise<Partial<ShopState>> {
  const pending = await prepareChange(proposal.parse(params));
  const response = createReply('Review this change before it is applied.', {
    kind: 'approval',
    data: pending,
  });
  return { pending, reply: response, messages: [replyMessage(response)] };
}

export async function runSavedAction(
  action: UiAction,
  fields: FormFieldDefinition[],
  values: Record<string, FieldValue>,
): Promise<Partial<ShopState>> {
  const params = { ...action.params, ...validateFormValues(fields, values) };
  if (action.kind === 'proposal')
    return proposeShopChange({ expenseId: null, ...params, kind: action.name });
  readToolName.parse(action.name);
  const result = await readShopTool(action.name, params);
  const trace: TraceRecord[] = [
    { id: 'data_0', tool: action.name, request: params, result },
  ];
  return { trace };
}
