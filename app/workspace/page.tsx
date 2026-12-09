import { redirect } from "next/navigation";
import { session } from "@/lib/server";
import Workspace from "@/components/workspace";
export default async function Page() {
  const auth = await session();
  if (!auth) redirect("/auth");
  return <Workspace email={auth.user.email ?? ""} />;
}
