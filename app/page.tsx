import { redirect } from "next/navigation";
import { configured } from "@/lib/server";
import Workspace from "@/components/workspace";
export const dynamic = "force-dynamic";
export default function Page() {
  if (configured()) redirect("/welcome");
  return <Workspace demo />;
}
