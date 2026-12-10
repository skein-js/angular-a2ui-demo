# Engineering handbook

## Workspace

- `apps/expense-agent` owns the LangGraph graph, tools, database writes, and structured replies. Skein hosts the graph and serves the Agent Protocol.
- The three Angular apps own their renderer wiring. `libs/chat-ui` owns the shared chat and result components. `libs/contracts` defines the Zod contracts.
- Use Nx targets from the workspace root. Angular uses Rspack and strict template checks. Shared UI uses standalone OnPush components with inline templates. [The shared theme](../../libs/chat-ui/src/theme.css) owns the colors and shell layout. Keep each renderer’s catalog and action wiring in its app.

The native app provides `NativeUi` once per app instance. The shared Zod union validates each native reply’s component name and matching inputs before the service looks it up in the catalog. The graph includes that union as JSON Schema in Gemini’s system instructions. Shop tools supply the displayed values. The outlet host publishes component outputs through `NativeUi`. The private `BehaviorSubject` starts at `null`. Each `events$` subscription skips the cached value so a new listener cannot repeat an earlier action. The root component forwards fresh events to chat. UI state lives in the chart.

JSON Render uses a catalog for input schemas, a registry for Angular adapters, and a spec for layout and event bindings. A2UI uses `createSurface`, `updateComponents`, and `updateDataModel` with the same surface ID before routing validated actions back to chat. Both reuse the native result components.

## Runtime and data

Angular connects directly to Skein with `injectStream`. Skein queues turns in Redis, streams progress, and saves checkpoints in PostgreSQL. Angular reads the reply and tool trace from the saved thread and prepares each renderer’s payload. A thread ID identifies the whole conversation. A reply ID identifies one message. A2UI derives its surface ID from the reply ID.

[`ShopChat`](../../libs/chat-ui/src/chat.ts) restores a URL thread before trying the last thread saved in this browser. A text message or card click sends a turn to that thread. New chat clears the current selection, and the SDK creates a thread on the first send. [`ThreadHistory`](../../libs/chat-ui/src/thread-history.ts) requests a page of summaries from Skein. It skips empty threads and threads marked `sidebar_hidden`, which is used for rehearsals.

The LangGraph workflow calls Gemini and the shop tools. If a tool prepares a change, `interrupt` pauses for Asha. `stream.respond` sends her decision. The graph checks the approval ID and reads the reviewed change from its checkpoint. A separate node applies it in one transaction and saves a receipt keyed by approval ID.

The `shop` PostgreSQL database is initialized by the ordered SQL files in `database`. The read tools use parameterized queries as `shop_reader`. Model-written queries use only `shop_sql`, which has SELECT on the approved reporting views. Check the parsed query, run it read-only with a timeout, and cap the returned rows. Only approved actions use `shop_writer`. Admin and runtime credentials stay server-side.

The server binds to loopback for the local workshop. The Skein auth hook allows the three Angular origins to create and list shop threads, read saved state, stream updates, and submit shop commands. The demo uses a single synthetic shop and a shared local identity. The example passwords apply to the local Docker services.

## Contribution and checks

Keep changes scoped to their owner. Separate pure validation and calculations from I/O. Keep Angular components stand-alone with inline templates and use inputs and outputs for app-owned component contracts. Extend a report view or named tool before expanding the SQL grammar. Use short comments to explain lifecycle timing, trust boundaries, and recovery decisions.

Run `pnpm check` for lint, type checks, unit tests, and builds. The repository has backend unit tests for query restrictions and integration tests for database grants, ledger figures and writes. Run the integration checks in a disposable Compose project using the [quickstart commands](../../README.md#verify-the-workspace). CI runs the same checks without Vertex credentials. Before presenting, rehearse the chart action, draft, and approval in Chrome with live Vertex using the [presenter walkthrough](../presenter.md).
