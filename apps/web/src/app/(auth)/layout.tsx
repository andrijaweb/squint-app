import { redirect } from "next/navigation";
import { AuthPanel } from "@/components/auth-panel";
import { Logo } from "@/components/logo";
import { getSession } from "@/lib/session";

/**
 * Login and register: the brand panel and the form side by side from 1024 px up, only the
 * form (with the logo above it) below that.
 */
export default async function AuthLayout({ children }: LayoutProps<"/">) {
  if (await getSession()) redirect("/dashboard");

  return (
    <div className="flex min-h-dvh">
      <AuthPanel />
      <main className="flex flex-1 justify-center px-6 py-12 lg:items-center lg:p-16">
        <div className="flex w-full max-w-[400px] flex-col gap-8">
          <Logo className="lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  );
}
