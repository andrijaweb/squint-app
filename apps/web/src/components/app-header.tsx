import Link from "next/link";
import { Logo } from "@/components/logo";
import { UserMenu } from "@/components/user-menu";
import { initials } from "@/lib/audit-list";

/** The header of every signed-in page: the logo (back to the start page) and the account menu. */
export function AppHeader({ user }: { user: { name: string; email: string } }) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* h-11: the link must be a 44 px target, the logo alone is 32 px tall. */}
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
