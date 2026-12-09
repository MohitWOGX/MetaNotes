import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const secret =
  process.env.SUPABASE_SECRET_KEY?.trim() ||
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!url || !publishable) {
  stop("Add your Project URL and publishable key to .env.local.");
}

let project;
try {
  project = new URL(url);
  const local = ["localhost", "127.0.0.1"].includes(project.hostname);
  if (
    (project.protocol !== "https:" &&
      !(local && project.protocol === "http:")) ||
    project.username ||
    project.password ||
    project.pathname !== "/" ||
    project.search ||
    project.hash
  ) {
    throw new Error("Invalid project URL");
  }
} catch {
  stop(
    "Use the Supabase Project URL, such as https://your-project.supabase.co.",
  );
}

if (publishable.startsWith("sb_secret_")) {
  stop(
    "The publishable setting contains a server secret. Move it to SUPABASE_SECRET_KEY.",
  );
}

try {
  const auth = await fetch(new URL("/auth/v1/settings", project), {
    headers: { apikey: publishable },
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!auth.ok)
    stop(
      `Supabase Auth rejected the project URL or publishable key (HTTP ${auth.status}).`,
    );
} catch {
  stop("Could not reach Supabase Auth. Check the Project URL and network.");
}

console.log("Supabase Auth accepted the publishable key.");
if (!secret)
  stop(
    "Add the server-only secret key to verify the database and private storage.",
  );
if (secret.startsWith("sb_publishable_"))
  stop("Use the Supabase secret key in SUPABASE_SECRET_KEY.");

const admin = createClient(project.origin, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        redirect: "error",
        signal: init?.signal
          ? AbortSignal.any([init.signal, AbortSignal.timeout(8000)])
          : AbortSignal.timeout(8000),
      }),
  },
});

const [entries, usage, storage] = await Promise.all([
  admin.from("workspace_entries").select("id, search_document").limit(0),
  admin.from("ai_daily_usage").select("user_id").limit(0),
  admin.storage.getBucket("attachments"),
]);
if (
  [entries.error?.code, usage.error?.code].some((code) =>
    ["PGRST205", "42703"].includes(code),
  )
) {
  stop(
    "The MetaNotes database migrations have not been fully applied to this project.",
  );
}
if (entries.error || usage.error) {
  stop(
    "Could not verify the workspace tables. Confirm the secret key belongs to this project and apply the MetaNotes migrations.",
  );
}
if (storage.error || storage.data?.public !== false) {
  stop(
    "Could not verify the private attachments bucket. Check the migration and bucket settings.",
  );
}
console.log(
  "Workspace tables, full-text search, and the private attachments bucket are reachable.",
);
