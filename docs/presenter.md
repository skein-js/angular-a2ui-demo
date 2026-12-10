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

1. Recap the KSh 6,720 draft from Session 2. In a fresh JSON Render chat, load November expenses. Match the `ExpenseChart` data schema in the [catalog](../apps/angular-json-render/src/app/catalog.ts) to the Angular registry entry.
2. Find `root` and `elements` in the inspector. Trace the button’s `press` binding from the [spec](../libs/contracts/src/wire.ts) to the [Angular handler](../apps/angular-json-render/src/app/json-result.ts), then click **Show Stock**.
3. Draft the rice order. Choose **Request changes** and enter “Increase to 25 bags, keeping the same supplier.” The new proposal totals KSh 7,000. Approve it and read the receipt.

## Session 4 · A2UI

1. Recap the approved 25-bag revision. In a fresh A2UI chat, load the chart so you can replay the original 24-bag draft later. Inspect `createSurface`, `updateComponents`, and `updateDataModel`. Match the surface ID to the Angular component that mounts it.
2. Choose **Stock**. Follow the action context from the [Angular surface component](../apps/angular-a2ui/src/app/shop-result.ts) to the next inline result and its A2UI surface.
3. Draft the rice order and wait for the approval. Stop and restart only `pnpm dev:agent`, leaving PostgreSQL and Redis up. Reload the same browser tab.
4. Approve and show the receipt. If time permits, ask the assistant to receive the purchase order by ID, approve, and check the rice availability.

## If a request fails on stage

Keep the tab open and use **Retry** after checking the backend terminal. For an authentication error, check the local Cloud project and ADC. After a backend restart, reload the same tab to recover the saved thread. **New chat** clears the view until you send a message. The sidebar lists saved threads from all three renderers. They share the seeded shop records.
