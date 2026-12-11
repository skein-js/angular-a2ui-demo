# Engineering handbook

For an explained code walkthrough, read [Follow one request](learning-path.md), then the app-specific guides linked from the root README.

## Workspace

- `apps/expense-agent` owns the three LangGraph entry points, tools, database writes, and structured replies. Skein hosts the graph and serves the Agent Protocol.
- Each Angular app owns its components, services, directives, and catalog under `src/app`. Its `chat/` folder contains the shell, history service, and shortcut prompts, and its `cards/` folder contains the result views. Each app can be read and edited on its own. `libs/contracts` owns the Zod contracts. `libs/chat-ui` contains the plain Skein transport helpers and theme stylesheet.
- Use Nx targets from the workspace root. Angular uses Rspack and strict template checks. Components use standalone OnPush and one TypeScript file per component, with the template inline. Prefer Tailwind v4 utilities for layout and component styling; use inline styles only when they improve clarity. [The shared theme](../../libs/chat-ui/src/theme.css) owns semantic color tokens, base controls and the tall-desktop `workspace:` variant. Each app imports Tailwind with its own source directory, and the root `.postcssrc.json` configures the Rspack PostCSS pipeline.

The native app provides `NativeUi` once per app instance. The shared Zod union validates each native reply’s component name and matching inputs before the service looks it up in the catalog. The graph includes that union as JSON Schema in Gemini’s system instructions. Shop tools supply the displayed values. The [native chart](../../apps/angular-native/src/app/cards/expense-chart.ts) owns its category selection and output. The outlet host publishes that output through `NativeUi`. The private `BehaviorSubject` starts at `null`. Each `events$` subscription skips the cached value so a new listener cannot repeat an earlier action. The root component forwards fresh events to chat.

JSON Render and A2UI have separate graphs (`shop-json-render` and `shop-a2ui`) with shared composition nodes, shop tools and approval handling. Their models discover the primitive vocabulary and selected Zod-derived property schemas through `get_ui_catalog`, then call `render_ui`. Keep catalog schemas out of these system prompts. The native `shop` graph remains the fixed-card teaching baseline.

[Primitive schemas](../../libs/contracts/src/ui-primitives.ts) own the vocabulary and `.describe()` guidance. [Composition validation](../../apps/expense-agent/src/composition/validation.ts) checks the tree, data references, field ownership and allowed actions. Saved layouts contain dataset IDs; the server attaches successful tool results and native protocol bindings. JSON Render uses `$state` and `$bindState`. A2UI uses a versioned custom catalog, official child/action/dynamic-value schemas, stable per-reply surfaces, `@path` bindings and explicit surface disposal. Its Zod 3 compatibility boundary stays in `a2ui-definition.ts`; the rest of the app uses Zod 4.

The composable apps keep one Angular Material adapter per primitive under `primitives/`. Signal Forms owns editable values, validation, disabled state and submission. Before display, the server checks action parameters against the existing tool or proposal schema. On submission it repeats value validation and resolves the action against the current saved reply; failed operations retain valid edits for retry. Read actions execute a named tool; proposal actions enter the existing approval interrupt. Historical controls are disabled. Chart.js supports bar, line, area, pie, doughnut and scatter, with an accessible data table. Defer each renderer until a reply needs it; keep the initial bundle budgets intact.

## Readability and teaching

Keep files focused on one concept and functions named for their job. Authored TypeScript files should stay below 300 nonblank, noncomment lines; inline templates count. Put deterministic rules in pure functions and validate external values with Zod before using them. Infer contract types from schemas and narrow discriminated unions instead of casting.

Comments should explain intent, lifecycle timing, trust boundaries and recovery decisions. Keep the three renderer READMEs aligned in structure and explain renderer-specific differences there. The shared learning path owns the end-to-end graph explanation.

`graph.ts`, `json-render-graph.ts` and `a2ui-graph.ts` are the explicit workflow entry points. `workflow/` contains the node functions, saved state and reply presentation. `changes/` groups each shop operation's review and write code; `approval.ts` owns the transaction and receipt recovery. Keep existing graph node names and checkpoint fields compatible when refactoring.

Each app's `ChatSession` coordinates conversation state, `ChatConnection` owns SDK I/O, and `ThreadLocation` owns URL/local-storage selection. Their app-local ownership keeps each example understandable on its own. Shared checkpoint parsing and retry/polling rules live in `libs/chat-ui`; avoid duplicating those transport semantics.

## Runtime and data

