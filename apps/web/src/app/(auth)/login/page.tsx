import type { Metadata } from "next";
import Link from "next/link";
import { messages } from "@/lib/messages";
import { LoginForm } from "./login-form";

const t = messages.auth;

export const metadata: Metadata = { title: t.loginTitle };

export default function LoginPage() {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-[-0.01em]">{t.loginTitle}</h1>
        <p className="text-muted-foreground">{t.loginSubtitle}</p>
      </div>
      <LoginForm />
      <p className="text-sm text-muted-foreground">
        {t.noAccount}{" "}
        <Link href="/register" className="font-medium text-primary underline underline-offset-3">
          {t.goToRegister}
        </Link>
      </p>
    </>
  );
}
