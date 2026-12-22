import { createClient } from "@supabase/supabase-js";

export async function requireUser(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return process.env.NODE_ENV === "production"
      ? Response.json({ error: "Configure Supabase Auth before enabling live AI in production." }, { status: 503 })
      : null;
  }

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return Response.json({ error: "Sign in to use the live incident copilot." }, { status: 401 });
  try {
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return Response.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  } catch {
    return Response.json({ error: "Authentication is temporarily unavailable." }, { status: 503 });
  }
  return null;
}
