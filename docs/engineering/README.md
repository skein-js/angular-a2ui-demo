# Engineering handbook

## Workspace

- `apps/expense-agent` owns the LangGraph graph, tools, database writes, and structured replies. Skein hosts the graph and serves the Agent Protocol.
- The three Angular apps own their renderer wiring. `libs/chat-ui` owns the shared chat and result components. `libs/contracts` defines the Zod contracts.
- Use Nx targets from the workspace root. Angular uses Rspack and strict template checks. Shared UI uses the same stand-alone components and stylesheet in each app.

The native app provides `NativeUi` once per app instance. The shared Zod union validates each native reply’s component name and matching inputs before the service looks it up in the catalog. The graph includes that union as JSON Schema in Gemini’s system instructions. Shop tools supply the displayed values. The outlet host publishes component outputs through `NativeUi`. The private `BehaviorSubject` starts at `null`. Each `events$` subscription skips the cached value so a new listener cannot repeat an earlier action. The root component forwards fresh events to chat. UI state lives in the chart.

## Runtime and data

Angular connects directly to Skein with `injectStream`. Skein queues turns in Redis, streams progress, and saves checkpoints in PostgreSQL. Angular reads the reply and tool trace from the saved thread and prepares each renderer’s payload.

The LangGraph workflow calls Gemini and the shop tools. If a tool prepares a change, `interrupt` pauses for Asha. `stream.respond` sends her decision. The graph checks the approval ID and reads the reviewed change from its checkpoint. A separate node applies it in one transaction and saves a receipt keyed by approval ID.

The `shop` PostgreSQL database is initialized by the ordered SQL files in `database`. The read tools use parameterized queries as `shop_reader`. Model-written queries use only `shop_sql`, which has SELECT on the approved reporting views. Check the parsed query, run it read-only with a timeout, and cap the returned rows. Only approved actions use `shop_writer`. Admin and runtime credentials stay server-side.

The server binds to loopback for the local workshop. The Skein auth hook allows the local Angular origins to read threads, stream updates, and start or resume shop runs. The example passwords are only for the local Docker services.

## Contribution and checks

Keep changes scoped to their owner. Separate pure validation and calculations from I/O. Keep Angular components stand-alone with inline templates and use inputs and outputs for app-owned component contracts. Extend a report view or named tool before expanding the SQL grammar.

Run `pnpm check` for lint, type checks, unit tests, and builds. With local containers running, `pnpm test:integration` checks database grants, ledger figures and writes. CI performs those checks without Vertex credentials. Rehearse renderer actions and approval in Chrome with live Vertex before each session. The [quickstart](../../README.md) lists commands and prerequisites.
