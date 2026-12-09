import { z } from "zod";
import { recordSchema } from "@/lib/model";
import { failure, fromRow, safeJson, sameOrigin, session } from "@/lib/server";

export async function GET(request: Request) {
  const auth = await session();
  if (!auth) return failure("Sign in to access your workspace.", 401);
  const url = new URL(request.url);
  const search = url.searchParams.get("q")?.trim().slice(0, 100);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  const offset =
    Number.isSafeInteger(rawOffset) && rawOffset > 0 ? rawOffset : 0;
  const size = search ? 30 : 250;
  let query = auth.supabase
    .from("workspace_entries")
    .select("payload,updated_at,rev,goal_id,roadmap_id,folder_id")
    .eq("user_id", auth.user.id);
  if (search)
    query = query
      .neq("status", "trash")
      .neq("kind", "settings")
      .textSearch("search_document", search, {
        type: "websearch",
        config: "simple",
      });
  const { data, error } = await query
    .order("id")
    .range(offset, offset + size - 1);
  if (error) return failure("Could not load workspace records.", 500);
  const entries = data.flatMap((row) => {
    const entry = fromRow(row);
    return entry.success ? [entry.data] : [];
  });
  return Response.json({
    entries,
    next: !search && data.length === size ? offset + size : null,
  });
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure("Invalid request origin.", 403);
  const auth = await session();
  if (!auth) return failure("Your session has expired. Sign in again.", 401);
  const result = recordSchema.safeParse(await safeJson(request));
  if (!result.success)
    return failure(result.error.issues[0]?.message ?? "Invalid record.", 400);
  const { data, error } = await auth.supabase.rpc("save_entry", {
    doc: result.data,
  });
  if (error)
    return failure(
      error.code === "40001"
        ? "This record changed in another tab. Reload the workspace before saving again."
        : error.code === "23505"
          ? "A record already exists for this day or source."
          : "Could not save the record.",
      ["40001", "23505"].includes(error.code) ? 409 : 500,
    );
  const entry = fromRow(Array.isArray(data) ? data[0] : data);
  return entry.success
    ? Response.json(entry.data)
    : failure("The saved record could not be read.", 500);
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return failure("Invalid request origin.", 403);
  const auth = await session();
  if (!auth) return failure("Sign in to delete records.", 401);
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return failure("Invalid record identifier.", 400);
  const { data, error } = await auth.supabase
    .from("workspace_entries")
    .delete()
    .eq("id", id.data)
    .eq("user_id", auth.user.id)
    .eq("status", "trash")
    .select("id");
  if (error) return failure("Could not delete record.", 500);
  return data.length
    ? new Response(null, { status: 204 })
    : failure("Move the record to trash before deleting it permanently.", 404);
}
