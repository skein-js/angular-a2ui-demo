# Follow one request through the code

This demo teaches three ways to build an agent response in Angular. Start with the native example, then compare JSON Render and A2UI. The graphs share the database, tools and approval workflow. The native graph selects fixed cards; the other two graphs compose primitives.

## The pieces and their jobs

| Piece              | What it owns                                          | Start reading                                                               |
| ------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------- |
| Angular chat shell | Input, buttons and layout                             | [Native chat](../../apps/angular-native/src/app/chat/chat.ts)               |
| Chat session       | The selected conversation, loading, errors and retry  | [ChatSession](../../apps/angular-native/src/app/chat/chat-session.ts)       |
| SDK connection     | Submit, resume, progress events and checkpoint reads  | [ChatConnection](../../apps/angular-native/src/app/chat/chat-connection.ts) |
| Transport helpers  | Validate saved messages and wait for an accepted turn | [shop-stream.ts](../../libs/chat-ui/src/shop-stream.ts)                     |
| LangGraph workflow | Decide which step runs next                           | [graph.ts](../../apps/expense-agent/src/graph.ts)                           |
| Shop tools         | Read database facts and prepare proposed changes      | [tools.ts](../../apps/expense-agent/src/tools.ts)                           |
| Contracts          | The allowed requests, replies, actions and proposals  | [shop.ts](../../libs/contracts/src/shop.ts)                                 |
| Renderer encoding  | Turn one saved reply into each renderer's payload     | [wire.ts](../../libs/contracts/src/wire.ts)                                 |

The three apps keep their own components and Angular services so each example can be read on its own. Repeated transport rules belong in `libs/chat-ui`; business rules and writes belong in `apps/expense-agent`. DRY here means one owner for a rule, while keeping the teaching examples easy to compare.

## Lesson 1: the native “November expenses” response

1. `ShopChat.ask` trims the prompt and constructs a `ChatRequest`. The `renderer` selects a presentation format; `requestId` identifies this turn.
2. `ChatSession.runOperation` marks the UI busy. `ChatConnection.send` calls the Angular SDK's `stream.submit` with the selected thread ID.
3. Skein queues the turn and runs `graph`. `startTurn` parses the external request with Zod and adds a `HumanMessage` to the conversation.
4. `callModel` sends the system instructions and conversation to Gemini. Gemini can request a tool; it does not supply the chart's financial values.
5. `runTools` executes `monthly_expenses`. `monthlyExpenses` reads PostgreSQL totals, validates the rows, and calculates each category's share.
6. The model requests `show_result` with `view: 'chart'` and `source: 'monthly_expenses'`. `presentResult` finds that tool's evidence and validates it against the breakdown schema.
7. `finishReply`/the tool step attach the structured reply to an `AIMessage`. Skein saves the graph state in a checkpoint.
8. The browser reads that checkpoint. `readThread` filters out internal tool messages and calls `encode` for visible attachments. The selected renderer displays its local Angular cards.

Open **Inspect messages** while teaching. Compare the request, tool result and renderer payload: they are different representations serving different jobs.

A chart category click takes the same route as a typed message. Its payload includes the reply ID, month and category. `startTurn` checks that it refers to the current chart, preventing an old card from silently triggering an unrelated follow-up.

## Lesson 1b: compose a chart and form

Follow [json-render-graph.ts](../../apps/expense-agent/src/json-render-graph.ts) or [a2ui-graph.ts](../../apps/expense-agent/src/a2ui-graph.ts). Both make the same node sequence explicit and reuse `composition/` for orchestration.

1. The model calls shop read tools, such as `sales_trend`, and receives stable dataset IDs with their exact rows.
2. It calls `get_ui_catalog` with an empty list for the vocabulary, then selected component names for property schemas. Descriptions come from `.describe()` on the canonical Zod definitions. A2UI discovery includes the node identity and child references.
3. It calls `render_ui` with a JSON document. The string argument accommodates Gemini’s function-calling transport for arbitrary element keys; the backend parses it as JSON and validates it with Zod.
4. `validateComposition` checks tree ownership, primitive props, numeric chart series, dataset references, and saved actions. One repair is allowed before a clear text fallback.
5. `compositionWire` supplies native bindings: `$state`/`$bindState` for JSON Render, or `createSurface`, `updateComponents` and `updateDataModel` with `@path` for A2UI. The model does not duplicate financial rows in its layout.
6. A generated Form creates an Angular Signal Form from saved field definitions. Material controls update both the form and the renderer’s data state. Submission sends only reply ID, action ID and editable values.
7. `startCompositionTurn` resolves that action from the saved reply, rejects stale actions and revalidates submitted fields. A query executes its named read tool; a proposal calls `prepareChange` and enters the existing approval interrupt. The model never rewrites submitted proposal values.

