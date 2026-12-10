import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import AuthShell from "@/components/auth/AuthShell";

export const metadata: Metadata = { title: "Create an account · Farmers for the Future" };

export default function SignupPage() {
  return (
    <AuthShell title="Create your farm account">
      <AuthForm mode="signup" />
    </AuthShell>
  );
}
