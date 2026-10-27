import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { env } from "@/lib/env";
import { messages } from "@/lib/messages";
import { RegisterForm } from "./register-form";

const t = messages.auth;

export const metadata: Metadata = { title: t.registerTitle };

export default async function RegisterPage() {
  // Read at request time, not at build time, when the variable is not set yet.
  await connection();

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-[-0.01em]">{t.registerTitle}</h1>
        <p className="text-muted-foreground">{t.registerSubtitle}</p>
      </div>
      <RegisterForm inviteRequired={env.SIGNUP_INVITE_CODE !== undefined} />
      <p className="text-sm text-muted-foreground">
        {t.hasAccount}{" "}
        <Link href="/login" className="font-medium text-primary underline underline-offset-3">
          {t.goToLogin}
        </Link>
      </p>
    </>
  );
}
