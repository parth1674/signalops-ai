# SignalOps AI

**An agentic incident-response command center for software teams.** SignalOps pulls the evidence behind an outage into one live workspace, asks read-only tools to inspect the signals, searches incident playbooks, and leaves production changes behind an explicit human approval step.

> The included incident, service metrics, deployment and runbooks are sample data. The dashboard works in demo mode with no credentials. Connect an OpenAI model to turn on actual model reasoning and tool calls; connect Supabase to receive durable webhook events across browser sessions.

## Why this project

Incident response gives a portfolio project a real operational problem to solve: people need to understand an outage quickly, coordinate evidence, and avoid unsafe automatic changes. This app demonstrates a streaming UI, server-side tool calling, a persistent event feed, a guarded approval flow, and a deployable full-stack architecture.

## Product flow

1. A live incident opens with service health, recent deploys and the event timeline.
2. The incident copilot streams its response as it checks metrics, the latest deployment and runbooks.
3. Recommendations point back to the sample evidence and stay read-only.
4. A proposed infrastructure action is shown with cost context. A person can approve or dismiss it; the demo records approval without changing infrastructure.
5. A signed webhook can add a durable event to Supabase. Connected dashboards receive the insert through Supabase Realtime.

## Stack

- **Next.js App Router + React + TypeScript** for a typed full-stack web app.
- **Tailwind CSS 4** available alongside the custom responsive design system in `src/app/globals.css`.
- **Vercel AI SDK + OpenAI provider** for streamed model output and multi-step, server-side tool calling.
- **Supabase Postgres + Realtime** for durable demo event storage and live browser subscriptions.
- **Upstash Redis rate limiting** protects the live model endpoint in production.
- **GitHub Actions + Vercel** for lint/build checks and deployment.

## Run locally

For a Windows Command Prompt walkthrough, service keys, costs, and deployment, see [Setup guide in Hinglish](SETUP_HI.md).

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` if you want to add integrations. In Windows Command Prompt use `copy .env.example .env.local`. In PowerShell use `Copy-Item .env.example .env.local`; in macOS/Linux use `cp .env.example .env.local`.

Open [http://localhost:3000](http://localhost:3000). With no secrets set, the copilot streams a deterministic **demo** response, the telemetry charts update in-browser, and the incident timeline uses sample signals.

The first successful `npm install` creates `package-lock.json`. Commit that file with the project so future builds use the same dependency versions.

## Turn on the live model

Add these values to `.env.local`:

```dotenv
OPENAI_API_KEY=your-server-side-api-key
OPENAI_MODEL=gpt-4.1-mini
```

Restart the app. The dashboard switches to `LIVE MODEL`. The route uses the model only on the server and provides three read-only tools: `inspect_metrics`, `get_recent_deploy`, and `search_runbooks`. The model cannot execute the suggested production action. Never prefix these secrets with `NEXT_PUBLIC_`.

The investigation lab lets you select a hypothesis, track checks, and send its context to the copilot. If the provider rejects a request, the dashboard displays a reason and streams a clearly labeled local sample response. Live reasoning requires an available model and funded API billing.

In production, also set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Without them, the live model and webhook routes return `503` rather than accepting unmetered requests. The current limits are 12 agent requests and 60 webhook requests per minute per forwarded client IP.

## Enable Supabase Realtime

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
2. Add the project URL and publishable key as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Add the server-only secret key as `SUPABASE_SECRET_KEY` and a long, random webhook token as `INGEST_WEBHOOK_SECRET`. Legacy anon and service-role environment variable names are also supported.
4. Restart the app. The incident feed will subscribe to inserts for `INC-2471`.

Send a sample telemetry event to the running app:

```bash
curl -X POST http://localhost:3000/api/incidents/INC-2471/events \
  -H "Authorization: Bearer your-webhook-token" \
  -H "Content-Type: application/json" \
  -d '{"source":"monitor","title":"Synthetic latency probe completed","detail":"Webhook test event.","state":"info"}'
```

The endpoint validates its bearer token and event schema, stores the event using the server-only service role, and never returns that key to the browser. The SQL exposes only rows explicitly marked as demo data. Do not put customer, credential, or private incident data into the public demo feed.

## Deploy on Vercel

1. Create a GitHub repository with the contents of this folder at its root, then push the code and `package-lock.json`.
2. Import that repository into Vercel and select the project root.
3. Add `OPENAI_API_KEY`, `OPENAI_MODEL`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN` in Vercel project environment variables to enable the live model. Add the three Supabase server/public settings plus `INGEST_WEBHOOK_SECRET` if enabling real-time ingestion.
4. Deploy. GitHub Actions runs lint and a production build on pushes to `main` and pull requests. Use `npm ci` for reproducible installs.

Set `NEXT_PUBLIC_SITE_URL` to the deployed HTTPS origin in Vercel. In Supabase Authentication → URL Configuration, set Site URL to the same origin and add it to Redirect URLs. Keep localhost as an additional development redirect if needed. GitHub stores the source and does not host the Next.js server.

This project uses the [Next.js App Router](https://nextjs.org/docs/app), the AI SDK's [server-side tool calling](https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling), [Supabase Realtime](https://supabase.com/docs/guides/realtime), and [Vercel streaming route handlers](https://vercel.com/docs/functions/streaming-functions). Run the same production build locally first with `npm run build`.

## Architecture

```text
Browser dashboard (Next.js / React)
  ├── POST /api/agent ──> AI SDK streamText ──> OpenAI
  │                         ├── inspect_metrics (read-only)
  │                         ├── get_recent_deploy (read-only sample adapter)
  │                         └── search_runbooks (sample knowledge base)
  ├── Supabase Realtime <── Postgres incident_events
  └── Human approves/dismisses a proposed action (demo audit event only)

Monitoring integration ──signed webhook──> POST /api/incidents/[id]/events
                                             └── Supabase Postgres
```

The provider is isolated in the API route. To connect real observability, replace the sample implementations in `src/app/api/agent/route.ts` with authenticated Grafana, Prometheus, or log-search adapters, preserving the read-only tool boundary. Production action execution should use a separate allowlisted executor, persist the approval decision, and require authenticated workspace membership.

## Resume description

**SignalOps AI — Agentic Incident Response Platform** · Next.js, React, TypeScript, Vercel AI SDK, OpenAI, Supabase, Upstash Redis

- Built a streaming incident command center that correlates live service telemetry, deployments and runbooks through multi-step AI tool calls.
- Added a human-in-the-loop approval workflow, durable incident event ingestion, and Supabase Realtime updates.
- Protected production model requests with server-side secrets, input validation and distributed rate limiting; deployed with automated CI checks.

Describe the observability adapters and production integrations accurately when listing the project. The sample data and demo approval do not operate a live production system.

## Before using real customer incidents

Add authentication and tenant-level authorization, private-channel Realtime policies, durable approval/audit records, secret rotation, structured redacted logs, and provider budgets. Replace the demo event read policy with workspace membership rules before any non-public incident data is stored.
