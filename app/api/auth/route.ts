import { z } from "zod";
import {
  adminClient,
  configured,
  failure,
  safeJson,
  sameOrigin,
  serverClient,
  session,
} from "@/lib/server";

const schema = z.object({
  action: z.enum([
    "signin",
    "signup",
    "reset",
    "password",
    "signout",
    "google",
    "delete",
    "email",
  ]),
  email: z.email().optional(),
  password: z.string().min(8).max(128).optional(),
});
export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure("Invalid request origin.", 403);
  if (!configured())
    return failure(
      "This installation needs Supabase credentials before it can create accounts.",
      503,
    );
  const input = schema.safeParse(await safeJson(request));
  if (!input.success)
    return failure(
      "Enter a valid email address and a password of at least eight characters.",
      400,
    );
  const { action, email, password } = input.data;
  const origin = new URL(process.env.APP_URL || request.url).origin;
  const callback = origin + "/auth/callback";
  const supabase = await serverClient();
  if (action === "signout") {
    await supabase.auth.signOut();
    return Response.json({});
  }
  if (action === "google") {
    if (process.env.ENABLE_GOOGLE_SIGN_IN !== "true")
      return failure("Google sign-in is unavailable.", 400);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback },
    });
    return error
      ? failure("Could not start Google sign-in.", 400)
      : Response.json({ url: data.url });
  }
  if (action === "delete") {
    const auth = await session();
    const admin = adminClient();
    if (!auth) return failure("Sign in to delete your account.", 401);
    if (!admin)
      return failure(
        "Account deletion requires the configured Supabase service key.",
        503,
      );
    const bucket = admin.storage.from("attachments");
    for (let batch = 0; batch < 100; batch++) {
      const listing = await bucket.list(auth.user.id, { limit: 100 });
      if (listing.error)
        return failure("Could not list account attachments.", 500);
      if (!listing.data.length) break;
      const removed = await bucket.remove(
        listing.data.map((file) => auth.user.id + "/" + file.name),
      );
      if (removed.error || batch === 99)
        return failure(
          "Could not finish removing account attachments. You can retry.",
          500,
        );
    }
    const { error } = await admin.auth.admin.deleteUser(auth.user.id);
    if (error)
      return failure(
        "Could not complete deletion. Your account is still available.",
        500,
      );
    await supabase.auth.signOut({ scope: "local" });
    return Response.json({});
  }
  if (action === "password" || action === "email") {
    if (!(await session()))
      return failure("Sign in to update your account.", 401);
    const attributes =
      action === "password" && password
        ? { password }
        : action === "email" && email
          ? { email }
          : null;
    if (!attributes) return failure("Enter a valid value.", 400);
    const { error } = await supabase.auth.updateUser(attributes, {
      emailRedirectTo: callback,
    });
    return error
      ? failure("Could not update the account. Sign in again and retry.", 400)
      : Response.json({});
  }
  if (action === "reset" && email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: callback + "?recovery=1",
    });
    return error
      ? failure("Could not send the reset request. Please retry later.", 400)
      : Response.json({});
  }
  if (!email || !password)
    return failure("Enter an email address and password.", 400);
  const result =
    action === "signup"
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback },
        })
      : await supabase.auth.signInWithPassword({ email, password });
  if (result.error)
    return failure(
      action === "signup"
        ? "Could not register. Check the details or try signing in."
        : "Sign-in failed. Check your credentials and email verification.",
      400,
    );
  return Response.json({ signedIn: Boolean(result.data.session) });
}
