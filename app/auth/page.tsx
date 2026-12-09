import AuthForm from "@/components/auth-form";
import { configured } from "@/lib/server";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; expired?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthForm
      initial={params.mode}
      available={configured()}
      google={process.env.ENABLE_GOOGLE_SIGN_IN === "true"}
      expired={params.expired === "1"}
    />
  );
}
