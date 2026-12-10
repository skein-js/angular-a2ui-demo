# A2UI: a guided example

This app shows the same Asha shop conversation as the other two examples, using A2UI to render the result cards. Start with [the shared request walkthrough](../../docs/engineering/learning-path.md) if LangGraph, Zod or the transport is new to you.

## Run this example

Complete the [workspace setup](../../README.md#run-it-locally), then run these commands from the workspace root:

```sh
pnpm start:a2ui
```

Open [localhost:4202](http://127.0.0.1:4202). Choose **New chat**, then **November expenses**. The synthetic November total is KSh 120,000 and Stock accounts for 55%. Open **Inspect messages** to compare the tool result with this renderer's payload.

To run only this frontend when the services and agent are already running:

```sh
pnpm exec nx serve angular-a2ui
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
| [a2ui-result.ts](src/app/a2ui-result.ts)                   | Turns a saved renderer payload into visible cards                    |
| [cards](src/app/cards)                                     | Ordinary Angular components for charts, tables and approvals         |

`ShopChat` provides its services locally. A new shell gets a new session; these services do not become application-wide singletons. Inputs pass data into the cards; outputs carry user choices back to the shell. The cards never query or write the database.

## How A2UI works

The payload is an ordered set of messages for a surface. A surface is a UI instance with its own component tree and data model.

1. [A2uiResult](src/app/a2ui-result.ts) derives a stable surface ID from the reply ID and processes the payload messages.
2. `createSurface` selects the catalog; `updateComponents` places a `ShopResult` at the root; `updateDataModel` writes the reply data to `/result`. All three messages use the same surface ID.
3. [ShopResult](src/app/shop-result.ts) subscribes to that data path and validates the payload with Zod. Its template chooses an ordinary local card based on `view.kind`.
4. The surface component owns the selected category. A chart click dispatches `open_category` with the reply ID, month and category.
5. [SurfaceActions](src/app/surface-actions.ts) carries the validated action to the matching result component, which forwards it to the chat shell.

Repeated updates for the same reply skip `createSurface`; destroying the result deletes its surface. The data-path subscription also has cleanup, so replacing a surface does not leave an old subscription active.

This example teaches the separation between component structure and data updates. The catalog adapter uses `zod3` because that integration expects it; the application payload and shared contracts use Zod 4. Do not replace one with the other without checking that boundary.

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
pnpm exec nx run angular-a2ui:typecheck
pnpm exec nx build angular-a2ui
pnpm check
```

Also try opening a saved thread, selecting Stock, requesting a proposal revision, and using the narrow-screen Threads toggle. Use the [presenter walkthrough](../../docs/presenter.md) for the live approval/restart demonstration and the [root verification instructions](../../README.md#verify-the-workspace) for disposable database checks.

Compare [Native Angular](../angular-native/README.md), [JSON Render](../angular-json-render/README.md) and [A2UI](../angular-a2ui/README.md). The app-local chat flow is intentionally aligned; focus on the different catalog, result adapter and action path.
