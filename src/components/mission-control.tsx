"use client";

import {
  Activity, AlertCircle, ArrowDownRight, ArrowUpRight, AudioLines, Bell, BookOpen,
  Bot, Check, CheckCircle2, ChevronDown, CircleHelp, Clock3,
  FileText, GitBranch, Layers3, Link2, Menu, MoreHorizontal,
  Pause, Plus, Radio, RefreshCw, Search, Send, Server, ShieldCheck, Sparkles,
  TerminalSquare, ThumbsUp, Timer, TrendingDown, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { initialEvents, runbooks, type IncidentEvent } from "@/lib/demo-data";
import { AccountDialog, useSignalAccount, type AccountMode } from "@/components/account-dialog";
import { getBrowserSupabase } from "@/lib/supabase-browser";
import { createPortal } from "react-dom";
import { InvestigationBoard, type HypothesisId } from "@/components/investigation-board";

type Props = { agentMode: "live" | "demo"; realtimeEnabled: boolean };
type AgentTool = { name: string; label: string; state: "running" | "complete" };
type ChatMessage = { id: string; role: "user" | "assistant"; content: string; tools?: AgentTool[] };
type MetricPoint = { error: number; latency: number };

const starterMessage: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content: "I’ve correlated the checkout error spike with the latest release and pulled the matching runbooks. Ask me to investigate a signal or explain the safest next step.",
};

const promptSuggestions = ["What changed before the spike?", "Find the safest rollback steps", "Why is the database pool under pressure?"];
const sparkline = [27, 30, 26, 35, 34, 46, 41, 56, 48, 62, 58, 75, 66, 83, 72, 89, 80, 97];

