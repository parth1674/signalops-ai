import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { checkRateLimit } from "@/lib/rate-limit";

const eventSchema = z.object({
  source: z.enum(["monitor", "deploy", "agent", "human"]),
  title: z.string().min(3).max(120),
  detail: z.string().max(500).default(""),
  state: z.enum(["success", "warning", "critical", "info"]).default("info"),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const expectedSecret = process.env.INGEST_WEBHOOK_SECRET;
  const providedSecret = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expectedSecret || providedSecret !== expectedSecret) {
    return Response.json({ error: "A valid webhook bearer token is required." }, { status: 401 });
  }

  if (process.env.NODE_ENV === "production") {
    const rate = await checkRateLimit(request, { limit: 60, prefix: "signalops:events" });
    if (!rate.allowed && rate.reason === "unconfigured") return Response.json({ error: "Production rate limiting is not configured." }, { status: 503 });
    if (!rate.allowed && rate.reason === "limited") return Response.json({ error: "Webhook rate limit reached." }, { status: 429 });
    if (!rate.allowed) return Response.json({ error: "Production rate limiting is unavailable." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid incident event.", issues: parsed.error.issues }, { status: 400 });
  const { id } = await context.params;
  if (id !== "INC-2471") return Response.json({ error: "Incident not found." }, { status: 404 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: "Configure the Supabase URL and server secret key to enable durable event ingestion." }, { status: 503 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin
    .from("incident_events")
    .insert({
      incident_id: id,
      source: parsed.data.source,
      title: parsed.data.title,
      detail: parsed.data.detail,
      state: parsed.data.state,
      is_public_demo: true,
    })
    .select("id, incident_id, source, title, detail, state, created_at")
    .single();

  if (error) return Response.json({ error: "Could not save incident event." }, { status: 502 });
  return Response.json({ event: { ...data, time: data.created_at } }, { status: 201 });
}
