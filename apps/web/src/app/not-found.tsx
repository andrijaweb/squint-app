import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.notFound.title };

/** Unknown addresses: no layout but the root one, so the page brings its own logo. */
export default function NotFound() {
  return <NotFoundView standalone />;
}