Angular connects directly to Skein with `injectStream`. Skein queues turns in Redis, streams progress, and saves checkpoints in PostgreSQL. Angular reads the reply and tool trace from the saved thread and prepares each renderer’s payload. A thread ID identifies the whole conversation. A reply ID identifies one message. A2UI derives its surface ID from the reply ID.

[`ShopChat`](../../apps/angular-native/src/app/chat/chat.ts) restores a URL thread before trying the last thread saved in this browser. A text message, card click or generated form submission sends a turn to that thread. History is filtered by graph ID; a thread must be reopened in its original app. New chat clears the current selection, and the SDK creates a thread on the first send. [`ThreadHistory`](../../apps/angular-native/src/app/chat/thread-history.ts) requests a page of summaries from Skein. It skips empty threads and threads marked `sidebar_hidden`, which is used for rehearsals.

The LangGraph workflow calls Gemini and the shop tools. If a tool prepares a change, `interrupt` pauses for Asha. `stream.respond` sends her decision. The graph checks the approval ID and reads the reviewed change from its checkpoint. A separate node applies it in one transaction and saves a receipt keyed by approval ID. If the save result is uncertain, **Retry save** resumes the same approval and checks for its receipt before writing. If the underlying record changed, Asha needs a fresh proposal.

The `shop` PostgreSQL database is initialized by the ordered SQL files in `database`. The read tools use parameterized queries as `shop_reader`. Model-written queries use only `shop_sql`, which has SELECT on the approved reporting views. Check the parsed query, run it read-only with a timeout, and cap the returned rows. Only approved actions use `shop_writer`. Admin and runtime credentials stay server-side.

The server binds to loopback for the local workshop. The Skein auth hook allows the three Angular origins to create and list shop threads, read saved state, stream updates, and submit shop commands. The demo uses a single synthetic shop and a shared local identity. The example passwords apply to the local Docker services.

## Contribution and checks

Keep changes scoped to their owner. Separate pure validation and calculations from I/O. Keep Angular components stand-alone with inline templates and use inputs and outputs for app-owned component contracts. Extend a report view or named tool before expanding the SQL grammar. Use short comments to explain lifecycle timing, trust boundaries, and recovery decisions.

Run `pnpm check` for lint, type checks, unit tests, and builds. The repository has backend unit tests for query restrictions and integration tests for database grants, ledger figures and writes. Run the integration checks in a disposable Compose project using the [quickstart commands](../../README.md#verify-the-workspace). CI runs the same checks without Vertex credentials. Before presenting, rehearse the chart action, draft, and approval in Chrome with live Vertex using the [presenter walkthrough](../presenter.md).

## Streaming composed replies

The two composition graphs consume model chunks and publish preview snapshots on Skein’s custom stream. Public explanation text can appear before the document is complete. As partial documents arrive, `partial-layout.ts` projects a connected tree of valid components, omitting children that have not arrived yet. Each projected layout passes the same server validation as the final reply. Forms and their controls wait for the complete action contract; preview actions stay disabled. A stable preview ID lets A2UI update its existing surface. The saved checkpoint replaces the temporary preview when the run settles, and previews clear on a new request or navigation.

Both composition graphs enable Gemini function-argument streaming by default. `workflow/gemini-stream.ts` uses LangChain’s public API-handler extension to set `streamFunctionCallArguments` and use `VALIDATED` tool mode (which still permits plain text), parse SSE with `eventsource-parser`, and normalize Vertex `partialArgs`. `gemini-arguments.ts` reconstructs scalar values, continued strings, and array entries (including Vertex’s array-end markers). Only `render_ui.document` fragments enter the preview validator; tools receive complete arguments only. Authentication, retries, ordinary text, usage metadata and completed tool-call history remain with LangChain. The native fixed-card graph keeps its original provider path. Use a Gemini model that supports function-argument streaming; the default model is supported. This retains the tool-document transport rather than JSON Render’s optional SpecStream JSONL transport.

Visual replies include a concise evidence-based explanation above the generated UI. Shop Pulse shows current workflow events above the composer; the composer credits skein-js.

## Conversation management

Each sidebar uses Angular CDK Menu for its three-dot actions and native dialogs for rename and delete confirmation. `ThreadHistory` calls Skein’s SDK `threads.update` and `threads.delete`; the backend allows only the expected metadata fields. Custom titles are stored in `metadata.title` and projected by thread search. The PostgreSQL driver replaces metadata, so rename preserves the graph ID and sidebar visibility. Deleting the active conversation returns to a new chat; shop records are unaffected. The sidebar loads through Angular defer to keep the initial bundle within its budget.
