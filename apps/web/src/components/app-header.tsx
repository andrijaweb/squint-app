import Link from "next/link";
import { Logo } from "@/components/logo";
import { UserMenu } from "@/components/user-menu";
import { initials } from "@/lib/audit-list";

export function AppHeader({ user }: { user: { name: string; email: string } }) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-16 max-w-300 items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/dashboard"
          className="flex h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Logo />
        </Link>
        <UserMenu name={user.name} email={user.email} initials={initials(user.name, user.email)} />
      </div>
    </header>
  );
}
