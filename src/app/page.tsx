import MissionControl from "@/components/mission-control";

export default function Home() {
  const agentMode = process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL ? "live" : "demo";
  const realtimeEnabled = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY));

  return <MissionControl agentMode={agentMode} realtimeEnabled={realtimeEnabled} />;
}
