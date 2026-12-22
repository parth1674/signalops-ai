export type IncidentEvent = {
  id: string;
  time: string;
  source: "monitor" | "deploy" | "agent" | "human";
  title: string;
  detail: string;
  state?: "success" | "warning" | "critical" | "info";
};

export const incident = {
  id: "INC-2471",
  service: "checkout-api",
  title: "Elevated error rate in checkout",
  startedAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
  severity: "P1",
  owner: "Payments platform",
};

export const initialEvents: IncidentEvent[] = [
  {
    id: "evt-1",
    time: "14:32:08",
    source: "monitor",
    title: "Error budget burn alert fired",
    detail: "5xx rate crossed 5% for 5 consecutive minutes.",
    state: "critical",
  },
  {
    id: "evt-2",
    time: "14:33:41",
    source: "deploy",
    title: "Release v2.18.0 reached 100% traffic",
    detail: "Deployed by Maya Chen · commit 8f3a2d1",
    state: "warning",
  },
  {
    id: "evt-3",
    time: "14:35:12",
    source: "agent",
    title: "Agent correlated the error spike",
    detail: "18.4% of checkout requests now fail at payment authorization.",
    state: "info",
  },
  {
    id: "evt-4",
    time: "14:39:56",
    source: "monitor",
    title: "Database connection pool near saturation",
    detail: "42 of 50 connections are active on the primary cluster.",
    state: "warning",
  },
];

export const runbooks = [
  {
    title: "Payment provider timeout playbook",
    section: "Payments / Degraded provider",
    body: "Check authorization latency by provider. If one provider is degraded, route new traffic to the secondary provider. Keep idempotency keys enabled. Page the payments on-call if errors stay above 3% for 10 minutes.",
  },
  {
    title: "Checkout deploy rollback",
    section: "Deployments / Roll back safely",
    body: "Compare error rate to the last healthy release. Confirm there are no active migrations, then roll back one release at a time. Keep the incident commander in the loop and post an update after the rollback completes.",
  },
  {
    title: "Database pool saturation",
    section: "Database / Connection pressure",
    body: "Inspect active queries and queue time before increasing pool size. Check downstream database max connections first. Scale application replicas only after confirming the database has headroom.",
  },
];

export const serviceMetrics = {
  errorRate: 18.4,
  latencyMs: 2480,
  impactedRequests: "1,284",
  healthyPods: 3,
  totalPods: 12,
};
