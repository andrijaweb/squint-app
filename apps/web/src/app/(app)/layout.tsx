import { AppHeader } from "@/components/app-header";
import { requireSession } from "@/lib/session";

/** Signed-in pages: the header, then each page's own <main> (the start page runs full width). */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user } = await requireSession();

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader user={user} />
      {children}
    </div>
  );
}
