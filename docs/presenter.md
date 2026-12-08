# Presenter walkthrough

Use the same November expense question and rice order across all three apps. Keep the browser at 1280×720 or wider. Start with the interaction and follow it into the source.

## Session 2 · Native Angular

1. Click **November expenses**. Point out that the largest category is Stock at 55%.
2. Open **Inspect messages**. Find `ExpenseChart` and `inputs.data`, then follow the [component registry and inputs](../apps/angular-native/src/app/native-result.ts) into `NgComponentOutlet`.
3. Use the keyboard to activate **Stock**. Follow the `categorySelected` subscription on the rendered chart back into chat and point out the three database rows.
4. Click **Draft rice order**. Leave the approval open with the quantity and total visible.

## Session 3 · json-render

1. Open the same chart. Compare its `root`, `elements`, and action binding in the inspector with the [catalog](../apps/angular-json-render/src/app/catalog.ts).
2. Choose **Show Stock**. Follow the action through the [shared chat](../libs/chat-ui/src/chat.ts), where `injectStream` submits a queued turn and Skein streams progress.
3. Draft the rice order. Choose **Request changes** and enter “Increase to 25 bags, keeping the same supplier.” The new proposal totals KSh 7,000. Approve it and read the receipt.

## Session 4 · A2UI

1. Open the chart and inspect `createSurface`, `updateComponents`, and `updateDataModel`.
2. Choose **Stock**. Follow the action context from the [Angular surface](../apps/angular-a2ui/src/app/app.ts) to the next inline result and its A2UI surface.
3. Draft the rice order and wait for the approval. Stop and restart only `pnpm dev:agent`, leaving PostgreSQL and Redis up. Reload the same browser tab.
4. Approve and show the receipt. If time permits, ask the assistant to receive the purchase order by ID, approve, and check the rice availability.

## If a request fails on stage

Keep the tab open and use **Retry** after checking the backend terminal. For an authentication error, check the local Cloud project and ADC. After a backend restart, reload the same tab to recover the saved thread. **New chat** starts a fresh conversation. The seeded shop records are shared across the three apps.
