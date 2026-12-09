import { NextResponse } from "next/server";
import { configured, serverClient } from "@/lib/server";
import type { EmailOtpType } from "@supabase/supabase-js";
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = new URL(process.env.APP_URL || request.url).origin;
  const code = url.searchParams.get("code");
  const token = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  if (configured()) {
    const supabase = await serverClient();
    const result = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : token &&
          type &&
          ["email", "signup", "recovery", "email_change"].includes(type)
        ? await supabase.auth.verifyOtp({
            token_hash: token,
            type: type as EmailOtpType,
          })
        : null;
    if (result && !result.error)
      return NextResponse.redirect(
        origin +
          (url.searchParams.get("recovery") === "1" || type === "recovery"
            ? "/auth?mode=password"
            : "/workspace"),
      );
  }
  return NextResponse.redirect(origin + "/auth?expired=1");
}
