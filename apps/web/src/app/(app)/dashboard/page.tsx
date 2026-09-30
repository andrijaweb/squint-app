import { messages } from "@/lib/messages";
import { requireSession } from "@/lib/session";

export default async function DashboardPage() {
  // Checked here as well as in the layout, because layouts are not re-rendered on every
  // client-side navigation.
  await requireSession();

  return <h1 className="text-2xl font-semibold">{messages.dashboard.title}</h1>;
}
