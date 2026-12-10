# Presenter walkthrough

Use the same November expense question and 24-bag rice draft in all three sessions. Keep the browser at 1280×720 or wider. Start each presenter walkthrough in a fresh chat to repeat the Stock click and choose a different outcome for the draft. Use the sidebar if you need to reopen a previous session’s conversation.

## Session 2 · Native Angular

1. Use `pnpm install --frozen-lockfile` to install the demo. Show `injectStream` from `@langchain/angular` in [Native Angular chat](../apps/angular-native/src/app/chat/chat.ts), along with the Skein URL and `shop` assistant ID.
2. Click **November expenses**. Show Gemini calling `monthly_expenses` and `show_result` in one turn. Point out Stock at 55% and find `ExpenseChart` in **Inspect messages**.
3. Define and provide [`NativeUi`](../apps/angular-native/src/app/native-ui.ts). Add the catalog and follow `resolve()` from the [Zod reply union](../libs/contracts/src/shop.ts) to the Angular class and its inputs.
4. Define the private `BehaviorSubject` and the public `events$` stream. Show why the stream skips the current value on subscription, then read the validation in `publish()`.
5. Inject `NativeUi` in the [card host](../apps/angular-native/src/app/native-result.ts). Use `NgComponentOutlet` to mount the validated component with its inputs.
6. Use the keyboard to activate **Stock**. Follow the chart output through the host’s `publish()` call, then the [root subscription](../apps/angular-native/src/app/app.ts) to `requestCategory`. Point out the category, month, and reply ID in the inspector and the three rows in the reply.
7. Submit another turn and reload the same tab while it runs. Show how the app restores the saved Skein thread.
8. Click **Draft rice order**. Show the [LangGraph interrupt](../apps/expense-agent/src/graph.ts) and leave the KSh 6,720 approval open.

## Session 3 · json-render

1. Open a fresh JSON Render chat and ask for November daily sales as a revenue/gross-profit line chart and table. Show `shop-json-render`, `get_ui_catalog`, `render_ui`, dataset references and the flat `root`/`elements` tree in the inspector.
2. Match `Chart`, `Card` and `Table` in the catalog to their app-local adapters. Explain `$state` data bindings.
3. Ask for a rice purchase form from East Market Wholesale with quantity initially 24. Edit it to 25 and submit. Follow Signal Forms validation and `$bindState` to the saved action, then the KSh 7,000 approval.
4. Request changes or approve. Show that the write uses the same backend approval/receipt path as Native Angular.

## Session 4 · A2UI

1. Open a fresh A2UI chat and ask for November actual expenses against budgets as a grouped bar chart, a table and a month filter. Show `shop-a2ui` and catalog discovery.
2. Inspect `createSurface`, `updateComponents` and `updateDataModel`. Match the catalog URI and stable surface ID to `A2uiResult`. Follow child references, `@path` bindings and `shop_action` event context.
3. Change the month to October and submit. Confirm a new read and disable the historical form. Reload to demonstrate surface reconstruction.
4. Ask for the editable rice purchase form. Submit 24 bags, restart only `pnpm dev:agent`, then reload the pending proposal and approve it. Check the KSh 6,720 receipt.

## If a request fails on stage

Keep the tab open and use **Retry** after checking the backend terminal. For an authentication error, check the local Cloud project and ADC. After a backend restart, reload the same tab to recover the saved thread. **New chat** clears the view until you send a message. Each sidebar lists threads from its own graph. They share the seeded shop records.
