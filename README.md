# Asha’s Shop Companion

Help Asha investigate expenses, compare suppliers, and approve shop changes. Three Angular apps use one live Gemini agent and the same synthetic Nairobi shop. Each app keeps charts, tables, and approvals inline in the conversation. The side rail keeps spending figures, quick actions, and the message inspector in reach. All three apps use the [LangChain Angular SDK](https://github.com/langchain-ai/langgraphjs/tree/main/libs/sdk-angular) to connect directly to the local Skein server. The LangGraph workflow calls tools and pauses for approvals.

## Run it locally

Use Node 24.15.0 (see [.nvmrc](.nvmrc)), pnpm 12.26.0, Docker Compose, and the Google Cloud CLI. You need a Google Cloud project with Vertex AI enabled and permission to use Gemini. Build and repository checks can run without Google credentials.

```sh
git clone https://github.com/skein-js/angular-a2ui-demo.git
cd angular-a2ui-demo
pnpm install --frozen-lockfile
cp .env.example .env
gcloud auth application-default login
docker compose up -d --wait
```

Set `GOOGLE_CLOUD_PROJECT` in `.env` to your project ID. If Google asks for an ADC quota project, run `gcloud auth application-default set-quota-project YOUR_PROJECT_ID`. The backend uses Gemini on Vertex AI. The model and location can be overridden in `.env`.

```sh
pnpm dev
```

| App            | Local URL                     | What to look at                                                                              |
| -------------- | ----------------------------- | -------------------------------------------------------------------------------------------- |
| Native Angular | [4200](http://127.0.0.1:4200) | A catalog maps a validated reply to a component. Angular mounts it with `NgComponentOutlet`. |
| JSON Render    | [4201](http://127.0.0.1:4201) | A spec lays out the result and binds the **Show Stock** button to an action.                 |
| A2UI           | [4202](http://127.0.0.1:4202) | A batch of messages describes a result surface, its component and its data.                  |

If you only need one renderer, run `pnpm dev:agent` in its own terminal, then `pnpm dev:native`, `pnpm dev:json-render`, or `pnpm dev:a2ui` in another. Skein listens at `http://127.0.0.1:2024`. Press Ctrl+C in each terminal and run `docker compose stop` to stop the local services with your chats and shop data saved.

## Try it

1. Open an app, choose **New chat**, and click **November expenses**. The first message creates a Skein thread. The chart shows KSh 120,000 total and KSh 66,000 for Stock (55%).
2. Choose **Stock** on the chart, or **Show Stock** in the JSON Render app. The same chat shows three ledger entries. Open **Inspect messages** to find the request, tool results, and renderer payload.
3. Use **Low stock**, **Compare rice suppliers**, and **Draft rice order** to reach the 24-bag draft from East Market Wholesale at KSh 280 each. Review the KSh 6,720 proposal before choosing what to do.
4. To try the revision, choose **Request changes** and enter “Increase to 25 bags, keeping the same supplier.” Approve the new KSh 7,000 proposal to see its receipt.
5. To try restart and recovery, draft the original 24 bags in a fresh chat. Restart only `pnpm dev:agent` while the proposal is pending, leaving PostgreSQL and Redis up. Reload the same tab, approve the recovered proposal, and check the KSh 6,720 receipt.

All three apps list the same saved shop conversations. Pick an existing thread to see it in that app’s renderer. The `?thread=` URL can reopen the same conversation. **New chat** clears the current view, and the sidebar history stays available.

## Read the code

| Start here                                                                                                                                                                               | Follow this example                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [Agent graph](apps/expense-agent/src/graph.ts) and [tools](apps/expense-agent/src/tools.ts)                                                                                              | A question runs the model and tools. A proposed write pauses at an interrupt.        |
| [Reply and action schemas](libs/contracts/src/shop.ts) and [renderer payloads](libs/contracts/src/wire.ts)                                                                               | One saved reply becomes a native component, a JSON Render spec, or A2UI messages.    |
| [Native catalog](apps/angular-native/src/app/native-ui.ts), [JSON Render catalog](apps/angular-json-render/src/app/catalog.ts), and [A2UI catalog](apps/angular-a2ui/src/app/catalog.ts) | Each renderer uses the shared chart, table and approval components.                  |
| [Shared chat](libs/chat-ui/src/chat.ts) and [thread history](libs/chat-ui/src/thread-history.ts)                                                                                         | See where Angular starts a turn, resumes an approval, or opens a saved conversation. |

The [presenter walkthrough](docs/presenter.md) maps the examples to each session. The [tool reference](docs/tools.md) has more prompts for reports, prices, inventory, and customer orders.

## Verify the workspace

```sh
pnpm check
```

Integration tests write to the local synthetic database. To preserve workshop chats and orders, stop the regular Compose services and start a separate Compose project for the check.

```sh
docker compose stop
docker compose -p asha-demo-check up -d --wait
pnpm test:integration
docker compose -p asha-demo-check down -v
```

Both projects use the same local ports. The last command removes only the disposable project's volumes.

The [engineering handbook](docs/engineering/README.md) describes the runtime, database roles, and verification boundaries.
