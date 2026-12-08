# Asha’s Shop Companion

Help Asha investigate expenses, compare suppliers, and approve shop changes. Three Angular apps use one live Gemini agent and the same synthetic Nairobi shop. Each app keeps charts, tables, and approvals inline in the conversation. The side rail keeps spending figures, quick actions, and the message inspector in reach. All three apps use the [LangChain Angular SDK](https://github.com/langchain-ai/langgraphjs/tree/main/libs/sdk-angular) to connect directly to the local Skein server. The LangGraph workflow calls tools and pauses for approvals.

## Run it locally

You need Node 24.15 or 26, pnpm 12.26, Docker Compose, and access to a Google Cloud project with Vertex AI enabled.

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

Open [Native Angular](http://127.0.0.1:4200), [json-render](http://127.0.0.1:4201), or [A2UI](http://127.0.0.1:4202). Click **November expenses** to start.

For one app, run `pnpm dev:agent` in one terminal and `pnpm dev:native`, `pnpm dev:json-render`, or `pnpm dev:a2ui` in another. Stop the processes with Ctrl+C. `docker compose down` stops both containers and preserves their data.

## Try it

1. Ask “Where did the shop’s money go in November?” The total is KSh 120,000. Stock is KSh 66,000, or 55%.
2. Open **Stock** to see the three transactions. Ask what needs replenishing, then compare offers for 2 kg rice.
3. Click **Draft rice order**. The approval lists 24 bags from East Market Wholesale at KSh 280 each.
4. With `pnpm dev:agent` running in its own terminal, restart it while approval is pending. Leave PostgreSQL and Redis up, then reload the same tab. Approve and look for the KSh 6,720 purchase-order receipt.
5. Open **Inspect messages** to see the request, tool calls, and renderer payload.

The [presenter walkthrough](docs/presenter.md) covers all three sessions. The [tool reference](docs/tools.md) includes prompts for approving stock receipts, price changes, and customer orders.

## Verify the workspace

```sh
pnpm check
pnpm test:integration
```

Integration tests use the local synthetic database and exercise writes. For a clean rehearsal after tests, stop the demo and run `docker compose down -v` to delete **this demo’s** volumes, then `docker compose up -d --wait` to seed them again.

The [engineering handbook](docs/engineering/README.md) describes the runtime, database roles, and verification boundaries.
