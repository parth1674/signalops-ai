"use client";

import { useState } from "react";
import { Check, FlaskConical, Send } from "lucide-react";

export const hypotheses = [
  { id: "deploy", label: "Recent deployment", evidence: "Release v2.18.0 reached full traffic shortly before the error spike.", question: "Investigate the recent deployment and safe rollback checks.", checks: ["Compare errors with the last healthy release", "Verify no active database migrations", "Review rollback runbook"] },
  { id: "payments", label: "Payment provider", evidence: "Checkout authorization latency is elevated in the sample incident.", question: "Investigate payment provider timeouts and safe mitigation.", checks: ["Compare authorization latency by provider", "Check idempotency safeguards", "Review payment timeout playbook"] },
  { id: "database", label: "Database pressure", evidence: "The sample primary pool has 42 of 50 connections in use.", question: "Investigate database pool pressure and safe next steps.", checks: ["Inspect active queries and queue time", "Check database connection headroom", "Review pool saturation runbook"] },
] as const;

export type HypothesisId = typeof hypotheses[number]["id"];

export function InvestigationBoard({ focus, setFocus, ask, busy }: {
  focus: HypothesisId;
  setFocus: (focus: HypothesisId) => void;
  ask: (question: string) => void;
  busy: boolean;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const hypothesis = hypotheses.find((item) => item.id === focus)!;
  const count = hypothesis.checks.filter((check) => checked.includes(check)).length;
  return <section className="investigation-board panel" aria-label="Investigation lab">
    <div className="investigation-heading"><div className="investigation-icon"><FlaskConical size={17} /></div><div><h2>Investigation lab</h2><p>Explore evidence and track your investigation · sample data</p></div><span className="investigation-progress">{count}/3 checks</span></div>
    <div className="hypothesis-tabs" aria-label="Investigation focus">{hypotheses.map((item) => <button key={item.id} aria-pressed={focus === item.id} onClick={() => setFocus(item.id)}>{item.label}</button>)}</div>
    <p className="investigation-evidence">{hypothesis.evidence}</p>
    <div className="investigation-checks">{hypothesis.checks.map((check) => <label key={check}><input type="checkbox" checked={checked.includes(check)} onChange={() => setChecked((current) => current.includes(check) ? current.filter((item) => item !== check) : [...current, check])} /><span>{check}</span></label>)}</div>
    <div className="investigation-actions"><button onClick={() => ask(hypothesis.question)} disabled={busy}><Send size={13} /> Ask copilot</button><button className="investigation-reset" onClick={() => setChecked((current) => current.filter((check) => !hypothesis.checks.some((item) => item === check)))} disabled={!count}><Check size={13} /> Reset checks</button></div>
  </section>;
}
