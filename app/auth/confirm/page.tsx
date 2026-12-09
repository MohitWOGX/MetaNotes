import Link from "next/link";
import { MetaMark } from "@/components/meta-mark";

export default async function ConfirmEmail({ searchParams }: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  const { token_hash } = await searchParams;
  const token = typeof token_hash === "string" && /^[A-Za-z0-9_-]{16,256}$/.test(token_hash) ? token_hash : "";
  return (
    <div className="auth-page">
      <section className="panel auth-card">
        <Link className="brand" href="/welcome"><span className="brand-mark"><MetaMark size={20} /></span>MetaNotes</Link>
        <h1>Verify your email</h1>
        {token ? (
          <>
            <p>Confirm your email address to open your MetaNotes workspace.</p>
            <form action="/api/auth/confirm" method="post">
              <input type="hidden" name="token_hash" value={token} />
              <button type="submit" className="button primary">Verify email</button>
            </form>
          </>
        ) : (
          <p>This link is incomplete. You can request a new verification email on the <Link href="/auth">sign-in page</Link>.</p>
        )}
      </section>
    </div>
  );
}
