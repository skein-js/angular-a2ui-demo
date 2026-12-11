# A2UI: a guided example

This app shows the same Asha shop conversation as the other two examples, using A2UI to compose Angular Material primitives from a discoverable catalog. Start with [the shared request walkthrough](../../docs/engineering/learning-path.md) if LangGraph, Zod or the transport is new to you.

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
| [primitives](src/app/primitives)                           | Material adapters, chart rendering and Signal Forms                  |

`ShopChat` provides its services locally. A new shell gets a new session; these services do not become application-wide singletons. Inputs pass data into the cards; outputs carry user choices back to the shell. The cards never query or write the database.

## How A2UI works

The [catalog](src/app/catalog.ts) maps the shared Zod vocabulary to small app-local Angular adapters in [primitives](src/app/primitives). The model discovers schemas with `get_ui_catalog`; the system prompt does not contain a catalog dump. `render_ui` validates the composition before it is saved.

1. `A2uiResult` owns a renderer and a stable per-reply surface, using the registered custom catalog URI.
2. `createSurface` selects that catalog, `updateComponents` supplies a flat component tree, and `updateDataModel` supplies trusted datasets and initial form values.
3. Catalog definitions use A2UI’s official `ChildListSchema`, `DynamicValueSchema` and `ActionSchema`. They tell the node resolver which values are children, data bindings and events. `a2ui-definition.ts` bridges our Zod 4 schemas into A2UI’s Zod 3 runtime using its own catalog loader.
4. Fields use `@path` bindings and `onUpdate`. Form submission dispatches `shop_action`; the result validates its context and forwards it to chat.
5. Repeated status updates preserve local edits. Unmount deletes the surface; reopening the thread reconstructs it from saved messages.

The installed Angular SDK still uses `a2ui-v09-*` selectors for its components, even when processing protocol 1.0. Do not replace those selectors with guessed v1 names. This custom catalog intentionally supplies the shop’s Material controls; it does not claim to implement the optional basic catalog. See the official [catalog guidance](https://a2ui.org/concepts/catalogs/).

`GeneratedForm` uses Angular Signal Forms for values, validation, touched/disabled state and submission. Each field is a Material-backed `FormValueControl`. Chart.js renders six chart types and exposes the same values in an accessible data table. The result adapter is deferred so the complete catalog is loaded only when needed.

## Follow a read and an approval

For **November expenses**, follow `ShopChat.ask` → `ChatSession.runOperation` → `ChatConnection.send` → the [shop-a2ui graph](../expense-agent/src/a2ui-graph.ts). The tool supplies database facts, the graph saves a validated composition with its tool datasets, and [encode](../../libs/contracts/src/wire.ts) prepares the payload for this app.

For **Draft rice order**, the graph prepares a proposal and pauses at an approval interrupt. The [approval controls](src/app/chat/approval-review.ts) send only the decision, approval ID and optional revision note. The reviewed write stays on the server. **Retry save** reuses the same approval so the database can return its saved receipt instead of applying the change twice.

The [shared walkthrough](../../docs/engineering/learning-path.md) explains the nodes, state reducers, identifiers, validation boundaries and recovery path in detail.

## Styling and small components

Use Tailwind utilities in the inline template and `host` metadata. [styles.css](src/styles.css) imports Tailwind v4 and the [shared theme](../../libs/chat-ui/src/theme.css). Material controls use [shared overrides](../../libs/chat-ui/src/material-theme.css). Colors such as `text-accent`, `bg-wash` and `border-line` come from that theme; base buttons and focus outlines are defined there once.

`workspace:` applies only to tall desktop windows. `max-[640px]:` adapts the sidebar for small screens. Chart container variants respond to the result card's width. Keep class names literal so Tailwind can detect them. Use inline CSS only when it makes an otherwise awkward styling rule clearer.

Keep each component in one `.ts` file, with its template inline and `OnPush` change detection. Explain lifecycle timing and non-obvious decisions in comments; avoid comments that merely repeat the next line.

## Verify and compare

```sh
pnpm exec nx run angular-a2ui:typecheck
pnpm exec nx build angular-a2ui
pnpm check
```

Also try opening a saved thread, submitting a month filter, editing a purchase quantity, requesting a proposal revision, and using the narrow-screen Threads toggle. Use the [presenter walkthrough](../../docs/presenter.md) for the live approval/restart demonstration and the [root verification instructions](../../README.md#verify-the-workspace) for disposable database checks.

Compare [Native Angular](../angular-native/README.md), [JSON Render](../angular-json-render/README.md) and [A2UI](../angular-a2ui/README.md). The app-local chat flow is intentionally aligned; focus on the different catalog, result adapter and action path.

## Progressive responses

Gemini argument streaming is enabled by default. A short explanation and validated components appear as document fragments arrive. Forms wait for their complete action contract, and preview controls stay disabled until the saved reply arrives. The shared provider adapter handles both JSON-string and nested-object document fragments; it never executes incomplete tool arguments. See the [streaming walkthrough](../../docs/engineering/learning-path.md#following-a-streaming-response).
