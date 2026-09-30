import Link from "next/link";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { messages } from "@/lib/messages";
import { LoginForm } from "./login-form";

const t = messages.auth;

export default function LoginPage() {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>{t.loginTitle}</h1>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <LoginForm />
      </CardContent>
      <CardFooter className="gap-1 text-sm text-muted-foreground">
        {t.noAccount}
        <Link href="/register" className="underline underline-offset-4">
          {t.goToRegister}
        </Link>
      </CardFooter>
    </Card>
  );
}
