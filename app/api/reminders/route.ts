import { timingSafeEqual } from "node:crypto";
import { adminClient, failure } from "@/lib/server";
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const candidate = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (
    !secret ||
    candidate.length !== expected.length ||
    !timingSafeEqual(candidate, expected)
  )
    return failure("Unauthorized.", 401);
  const admin = adminClient();
  if (!admin)
    return failure("Supabase service credentials are unavailable.", 503);
  const { data, error } = await admin.rpc("deliver_workspace_reminders");
  return error
    ? failure("Reminder delivery failed.", 500)
    : Response.json({ created: data });
}
