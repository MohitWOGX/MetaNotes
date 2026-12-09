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
  const origin = request.headers.get("origin");
  if (!origin || request.headers.get("sec-fetch-site") === "cross-site") return false;
  try {
    const caller = new URL(origin);
    const target = new URL(request.url);
    if (caller.origin !== origin) return false;
    if (caller.origin === target.origin) return true;
    if (process.env.APP_URL && caller.origin === new URL(process.env.APP_URL).origin) return true;
    const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
    return loopback.has(caller.hostname) && loopback.has(target.hostname) &&
      caller.protocol === target.protocol && caller.port === target.port;
  } catch {
    return false;
  }
}
export const failure = (error: string, status: number) =>
  Response.json({ error }, { status });
export async function boundedBody(request: Request, limit: number) {
  const length = Number(request.headers.get("content-length"));
  if (length > limit) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function safeJson(request: Request) {
  try {
    const body = await boundedBody(request, 560_000);
    return body ? (JSON.parse(new TextDecoder().decode(body)) as unknown) : null;
  } catch {
    return null;
  }
}
