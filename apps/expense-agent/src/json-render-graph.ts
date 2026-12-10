import { END, START, StateGraph } from '@langchain/langgraph';
import { Input, State } from './workflow/state.js';
import { startCompositionTurn } from './composition/start.js';
import { callComposer } from './composition/model.js';
import { runCompositionTools } from './composition/tools.js';
import { reviewChange, applyApprovedChange } from './workflow/approval.js';

/**
 * Read this file first: nodes do work; edges choose what happens next.
 * Keep node names stable because saved checkpoints refer to them.
 * Skein supplies the production checkpointer; tests can compile with MemorySaver.
 */
export const graph = new StateGraph({ state: State, input: Input })
  .addNode('start', (state) => startCompositionTurn(state, 'json-render'))
  .addNode('model', (state) => callComposer(state, 'json-render'))
  .addNode('tools', (state) => runCompositionTools(state, 'json-render'))
  .addNode('approval', reviewChange)
  .addNode('apply', applyApprovedChange)
  .addEdge(START, 'start')
  .addConditionalEdges(
    'start',
    (state) => (state.pending ? 'approval' : state.finished ? END : 'model'),
    ['approval', END, 'model'],
  )
  .addConditionalEdges('model', (state) => (state.finished ? END : 'tools'), [
    END,
    'tools',
  ])
  .addConditionalEdges(
    'tools',
    (state) => (state.pending ? 'approval' : state.finished ? END : 'model'),
    ['approval', END, 'model'],
  )
  .addConditionalEdges(
    'approval',
    (state) =>
      state.approved
        ? 'apply'
        : state.retryApproval
          ? 'approval'
          : state.finished
            ? END
            : 'model',
    ['apply', 'approval', END, 'model'],
  )
  .addConditionalEdges(
    'apply',
    (state) => (state.retryApproval ? 'approval' : END),
    ['approval', END],
  )
  .compile();
