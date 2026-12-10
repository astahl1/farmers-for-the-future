import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import AuthShell from "@/components/auth/AuthShell";
import { safeNext } from "@/lib/auth/schemas";

export const metadata: Metadata = { title: "Sign in · Farmers for the Future" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <AuthShell title="Sign in">
      <Suspense fallback={<AuthForm mode="signin" />}>
        <LoginForm searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <AuthForm mode="signin" next={typeof next === "string" ? safeNext(next) : undefined} />;
}
