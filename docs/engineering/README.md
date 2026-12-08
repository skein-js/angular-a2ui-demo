# Engineering handbook

## Workspace

- `apps/expense-agent` owns the LangGraph graph, tools, database writes, and renderer payloads. Skein hosts the graph and the small shop HTTP API.
- The three Angular apps own their renderer wiring. `libs/chat-ui` owns the shared chat and result components. `libs/contracts` defines the Zod contracts.
- Use Nx targets from the workspace root. Angular uses Rspack and strict template checks. Shared UI uses the same stand-alone components and stylesheet in each app.

## Runtime and data

Skein JS stores runs and thread checkpoints in the `skein` PostgreSQL database and queues runs through Redis. The shared Angular chat uses the LangChain SDK’s `injectStream` to submit queued turns and follow progress over SSE. The shop API exposes the SDK’s thread-stream operations and a typed snapshot for restoring the transcript and renderer payloads. The chat resumes an interrupt with `stream.respond`, passing the persisted interrupt ID and the reviewed proposal ID. The graph resumes from its checkpoint, reads the approved proposal there, and applies it transactionally. A receipt keyed by approval ID makes duplicate application safe.

The `shop` PostgreSQL database is initialized by the ordered SQL files in `database`. The read tools use parameterized queries as `shop_reader`. Model-written queries use only `shop_sql`, which has SELECT on the approved reporting views. Check the parsed query, run it read-only with a timeout, and cap the returned rows. Only approved actions use `shop_writer`. Admin and runtime credentials stay server-side.

The HTTP service binds to loopback for a single local presenter. The browser-facing routes accept only the local Angular origins. An internal server token protects the raw Skein routes from browser requests. Use disposable data when rehearsing. The example passwords are only for the loopback Docker services.

## Contribution and checks

Keep changes scoped to their owner. Separate pure validation and calculations from I/O. Keep Angular components stand-alone with inline templates and use inputs and outputs for app-owned component contracts. Extend a report view or named tool before expanding the SQL grammar.

Run `pnpm check` for lint, type checks, unit tests, and builds. With local containers running, `pnpm test:integration` checks database grants, ledger figures and writes. CI performs those checks without Vertex credentials. Rehearse renderer actions and approval in Chrome with live Vertex before each session. The [quickstart](../../README.md) lists commands and prerequisites.