function Sparkline({ color, data = sparkline }: { color: string; data?: number[] }) {
  const points = data.map((point, index) => `${(index / (data.length - 1)) * 120},${36 - (point / 100) * 32}`).join(" ");
  return (
    <svg className="sparkline" viewBox="0 0 120 38" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function timeNow() {
  return new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date());
}

function eventTime(event: IncidentEvent) {
  return event.time.includes("T") ? new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date(event.time)) : event.time;
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function makeEvent(title: string, detail: string, source: IncidentEvent["source"], state: IncidentEvent["state"] = "info"): IncidentEvent {
  return { id: makeId(), time: new Date().toISOString(), title, detail, source, state };
}

export default function MissionControl({ agentMode, realtimeEnabled }: Props) {
  const [events, setEvents] = useState<IncidentEvent[]>(initialEvents);
  const [messages, setMessages] = useState<ChatMessage[]>([starterMessage]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [agentStatus, setAgentStatus] = useState("Standing by · incident context loaded");
  const [errorRate, setErrorRate] = useState(18.4);
  const [latency, setLatency] = useState(2480);
  const [series, setSeries] = useState<MetricPoint[]>(Array.from({ length: 18 }, (_, i) => ({ error: 13 + i * 0.25 + Math.sin(i * 0.72) * 3.7, latency: 34 + i * 2.05 + Math.cos(i * 0.63) * 15 })));
  const [clock, setClock] = useState("--:--:--");
  const session = useSignalAccount();
  const [accountMode, setAccountMode] = useState<AccountMode | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<IncidentEvent | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [onCallName, setOnCallName] = useState("");
  const [extraOnCall, setExtraOnCall] = useState("");
  const [feedPaused, setFeedPaused] = useState(false);
  const [focus, setFocus] = useState<HypothesisId>("deploy");
  const [providerNotice, setProviderNotice] = useState("");
  const [lastSignal, setLastSignal] = useState("4s ago");
  const [approvalState, setApprovalState] = useState<"pending" | "approved" | "dismissed">("pending");
  const [isResolved, setIsResolved] = useState(false);
  const [connection, setConnection] = useState<"connecting" | "live" | "offline">(realtimeEnabled ? "connecting" : "offline");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [activeFilter, setActiveFilter] = useState("All events");
  const feedRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const firstClock = window.setTimeout(() => setClock(timeNow()), 0);
    const metricTimer = window.setInterval(() => {
      setClock(timeNow());
      setLastSignal(`${2 + Math.floor(Math.random() * 7)}s ago`);
      setErrorRate((current) => Math.max(14.5, Math.min(22, current + (Math.random() - 0.55) * 0.65)));
      setLatency((current) => Math.max(1920, Math.min(3040, current + Math.round((Math.random() - 0.51) * 150))));
      setSeries((points) => [...points.slice(1), { error: 42 + Math.random() * 20, latency: 56 + Math.random() * 30 }]);
    }, 3500);
    return () => { window.clearTimeout(firstClock); window.clearInterval(metricTimer); };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setPanel("Search"); }
      if (event.key === "Escape") { setPanel(null); setSidebarOpen(false); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!realtimeEnabled || feedPaused) return;
    let alive = true;
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const channel = supabase
        .channel("signalops-public-demo-events")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "incident_events", filter: "incident_id=eq.INC-2471" }, (payload) => {
          const row = payload.new as { id: string; source: IncidentEvent["source"]; title: string; detail: string; state: IncidentEvent["state"]; created_at: string };
          if (!row.id) return;
          const next: IncidentEvent = { id: row.id, source: row.source, title: row.title, detail: row.detail, state: row.state, time: row.created_at };
          setEvents((current) => current.some((event) => event.id === next.id) ? current : [next, ...current]);
          setLastSignal("just now");
        })
        .subscribe((status) => {
          if (!alive) return;
          setConnection(status === "SUBSCRIBED" ? "live" : status === "CHANNEL_ERROR" || status === "TIMED_OUT" ? "offline" : "connecting");
        });
    return () => { alive = false; void supabase.removeChannel(channel); };
  }, [realtimeEnabled, feedPaused]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, isStreaming]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function onStreamEvent(eventName: string, payload: Record<string, unknown>, assistantId: string) {
    if (eventName === "fallback") {
      const message = String(payload.message ?? "Live AI is unavailable.");
      setProviderNotice(message);
      setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, content: `${item.content}${message} Showing a local sample response.\n\n` } : item));
    }
    if (eventName === "status") setAgentStatus(String(payload.message ?? "Agent is working"));
    if (eventName === "delta") {
      const addition = String(payload.text ?? "");
      setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: message.content + addition } : message));
    }
    if (eventName === "tool-start") {
      const tool: AgentTool = { name: String(payload.name ?? "agent_tool"), label: String(payload.label ?? "Running agent tool"), state: "running" };
      setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, tools: [...(message.tools ?? []), tool] } : message));
      setAgentStatus(tool.label);
    }
    if (eventName === "tool-result") {
      const name = String(payload.name ?? "agent_tool");
      const label = String(payload.label ?? "Complete");
      setMessages((current) => current.map((message) => {
        if (message.id !== assistantId || !message.tools) return message;
        const tools = [...message.tools];
        const index = tools.findLastIndex((tool) => tool.name === name && tool.state === "running");
        if (index >= 0) tools[index] = { ...tools[index], label, state: "complete" };
        return { ...message, tools };
      }));
    }
    if (eventName === "error") {
      const message = String(payload.message ?? "The agent could not complete this request.");
      setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, content: item.content ? `${item.content}\n\nI hit an error: ${message}` : `I hit an error: ${message}` } : item));
    }
    if (eventName === "done") {
      if (payload.mode === "live") setProviderNotice("");
      setIsStreaming(false);
      setAgentStatus(payload.mode === "demo" ? "Demo response complete · connect a model for live reasoning" : "Analysis complete · no production actions taken");
    }
  }

  async function sendMessage(text = input) {
    const content = text.trim();
    if (!content || isStreaming) return;
    const userMessage: ChatMessage = { id: makeId(), role: "user", content };
    const assistantId = makeId();
    const assistantMessage: ChatMessage = { id: assistantId, role: "assistant", content: "", tools: [] };
    const nextMessages = [...messages, userMessage, assistantMessage];
    setMessages(nextMessages);
    setInput("");
    setIsStreaming(true);
    setAgentStatus("Connecting to the incident agent");
    try {
      const { data } = await getBrowserSupabase()?.auth.getSession() ?? { data: { session: null } };
      const response = await fetch("/api/agent", { method: "POST", headers: { "Content-Type": "application/json", ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}) }, body: JSON.stringify({ focus, mode: realtimeEnabled && !data.session ? "demo" : "auto", messages: nextMessages.map(({ role, content: messageContent }) => ({ role, content: messageContent })) }) });
      if (!response.ok || !response.body) {
        const error = await response.json().catch(() => ({ error: "Could not reach the incident agent." }));
        throw new Error(error.error ?? "Could not reach the incident agent.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundary = buffer.indexOf("\n\n");
        while (boundary >= 0) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const eventName = block.match(/^event:\s*(.+)$/m)?.[1]?.trim();
          const data = block.match(/^data:\s*(.+)$/m)?.[1];
          if (eventName && data) {
            try { onStreamEvent(eventName, JSON.parse(data) as Record<string, unknown>, assistantId); } catch { /* Ignore malformed frames and continue the response. */ }
          }
          boundary = buffer.indexOf("\n\n");
        }
      }
      setIsStreaming(false);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Request failed.";
      setMessages((current) => current.map((message) => message.id === assistantId ? { ...message, content: `I couldn’t finish that request. ${detail}` } : message));
      setAgentStatus("Request interrupted · check your connection");
      setIsStreaming(false);
    }
  }

  async function approveAction() {
    if (approvalState !== "pending") return;
    setApprovalState("approved");
    const event = makeEvent("Incident commander approved the scale-out plan", "Approval logged · request 4e2c9f1 · execution is not connected in this demo.", "human", "success");
    setEvents((current) => [event, ...current]);
    setToast("Approval recorded · no infrastructure was changed");
  }

  function toggleResolved() {
    const nextResolved = !isResolved;
    setIsResolved(nextResolved);
    const event = makeEvent(
      nextResolved ? "Incident marked resolved" : "Incident reopened",
      nextResolved ? "Marked resolved by the viewer · demo state only; no monitoring system was changed." : "Reopened by the viewer · demo state only.",
      "human",
      nextResolved ? "success" : "warning",
    );
    setEvents((current) => [event, ...current]);
    setToast(nextResolved ? "Incident resolution recorded in the demo timeline" : "Incident reopened in the demo timeline");
  }

  async function ingestSampleEvent() {
    if (!realtimeEnabled) {
      const event = makeEvent("Synthetic latency probe completed", "Local demo signal · connect Supabase to store events durably.", "monitor", "info");
      setEvents((current) => [event, ...current]);
      setLastSignal("just now");
      setActiveFilter("All events");
      setToast("Sample signal added to the local timeline");
      return;
    }
    const secret = window.prompt("Enter the incident ingest webhook token configured on the server:");
    if (!secret) return;
    try {
      const response = await fetch("/api/incidents/INC-2471/events", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
        body: JSON.stringify({ source: "monitor", title: "Synthetic latency probe completed", detail: "Webhook test event · no customer traffic was touched.", state: "info" }),
      });
      if (!response.ok) throw new Error("Webhook rejected the event. Check the token and Supabase setup.");
      const result = await response.json() as { event: IncidentEvent };
      setEvents((current) => current.some((event) => event.id === result.event.id) ? current : [result.event, ...current]);
      setToast("Test event stored · live subscribers notified");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Event could not be ingested");
    }
  }

  const visibleEvents = activeFilter === "All events" ? events : events.filter((event) => activeFilter === "Monitor" ? event.source === "monitor" : activeFilter === "Deploys" ? event.source === "deploy" : event.source === "agent" || event.source === "human");

  function openPanel(name: string) {
    setSidebarOpen(false);
    setPanel(name);
    if (name === "Search") setSearchQuery("");
  }

  function openAccount(mode: AccountMode) {
    setSidebarOpen(false);
    setAccountMode(mode);
  }

  function goTo(id: string, filter = "All events") {
    setActiveFilter(filter);
    setPanel(null);
    setSidebarOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  const panelContent = panel === "Runbooks" ? <>{runbooks.map((book) => <div className="dialog-detail" key={book.title}><strong>{book.title}</strong><p>{book.body}</p></div>)}</>
    : panel === "Services" ? <><div className="dialog-detail"><strong>checkout-api</strong><p>Sample service · ap-south-1 · 3 of 12 pods healthy</p></div><button className="dialog-entry" onClick={() => goTo("metrics")}>View service metrics</button></>
    : panel === "Search" ? <><input aria-label="Search workspace" placeholder="Search incidents, services, runbooks…" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
      {[{ title: "INC-2471 · Elevated error rate in checkout", action: () => goTo("incident") }, { title: "checkout-api · Service metrics", action: () => goTo("metrics") }, ...runbooks.map((book) => ({ title: book.title, action: () => openPanel("Runbooks") }))].filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase())).map((item) => <button className="dialog-entry" key={item.title} onClick={item.action}>{item.title}</button>)}</>
    : panel === "Notifications" ? <>{events.slice(0, 5).map((event) => <button className="dialog-entry" key={event.id} onClick={() => { setSelectedEvent(event); openPanel("Event details"); }}>{event.title}</button>)}</>
    : panel === "Event details" && selectedEvent ? <><strong>{selectedEvent.title}</strong><p>{selectedEvent.detail}</p><p>{selectedEvent.source} · {eventTime(selectedEvent)}</p></>
    : panel === "Workspace" ? <><strong>Northstar Labs</strong><p>Sample engineering workspace · INC-2471</p><button className="dialog-entry" onClick={() => goTo("incident")}>Open incident</button></>
    : panel === "On-call" ? <><p>Demo on-call roster · Maya Chen, incident commander{extraOnCall ? ` · ${extraOnCall}` : ""}</p><form onSubmit={(event) => { event.preventDefault(); if (onCallName.trim()) { setExtraOnCall(onCallName.trim()); setOnCallName(""); setPanel(null); setToast("Demo on-call roster updated"); } }}><input aria-label="On-call name" placeholder="Name for demo roster" value={onCallName} onChange={(event) => setOnCallName(event.target.value)} required /><button className="dialog-primary">Add to demo roster</button></form></>
    : panel === "Incident actions" ? <><button className="dialog-entry" onClick={() => { toggleResolved(); setPanel(null); }}>{isResolved ? "Reopen incident" : "Resolve incident"}</button><button className="dialog-entry" onClick={() => goTo("timeline")}>View timeline</button></>
    : panel === "Timeline options" ? <><button className="dialog-entry" onClick={() => goTo("timeline", "Monitor")}>Show monitor signals</button><button className="dialog-entry" onClick={() => goTo("timeline", "Deploys")}>Show deployments</button><button className="dialog-entry" onClick={() => goTo("timeline")}>Show all events</button></>
    : panel === "Copilot options" ? <><button className="dialog-entry" onClick={() => openPanel("Runbooks")}>Browse runbooks</button><button className="dialog-entry" disabled={isStreaming} onClick={() => { setMessages([starterMessage]); setAgentStatus("Standing by · incident context loaded"); setPanel(null); }}>Clear conversation</button></>
    : panel === "Help" ? <><p>Explore the sample incident, ask the copilot about its signals, and review the proposed action.</p><p>Connect Supabase for accounts and real-time events. Setup instructions are in SETUP_HI.md.</p></>
    : panel === "Context" ? <p>The copilot uses sample metrics, the latest sample deployment and the included runbooks. Its tools are read-only.</p>
    : null;

  return (
    <main className="app-shell">
      <div className={`sidebar-backdrop ${sidebarOpen ? "show" : ""}`} onClick={() => setSidebarOpen(false)} />
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <a className="brand" href="#home" aria-label="SignalOps home">
          <span className="brand-mark"><Activity size={18} strokeWidth={2.6} /></span>
          <span className="brand-name">signal<span>ops</span></span>
          <span className="brand-ai">AI</span>
        </a>
        <button className="workspace-switcher" type="button" onClick={() => openPanel("Workspace")}><span className="workspace-avatar">N</span><span className="workspace-copy"><strong>Northstar Labs</strong><small>Demo workspace</small></span><ChevronDown size={14} /></button>
        <div className="nav-section-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Workspace navigation">
          <button className="nav-item" onClick={() => goTo("metrics")}><Layers3 size={16} /><span>Overview</span></button>
          <button className="nav-item active" onClick={() => goTo("incident")}><Activity size={16} /><span>Incidents</span><span className="nav-count">1</span></button>
          <button className="nav-item" onClick={() => openPanel("Services")}><Server size={16} /><span>Services</span></button>
          <button className="nav-item" onClick={() => openPanel("Runbooks")}><BookOpen size={16} /><span>Runbooks</span></button>
          <button className="nav-item" onClick={() => goTo("timeline", "Monitor")}><Radio size={16} /><span>Signals</span><span className="nav-live-dot" /></button>
        </nav>
        <div className="nav-section-row"><span className="nav-section-label">ON-CALL</span><button className="small-icon" aria-label="Add on-call person" onClick={() => openPanel("On-call")}><Plus size={14} /></button></div>
        <div className="oncall-person"><div className="person-avatar avatar-maya">MC</div><div className="person-details"><strong>Maya Chen</strong><span>Incident commander</span></div><span className="oncall-status">ON</span></div>
        <div className="sidebar-bottom">
          <div className="plan-card"><div className="plan-top"><span className="plan-spark"><Sparkles size={13} /></span><span>AI INCIDENT COPILOT</span><span className="plan-status">READY</span></div><p>Evidence first. Human approved.</p><div className="plan-capability"><Check size={12} /> Read-only tool access <span>3</span></div><div className="plan-capability"><ShieldCheck size={12} /> Production actions <span>GATED</span></div></div>
          <button className="profile-button" onClick={() => openAccount(session ? "account" : "signin")}><div className="person-avatar avatar-you">{session ? (session.user.email?.[0] ?? "U").toUpperCase() : "G"}</div><span className="profile-copy"><strong>{session?.user.email ?? "Guest viewer"}</strong><small>{session ? "Signed in" : "Demo session"}</small></span><MoreHorizontal size={17} /></button>
        </div>
      </aside>

      <section className="main-column">
        <header className="topbar">
          <div className="crumb"><button className="mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><span className="crumb-muted">Incidents</span><span className="crumb-sep">/</span><span className="crumb-id">INC-2471</span><span className="crumb-live"><span /> LIVE</span></div>
          <div className="topbar-actions"><span className="clock-readout"><Clock3 size={13} /> {clock} IST</span><button className="top-icon" aria-label="Search" onClick={() => openPanel("Search")}><Search size={16} /><kbd>⌘ K</kbd></button><button className="top-icon notification-button" aria-label="Notifications" onClick={() => openPanel("Notifications")}><Bell size={16} /><i /></button>{session ? <button className="person-avatar avatar-you top-avatar" onClick={() => openAccount("account")} aria-label="Your account">{(session.user.email?.[0] ?? "U").toUpperCase()}</button> : <><button className="dialog-link top-account-link" onClick={() => openAccount("signin")}>Sign in</button><button className="top-signup" onClick={() => openAccount("signup")}>Create account</button></>}</div>
        </header>

        <div className="content-area">
          <div className="incident-headline-row" id="incident">
            <div><div className="eyebrow"><span className={`severity-badge ${isResolved ? "resolved-badge" : ""}`}><span /> {isResolved ? "RESOLVED" : "P1 CRITICAL"}</span><span className="headline-dot">·</span><span className="service-label"><span className="service-mini-icon"><TerminalSquare size={12} /></span> checkout-api</span><span className="headline-dot">·</span><span className="incident-duration"><Timer size={13} /> 18m 42s</span></div><h1>Elevated error rate in checkout</h1><p className="incident-subtitle">Payment authorizations are failing across the primary region.</p></div>
            <div className="incident-actions"><button className="outline-button" onClick={() => { setLastSignal("just now"); setErrorRate((value) => Math.max(14.5, value + (Math.random() - 0.6) * 1.2)); setLatency((value) => Math.max(1920, value + Math.round((Math.random() - 0.55) * 220))); setToast("Latest sample telemetry refreshed"); }}><RefreshCw size={14} /> <span>Refresh signals</span></button><button className="icon-button outline-button more-action" aria-label="More incident actions" onClick={() => openPanel("Incident actions")}><MoreHorizontal size={17} /></button><button className="primary-button" onClick={toggleResolved}><CheckCircle2 size={14} /> {isResolved ? "Reopen incident" : "Resolve incident"}</button></div>
          </div>

          <div className="incident-meta"><div className="meta-item"><span className="meta-caption">INCIDENT COMMANDER</span><span className="meta-value"><span className="mini-person avatar-maya">MC</span> Maya Chen <ChevronDown size={12} /></span></div><span className="meta-divider" /><div className="meta-item"><span className="meta-caption">STARTED AT</span><span className="meta-value"><Clock3 size={12} /> 14:32:08 IST <span className="muted-meta">· Today</span></span></div><span className="meta-divider" /><div className="meta-item"><span className="meta-caption">AFFECTED SERVICE</span><span className="meta-value"><span className="healthy-dot" /> checkout-api <span className="muted-meta">· ap-south-1</span></span></div><div className="meta-spacer" /><button className="share-button" onClick={() => { void navigator.clipboard?.writeText(window.location.href); setToast("Incident link copied"); }}><Link2 size={13} /> Share incident</button></div>

          <div className="metrics-grid" id="metrics">
            <article className="metric-card metric-error"><div className="metric-head"><span>ERROR RATE <span className="metric-help">i</span></span><span className="metric-period">LAST 15M <ChevronDown size={10} /></span></div><div className="metric-value-line"><span className="metric-number">{errorRate.toFixed(1)}<small>%</small></span><span className="metric-change bad"><TrendingDown size={13} /> +13.2%</span></div><div className="metric-chart"><Sparkline color="#f27775" data={series.map((point) => point.error)} /><div className="chart-labels"><span>14:24</span><span>14:32</span><span>14:40</span><span>NOW</span></div></div><div className="metric-foot"><span className="metric-foot-dot red-dot" /> Error budget burn <strong>12.8×</strong></div></article>
            <article className="metric-card"><div className="metric-head"><span>LATENCY · P95 <span className="metric-help">i</span></span><span className="metric-period">LAST 15M <ChevronDown size={10} /></span></div><div className="metric-value-line"><span className="metric-number">{(latency / 1000).toFixed(2)}<small>s</small></span><span className="metric-change bad"><ArrowUpRight size={13} /> +840ms</span></div><div className="metric-chart"><Sparkline color="#f2a65a" data={series.map((point) => point.latency)} /><div className="chart-labels"><span>14:24</span><span>14:32</span><span>14:40</span><span>NOW</span></div></div><div className="metric-foot"><span className="metric-foot-dot amber-dot" /> SLO target <strong>&lt; 400ms</strong></div></article>
            <article className="metric-card metric-requests"><div className="metric-head"><span>IMPACTED REQUESTS</span><span className="metric-period">LAST 15M</span></div><div className="metric-value-line"><span className="metric-number">1,284</span><span className="metric-change bad"><ArrowUpRight size={13} /> 8.6%</span></div><div className="request-spark-wrap"><div className="request-bars">{[30, 41, 34, 46, 38, 55, 43, 66, 49, 70, 62, 74, 57, 81, 68, 88, 75, 100, 79, 93, 73, 88, 64, 80, 68, 90, 73, 98].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div><div className="chart-labels"><span>14:24</span><span>14:32</span><span>14:40</span><span>NOW</span></div></div><div className="metric-foot"><span className="metric-foot-dot violet-dot" /> Primary region <strong>ap-south-1</strong></div></article>
            <article className="metric-card metric-pods"><div className="metric-head"><span>HEALTHY PODS</span><span className="metric-period"><span className="pod-live-dot" /> LIVE</span></div><div className="metric-value-line"><span className="metric-number">3<small> / 12</small></span><span className="metric-change bad"><ArrowDownRight size={13} /> 75%</span></div><div className="pods-visual">{Array.from({ length: 12 }, (_, i) => <i className={i < 3 ? "pod-ok" : i < 5 ? "pod-warn" : "pod-down"} key={i} />)}</div><div className="metric-foot"><span className="metric-foot-dot green-dot" /> Deployment <strong>v2.18.0</strong></div></article>
          </div>

          <InvestigationBoard focus={focus} setFocus={setFocus} ask={(question) => void sendMessage(question)} busy={isStreaming} />
          {providerNotice ? <div className="provider-notice" role="status"><AlertCircle size={15} /> {providerNotice} Showing sample responses until live AI succeeds.</div> : null}
          <div className="work-grid">
            <section className="timeline-panel panel" id="timeline">
              <div className="panel-heading"><div><div className="panel-title-line"><h2>Incident timeline</h2><span className="event-count">{events.length}</span></div><p>Signals, deployments, and agent activity</p></div><div className="timeline-controls"><label className="filter-select"><Activity size={13} /><select value={activeFilter} onChange={(event) => setActiveFilter(event.target.value)} aria-label="Filter incident timeline"><option>All events</option><option>Monitor</option><option>Deploys</option><option>Agent &amp; people</option></select><ChevronDown size={12} /></label><button className="small-icon" aria-label="Timeline options" onClick={() => openPanel("Timeline options")}><MoreHorizontal size={16} /></button></div></div>
              <div className="timeline-live-row"><span className={connection === "live" ? "connection-dot connected" : "connection-dot"} />{feedPaused ? "UPDATES PAUSED" : connection === "live" ? "CONNECTED TO REALTIME" : "DEMO FEED · SAMPLE SIGNALS"}<span className="timeline-live-divider">·</span> Updated {lastSignal}<button className="timeline-pause" onClick={() => { setFeedPaused(!feedPaused); setToast(feedPaused ? "Timeline updates resumed" : "Timeline updates paused"); }}><Pause size={12} /> {feedPaused ? "RESUME" : "PAUSE"}</button></div>
              <div className="timeline-list" ref={feedRef}>
                {visibleEvents.map((event, index) => <article className="timeline-event" key={event.id}><div className={`timeline-marker marker-${event.source} state-${event.state ?? "info"}`}>{event.source === "monitor" ? <Activity size={12} /> : event.source === "deploy" ? <GitBranch size={12} /> : event.source === "agent" ? <Sparkles size={12} /> : <Check size={12} />}</div><div className="event-content"><div className="event-title-row"><h3>{event.title}</h3>{event.id.startsWith("evt-") && index === 0 ? <span className="new-event-tag">LATEST</span> : null}</div><p>{event.detail}</p><div className="event-metadata"><span className={`event-source source-${event.source}`}>{event.source === "monitor" ? "MONITOR" : event.source === "deploy" ? "DEPLOY" : event.source === "agent" ? "AI AGENT" : "HUMAN"}</span><span>{eventTime(event)}</span><span className="metadata-dot">·</span><span>ap-south-1</span></div></div><button className="event-more" aria-label={`Event options for ${event.title}`} onClick={() => { setSelectedEvent(event); openPanel("Event details"); }}><MoreHorizontal size={15} /></button></article>)}
                {visibleEvents.length === 0 ? <div className="empty-filter">No events match this filter.</div> : null}
              </div>
              <div className="timeline-footer"><span><span className="connection-dot" /> {events.length} events in this incident</span><button onClick={ingestSampleEvent}><Plus size={13} /> Add test signal</button></div>
            </section>

            <aside className="copilot-panel panel">
              <div className="copilot-heading"><div className="copilot-logo"><Sparkles size={17} /></div><div className="copilot-heading-copy"><h2>Incident copilot</h2><span><span className="connection-dot connected" /> {providerNotice ? "DEMO FALLBACK" : realtimeEnabled && !session ? "DEMO MODE" : agentMode === "live" ? "LIVE MODEL" : "DEMO MODE"} <span className="copilot-heading-dot">·</span> {providerNotice || (realtimeEnabled && !session) ? "Sample agent" : agentMode === "live" ? "OpenAI" : "Sample agent"}</span></div><button className="small-icon copilot-menu" aria-label="Copilot options" onClick={() => openPanel("Copilot options")}><MoreHorizontal size={16} /></button></div>
              <div className="copilot-context"><span className="context-incident"><AlertCircle size={12} /> INC-2471</span><span>Using incident signals + {agentMode === "live" ? "3 tools" : "sample playbooks"}</span><button title="Read-only data is used as context" onClick={() => openPanel("Context")}><CircleHelp size={12} /></button></div>
              <div className="chat-stream" aria-live="polite">
                {messages.map((message) => <div className={`chat-message ${message.role === "user" ? "user-message" : "assistant-message"}`} key={message.id}>
                  {message.role === "assistant" ? <div className="message-avatar"><Sparkles size={11} /></div> : <div className="message-avatar user-message-avatar">RK</div>}
                  <div className="message-body"><div className="message-meta"><strong>{message.role === "assistant" ? "SignalOps" : "You"}</strong><span>{message.id === "welcome" ? "14:41" : "now"}</span></div>
                    {message.tools?.length ? <div className="tool-call-list">{message.tools.map((tool, index) => <div className={`tool-call ${tool.state}`} key={`${message.id}-${tool.name}-${index}`}><span className={`tool-icon ${tool.state === "complete" ? "tool-done" : ""}`}>{tool.state === "complete" ? <Check size={11} /> : <RefreshCw size={10} className="spin-icon" />}</span><span className="tool-label">{tool.label}</span><span className="tool-chip">{tool.name.replaceAll("_", " ")}</span></div>)}</div> : null}
                    {message.content ? <p className="message-text">{message.content}</p> : message.role === "assistant" && isStreaming ? <span className="typing-cursor" /> : null}
                  </div>
                </div>)}
                {messages.length === 1 ? <div className="suggestion-box"><span className="suggestion-heading"><Sparkles size={11} /> TRY ASKING</span>{promptSuggestions.map((suggestion) => <button key={suggestion} onClick={() => void sendMessage(suggestion)} disabled={isStreaming}><span>{suggestion}</span><ArrowUpRight size={12} /></button>)}</div> : null}
                <div ref={bottomRef} />
              </div>
              <div className="agent-progress"><span className={isStreaming ? "progress-indicator is-active" : "progress-indicator"}>{isStreaming ? <AudioLines size={12} /> : <ShieldCheck size={12} />}</span><span>{agentStatus}</span><span className="progress-spacer" /><button title="No production actions are connected" onClick={() => setToast("Read-only tools · production actions require an explicit approval workflow")}><ShieldCheck size={11} /> SAFE</button></div>
              <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(); }}><textarea ref={textAreaRef} rows={2} value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendMessage(); } }} placeholder="Ask about this incident…" disabled={isStreaming} aria-label="Ask the incident copilot"/><div className="composer-bottom"><div className="composer-tools"><button type="button" title="Incident context" onClick={() => openPanel("Context")}><Plus size={14} /></button><button type="button" onClick={() => openPanel("Runbooks")}><BookOpen size={12} /><span>Runbooks</span></button><span className="composer-context-label"><Link2 size={11} /> INC-2471</span></div><button type="submit" className="send-button" disabled={!input.trim() || isStreaming} aria-label="Send message">{isStreaming ? <RefreshCw size={14} className="spin-icon" /> : <Send size={14} />}</button></div></form>
              <div className="copilot-disclaimer"><ShieldCheck size={11} /> Suggestions are AI-generated. Review before acting.</div>
            </aside>
          </div>

          <div className={`approval-card ${approvalState !== "pending" ? "approval-complete" : ""}`}><div className="approval-icon"><ShieldCheck size={16} /></div><div className="approval-copy"><div className="approval-heading"><span>{approvalState === "pending" ? "HUMAN APPROVAL REQUIRED" : approvalState === "approved" ? "APPROVAL RECORDED" : "SUGGESTION DISMISSED"}</span>{approvalState === "pending" ? <span className="approval-pending"><span /> PENDING</span> : <span className="approval-recorded"><Check size={10} /> AUDIT LOGGED</span>}</div><h3>{approvalState === "approved" ? "Scale-out plan approved by the viewer" : "Scale checkout workers from 3 to 8 replicas"}</h3><p>{approvalState === "pending" ? <>Suggested after the pod health check. <span>Cost estimate: +$0.42/hr</span></> : approvalState === "approved" ? "Approval captured in the incident timeline · this demo did not change infrastructure." : "Dismissed by the viewer · no infrastructure was changed."}</p><div className="approval-audit"><span><Bot size={11} /> Proposed by SignalOps AI</span><span>·</span><span>Based on pod pressure + payment runbook</span></div></div><div className="approval-actions">{approvalState === "pending" ? <><button className="dismiss-button" onClick={() => { setApprovalState("dismissed"); const event = makeEvent("Scale-out suggestion dismissed", "Dismissed by the viewer · no infrastructure was changed.", "human", "info"); setEvents((current) => [event, ...current]); setToast("Suggestion dismissed and logged"); }}>Dismiss</button><button className="approve-button" onClick={() => void approveAction()}><ThumbsUp size={13} /> Approve plan</button></> : <button className="audit-button" onClick={() => goTo("timeline", "Agent & people")}><FileText size={13} /> View audit trail</button>}</div></div>

          <footer className="page-footer"><span><span className="footer-live-pulse" /> System operational</span><span className="footer-center"><span>SignalOps AI</span> <span>·</span> Incident command workspace</span><span>Updated {lastSignal} <button onClick={() => setToast("Signals refresh automatically every few seconds")}><RefreshCw size={11} /></button></span></footer>
        </div>
      </section>

      {toast ? <div className="toast" role="status"><CheckCircle2 size={14} />{toast}<button onClick={() => setToast("")} aria-label="Dismiss notification"><X size={13} /></button></div> : null}
      <button className="help-launcher" onClick={() => openPanel("Help")} aria-label="Help"><CircleHelp size={17} /></button>
      <AccountDialog mode={accountMode} setMode={setAccountMode} session={session} />
      {panel && typeof document !== "undefined" ? createPortal(
        <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPanel(null); }}>
          <section className="workspace-dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title">
            <button className="dialog-close" onClick={() => setPanel(null)} aria-label="Close dialog"><X size={18} /></button>
            <h2 id="workspace-dialog-title">{panel}</h2>
            {panelContent}
          </section>
        </div>, document.body,
      ) : null}
    </main>
  );
}
