import Link from "next/link";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { messages } from "@/lib/messages";
import { RegisterForm } from "./register-form";

const t = messages.auth;

export default function RegisterPage() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>{t.registerTitle}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <RegisterForm />
      </CardContent>
      <CardFooter className="gap-1 text-sm text-muted-foreground">
        {t.hasAccount}
        <Link href="/login" className="underline underline-offset-4">
          {t.goToLogin}
        </Link>
      </CardFooter>
    </Card>
  );
}
