import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  if (await getSession()) redirect("/dashboard");

  return <main className="flex min-h-screen items-center justify-center p-4">{children}</main>;
}
