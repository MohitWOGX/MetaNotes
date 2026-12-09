import { boundedBody, configured, failure, sameOrigin, serverClient } from "@/lib/server";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure("Invalid request origin.", 403);
  const origin = request.headers.get("origin")!;
  const expired = () => NextResponse.redirect(new URL("/auth?expired=1", origin), 303);
  const body = await boundedBody(request, 4096).catch(() => null);
  if (!body || !configured()) return expired();
  const token = new URLSearchParams(new TextDecoder().decode(body)).get("token_hash");
  if (!token || !/^[A-Za-z0-9_-]{16,256}$/.test(token)) return expired();
  const supabase = await serverClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: token, type: "email" });
  return error ? expired() : NextResponse.redirect(new URL("/workspace", origin), 303);
}
