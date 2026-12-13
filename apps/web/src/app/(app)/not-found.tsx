import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.notFound.title };

export default function NotFound() {
  return <NotFoundView standalone={false} />;
}
