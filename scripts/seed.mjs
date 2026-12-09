// Adds sample records to one explicitly selected user in a local Supabase project.
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const user = process.env.SEED_USER_ID;
if (
  !url ||
  !["127.0.0.1", "localhost"].includes(new URL(url).hostname) ||
  !key ||
  !user
) {
  console.error(
    "Set a local Supabase URL, server secret key, and SEED_USER_ID.",
  );
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const day = new Date().toISOString().slice(0, 10);
const stamp = new Date().toISOString();
for (const [kind, title, status, minutes] of [
  ["task", "Review this week’s priorities", "active", 20],
  ["activity", "Read the project documentation", "done", 35],
  ["note", "First workspace note", "active", 0],
]) {
  const id = crypto.randomUUID();
  const payload = {
    id,
    kind,
    title,
    status,
    date: day,
    minutes,
    createdAt: stamp,
    updatedAt: stamp,
  };
  const result = await db
    .from("workspace_entries")
    .insert({
      id,
      user_id: user,
      kind,
      title,
      status,
      entry_date: day,
      payload,
    });
  if (result.error) {
    console.error("Seed failed:", result.error.code);
    process.exit(1);
  }
}
console.log("Added sample records to the selected local user.");
