import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { recordSchema } from "./model";

export function configured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
export async function serverClient() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll(values) {
          try {
            for (const { name, value, options } of values)
              jar.set(name, value, options);
          } catch {
            /* Server Components read cookies. Route handlers can refresh them. */
          }
        },
      },
    },
  );
}
export function adminClient() {
  const key =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!configured() || !key) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    key,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export async function session() {
  if (!configured()) return null;
  const supabase = await serverClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { user, supabase } : null;
}
export function fromRow(row: {
  payload: object;
  updated_at: string;
  rev: number;
  goal_id: string | null;
  roadmap_id: string | null;
  folder_id: string | null;
}) {
  return recordSchema.safeParse({
    ...row.payload,
    updatedAt: new Date(row.updated_at).toISOString(),
    rev: row.rev,
    goalId: row.goal_id,
    roadmapId: row.roadmap_id,
    folderId: row.folder_id,
  });
}
export function sameOrigin(request: Request) {
  return (
    request.headers.get("origin") ===
    new URL(process.env.APP_URL || request.url).origin
  );
}
export const failure = (error: string, status: number) =>
  Response.json({ error }, { status });
export async function safeJson(request: Request) {
  try {
    const content = await request.text();
    return content.length <= 560_000 ? (JSON.parse(content) as unknown) : null;
  } catch {
    return null;
  }
}