Surface state is scoped to its reply and cleaned up on unmount. Polling and disabled-state changes do not reinitialize typed fields. Reload restores saved initial values; unsent edits are local. Old forms remain visible with disabled controls.

See the official [JSON Render catalog](https://json-render.dev/docs/catalog), [data binding](https://json-render.dev/docs/data-binding), and [A2UI catalog and binding guidance](https://a2ui.org/concepts/catalogs/). This demo uses a custom Material catalog, not the optional A2UI basic catalog. The supported catalog is fixed by the graph/app pairing; dynamic catalog negotiation is outside this local example.

## Lesson 2: draft, review, approve

A write requires a different path:

1. Gemini requests `propose_change` after reading the relevant records.
2. `prepareChange` reads the current record and creates a `PendingChange`: the proposal, display text, approval ID and serialized observed evidence. It does not write the purchase order.
3. The `approval` node calls `interrupt` with the review text. The graph pauses; the pending proposal stays in its checkpoint.
4. Asha selects Approve, Reject or Request changes. The browser sends a decision and approval ID through `stream.respond`. The SDK also needs the separate interrupt ID to resume the correct pause.
5. `reviewChange` validates the decision. Approval allows the `apply` node to run; rejection finishes; revision sends the model a new instruction and requires a fresh proposal.
6. `commitChange` checks for an existing receipt, compares the current record with the reviewed evidence, applies the change and saves its receipt in one transaction.

If the record changed during review, the old proposal is rejected. If the save result is uncertain, the graph offers **Retry save** using the same approval ID. The receipt lookup makes that retry safe even if the first transaction committed before the connection failed.

## Reading the LangGraph code

A **node** is a function that reads state and returns a partial update. An **edge** chooses the next node. A **checkpoint** saves the conversation's execution state so it can continue later.

Read [graph.ts](../../apps/expense-agent/src/graph.ts) first, then [workflow/state.ts](../../apps/expense-agent/src/workflow/state.ts), and follow each imported node:

| Node       | Responsibility                                       | Next step                               |
| ---------- | ---------------------------------------------------- | --------------------------------------- |
| `start`    | Validate a new turn and reject stale chart actions   | `model` or end                          |
| `model`    | Ask Gemini for an answer or tool calls               | `tools` or end                          |
| `tools`    | Execute reads, present evidence, or prepare a change | `model`, `approval`, or end             |
| `approval` | Pause and validate Asha's decision                   | `apply`, `model`, another pause, or end |
| `apply`    | Commit or recover the approved change                | end or another approval pause           |

`MessagesAnnotation` supplies LangGraph's message reducer, so node messages extend the conversation. The trace reducer replaces the trace when a node supplies one. Composition text follow-ups retain earlier datasets so a request such as “chart those figures” can reuse their source IDs; native turns start a fresh trace. Other state fields are overwritten when a node supplies them. Nodes return updates instead of mutating the input state.

The native graph saves domain views. The composable graphs also save validated renderer layouts, actions, field definitions and tool datasets in `reply.ui`. Its existing state fields and node names are preserved so saved conversations can resume. The model loop is bounded to seven rounds. Tool failures become tool messages that the model can inspect; unavailable evidence cannot be presented as a successful chart.

Keep `interrupt` outside `try/catch`: pausing uses an internal exception. Keep database writes in the separate apply node, and keep them idempotent because a resumed workflow may repeat work. Skein supplies PostgreSQL persistence in production; the [workflow tests](../../apps/expense-agent/tests/unit/workflow.spec.ts) use real `MemorySaver` checkpoints with fake model/database boundaries.

These choices follow the official [Graph API guidance](https://docs.langchain.com/oss/javascript/langgraph/graph-api), [interrupt rules](https://docs.langchain.com/oss/javascript/langgraph/interrupts), and [persistence guidance](https://docs.langchain.com/oss/javascript/langgraph/persistence).

## TypeScript and Zod have different jobs

TypeScript checks code before it runs. It cannot prove that a model response, database row or saved checkpoint has the shape promised by a type annotation. Zod checks those values while the app runs.

The contracts define schemas first and derive types with `z.infer`. A discriminated union uses a field such as `kind` to select a variant: a purchase has a quantity and supplier; a price change has a new price. A `switch` on `kind` lets TypeScript narrow the fields available in that branch.

Use `safeParse` when invalid input is an expected UI case, such as an unknown card action. Use `parse` at boundaries where invalid data must stop the operation, such as a proposal or database row. Once validated, pass typed values to focused functions instead of adding unchecked casts.

## Understand the identifiers

| Identifier   | Identifies                                                |
| ------------ | --------------------------------------------------------- |
| Thread ID    | The whole saved conversation                              |
| Request ID   | One submitted turn, used to recognize completion on retry |
| Reply ID     | One visible response, used to reject stale card actions   |
| Approval ID  | One reviewed proposal and its database receipt            |
| Interrupt ID | The specific LangGraph pause that the SDK must resume     |
| Surface ID   | An A2UI rendering surface, derived from the reply ID      |

## Angular and Tailwind

Components use `input` for data from a parent and `output` for user actions. `signal` holds local writable state; `computed` derives values from it. `OnPush` keeps rendering tied to those reactive inputs. The session, connection, history and location services are provided by the chat shell, so they share its lifetime.

The `generation` counter in `ChatSession` is a navigation guard: work started in an old conversation may finish, but it cannot replace the newly selected conversation's state. `waitForThread` handles the gap between a queued turn being accepted and its checkpoint showing completion.

Tailwind utilities describe layout directly in the inline templates. For example, `grid gap-3` makes a grid with spacing, `bg-wash` uses the shared theme color, and `max-[640px]:grid-cols-1` switches to one column on small screens. The `workspace:` variant applies only to tall desktop windows. Container variants such as `@max-[400px]:grid-cols-1` respond to the result card's width rather than the whole browser.

[theme.css](../../libs/chat-ui/src/theme.css) defines the tokens and base controls once. Each app's stylesheet imports Tailwind v4 and scans its own `src/app` folder. Keep complete class names in templates or host metadata so Tailwind can discover them.

## Try a small teaching exercise

Start a fresh chat in each app and ask the same expense question. Compare the payloads in the inspector. In Native Angular select Stock; in the other apps ask for a category filter form and explain how its submission stays on that graph’s thread. Then draft a purchase, request a quantity revision, and explain why the revised proposal needs a new approval ID.

Run `pnpm check` after code changes. Use the [disposable database instructions](../../README.md#verify-the-workspace) for integration tests and the [presenter walkthrough](../presenter.md) for the live demo.

## Following a streaming response

Read these pieces in order:

1. `composition/model.ts` accumulates model chunks and keeps one preview ID for the model response. It publishes a custom Skein event only when public text or validated UI changes.
2. `composition/stream-preview.ts` decodes the `render_ui` arguments, validates the document, and falls back to a partial tree. Other tool arguments never become assistant response text.
3. `composition/partial-layout.ts` reads protocol-specific nodes, visits the connected tree, and converts visible nodes back into the original protocol. Missing children wait for later chunks. Forms wait for their complete action contract. The projected tree still goes through the final validator.
4. Each app’s `ChatConnection` validates stream events. `ChatSession` exposes previews while busy and clears them on settlement or navigation. `ShopMessages` places the preview after the outgoing prompt. A2UI updates the same surface while JSON Render receives an updated spec.

A parsing gap retains the last validated visual instead of unmounting it. The final saved reply replaces the preview. Both composition graphs enable argument streaming by default through `workflow/gemini-stream.ts`. That compatibility layer forwards `render_ui.document` fragments to the preview validator immediately and gives LangChain a complete function call only when Gemini finishes it. `gemini-arguments.ts` handles paths and continued values; an interrupted call fails instead of executing partial arguments. Read those two files when learning how the provider’s SSE stream becomes a validated preview.

## Following conversation controls

`ShopChat` coordinates the screen. `ShopComposer` owns the Signal Forms input and emits a prompt; it does not call the backend. `ShopThreads` displays the list. Each `ThreadActions` owns its CDK menu, rename Signal Form, and delete confirmation. `ThreadHistory` performs SDK mutations and owns loading/error state. These components stay app-local so the three renderer examples remain independently readable. The composer and sidebar load through Angular defer to preserve the initial bundle budgets.
