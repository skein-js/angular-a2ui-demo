# JSON Render: a guided example

This app shows the same Asha shop conversation as the other two examples, using JSON Render to render the result cards. Start with [the shared request walkthrough](../../docs/engineering/learning-path.md) if LangGraph, Zod or the transport is new to you.

## Run this example

Complete the [workspace setup](../../README.md#run-it-locally), then run these commands from the workspace root:

```sh
pnpm start:json-render
```

Open [localhost:4201](http://127.0.0.1:4201). Choose **New chat**, then **November expenses**. The synthetic November total is KSh 120,000 and Stock accounts for 55%. Open **Inspect messages** to compare the tool result with this renderer's payload.

To run only this frontend when the services and agent are already running:

```sh
pnpm exec nx serve angular-json-render
```

## Read the source in this order

| File                                                       | What to notice                                                       |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| [app.ts](src/app/app.ts)                                   | Connects the chat shell to this renderer's result template           |
| [chat/chat.ts](src/app/chat/chat.ts)                       | Converts text, category clicks and decisions into chat operations    |
| [chat/chat-session.ts](src/app/chat/chat-session.ts)       | Owns the conversation lifecycle, errors, navigation and retry        |
| [chat/chat-connection.ts](src/app/chat/chat-connection.ts) | Keeps the SDK submit/resume/read calls in one place                  |
| [chat/thread-location.ts](src/app/chat/thread-location.ts) | Validates URL thread IDs and remembers the last chat in this browser |
| [catalog.ts](src/app/catalog.ts)                           | Defines the local renderer catalog                                   |
| [json-result.ts](src/app/json-result.ts)                   | Turns a saved renderer payload into visible cards                    |
| [cards](src/app/cards)                                     | Ordinary Angular components for charts, tables and approvals         |

`ShopChat` provides its services locally. A new shell gets a new session; these services do not become application-wide singletons. Inputs pass data into the cards; outputs carry user choices back to the shell. The cards never query or write the database.

## How JSON Render works

The payload is a specification: a root element, an element map, props and event bindings. Here the root is `Stack`; the result is a chart, table or approval, with category buttons alongside an interactive chart.

1. [catalog.ts](src/app/catalog.ts) declares the allowed component names, Zod prop schemas and actions. Its registry maps those names to local Angular adapters.
2. [JsonResult](src/app/json-result.ts) gives the specification and registry to the renderer with strict validation, then forwards named actions to the chat shell.
3. Adapters in [elements](src/app/elements) read props from `injectRenderContext`, validate card data and pass it to the ordinary components in [cards](src/app/cards).
4. [CategoryButton](src/app/elements/category-button.ts) emits `press`. The specification binds that event to `open_category` with the reply ID, month and category.
5. The result component emits the selection to the chat shell, which validates it with `categoryAction` before submitting another turn.

The chart is read-only in this example; category buttons demonstrate declarative event bindings in the specification. Compare this with native Angular, where the chart itself emits an Angular output.

The catalog describes what is allowed; the registry supplies implementations; the spec describes one particular layout. Keeping those roles distinct is the main lesson.

## Follow a read and an approval

For **November expenses**, follow `ShopChat.ask` → `ChatSession.runOperation` → `ChatConnection.send` → the shared [graph](../expense-agent/src/graph.ts). The tool supplies database facts, the graph saves a renderer-independent reply, and [encode](../../libs/contracts/src/wire.ts) prepares the payload for this app.

For **Draft rice order**, the graph prepares a proposal and pauses at an approval interrupt. The [approval controls](src/app/chat/approval-review.ts) send only the decision, approval ID and optional revision note. The reviewed write stays on the server. **Retry save** reuses the same approval so the database can return its saved receipt instead of applying the change twice.

The [shared walkthrough](../../docs/engineering/learning-path.md) explains the nodes, state reducers, identifiers, validation boundaries and recovery path in detail.

## Styling and small components

Use Tailwind utilities in the inline template and `host` metadata. [styles.css](src/styles.css) imports Tailwind v4 and the [shared theme](../../libs/chat-ui/src/theme.css). Colors such as `text-accent`, `bg-wash` and `border-line` come from that theme; base buttons and focus outlines are defined there once.

`workspace:` applies only to tall desktop windows. `max-[640px]:` adapts the sidebar for small screens. Chart container variants respond to the result card's width. Keep class names literal so Tailwind can detect them. Use inline CSS only when it makes an otherwise awkward styling rule clearer.

Keep each component in one `.ts` file, with its template inline and `OnPush` change detection. Explain lifecycle timing and non-obvious decisions in comments; avoid comments that merely repeat the next line.

## Verify and compare

```sh
pnpm exec nx run angular-json-render:typecheck
pnpm exec nx build angular-json-render
pnpm check
```

Also try opening a saved thread, selecting Stock, requesting a proposal revision, and using the narrow-screen Threads toggle. Use the [presenter walkthrough](../../docs/presenter.md) for the live approval/restart demonstration and the [root verification instructions](../../README.md#verify-the-workspace) for disposable database checks.

Compare [Native Angular](../angular-native/README.md), [JSON Render](../angular-json-render/README.md) and [A2UI](../angular-a2ui/README.md). The app-local chat flow is intentionally aligned; focus on the different catalog, result adapter and action path.
