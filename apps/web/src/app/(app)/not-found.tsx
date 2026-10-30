import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.notFound.title };

/** notFound() in a signed-in page (an audit that does not exist or is not the user's). */
export default function NotFound() {
  return <NotFoundView standalone={false} />;
}
