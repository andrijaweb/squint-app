import type { Metadata } from "next";
import "./globals.css";
import { Geist, Geist_Mono } from "next/font/google";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

// latin-ext holds č, ć, đ, š and ž; without preloading it Serbian text shows up late.
const geist = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: { default: messages.appName, template: `%s · ${messages.appName}` },
  description: "UI/UX audit of a website",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sr" className={cn("font-sans", geist.variable, geistMono.variable)}>
      <body>{children}</body>
    </html>
  );
}
