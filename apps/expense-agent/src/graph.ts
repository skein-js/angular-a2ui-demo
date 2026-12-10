import { END, START, StateGraph } from '@langchain/langgraph';
import { Input, State } from './workflow/state.js';
import { startTurn } from './workflow/start.js';
import { callModel } from './workflow/model.js';
import { runTools } from './workflow/tools.js';
import { reviewChange, applyApprovedChange } from './workflow/approval.js';

/**
 * Read this file first: nodes do work; edges choose what happens next.
 * Keep node names stable because saved checkpoints refer to them.
 * Skein supplies the production checkpointer; tests can compile with MemorySaver.
 */
export const graph = new StateGraph({ state: State, input: Input })
  .addNode('start', startTurn)
  .addNode('model', callModel)
  .addNode('tools', runTools)
  .addNode('approval', reviewChange)
  .addNode('apply', applyApprovedChange)
  .addEdge(START, 'start')
  .addConditionalEdges('start', (state) => (state.finished ? END : 'model'), [
    END,
    'model',
  ])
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
