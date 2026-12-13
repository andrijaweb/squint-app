import { AppHeader } from "@/components/app-header";
import { requireSession } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user } = await requireSession();

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader user={user} />
      {children}
    </div>
  );
}
