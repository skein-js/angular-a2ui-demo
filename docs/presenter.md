# Presenter walkthrough

Use the same November expense question and rice order across all three apps. Keep the browser at 1280×720 or wider. Start with the interaction and follow it into the source.

## Session 2 · Native Angular

1. Click **November expenses**. Use the card trace to show Gemini calling `monthly_expenses`, reading the result, and calling `show_result` in one turn. Point out Stock at 55%.
2. Open **Inspect messages**. Find `ExpenseChart` and `inputs.data`, then follow the [whole native reply union](../libs/contracts/src/shop.ts) into [the graph prompt](../apps/expense-agent/src/graph.ts) and [the renderer service](../apps/angular-native/src/app/native-ui.ts). Match the validated name to its `NgComponentOutlet` component.
3. Use the keyboard to activate **Stock**. Show the chart’s local selection and `categorySelected` output. Follow the event through `NativeUi.events$` into the [shared chat](../libs/chat-ui/src/chat.ts). Show the category, month, and reply ID in the inspector, then point out the three database rows in the next reply.
4. Submit another turn and reload the same tab while it runs. Show how the Angular SDK reconnects directly to the saved Skein thread.
5. Click **Draft rice order**. Show the [LangGraph interrupt](../apps/expense-agent/src/graph.ts) and leave the KSh 6,720 approval open.

## Session 3 · json-render

1. Open the same chart. Match the `ExpenseChart` data schema in the [catalog](../apps/angular-json-render/src/app/catalog.ts) to the Angular registry entry.
2. Find `root` and `elements` in the inspector. Trace the button’s `press` binding from the [spec](../libs/contracts/src/wire.ts) to the [Angular handler](../apps/angular-json-render/src/app/app.ts), then click **Show Stock**.
3. Draft the rice order. Choose **Request changes** and enter “Increase to 25 bags, keeping the same supplier.” The new proposal totals KSh 7,000. Approve it and read the receipt.

## Session 4 · A2UI

1. Open the chart and inspect `createSurface`, `updateComponents`, and `updateDataModel`. Match the surface ID to the Angular component that mounts it.
2. Choose **Stock**. Follow the action context from the [Angular surface](../apps/angular-a2ui/src/app/app.ts) to the next inline result and its A2UI surface.
3. Draft the rice order and wait for the approval. Stop and restart only `pnpm dev:agent`, leaving PostgreSQL and Redis up. Reload the same browser tab.
4. Approve and show the receipt. If time permits, ask the assistant to receive the purchase order by ID, approve, and check the rice availability.

## If a request fails on stage

Keep the tab open and use **Retry** after checking the backend terminal. For an authentication error, check the local Cloud project and ADC. After a backend restart, reload the same tab to recover the saved thread. **New chat** starts a fresh conversation. The seeded shop records are shared across the three apps.
