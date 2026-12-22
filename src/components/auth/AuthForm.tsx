"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthFormState } from "@/app/actions/auth";

const input =
  "mt-1 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base text-stone-900 focus:border-green-700 focus:outline-none focus:ring-2 focus:ring-green-700/30";

function Field(props: { label: string; name: string; type?: string; autoComplete: string; defaultValue?: string; hint?: string }) {
  return (
    <label className="block text-sm font-medium text-stone-800">
      {props.label}
      <input
        name={props.name}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        defaultValue={props.defaultValue}
        required
        className={input}
      />
      {props.hint && <span className="mt-1 block text-xs font-normal text-stone-500">{props.hint}</span>}
    </label>
  );
}

export default function AuthForm({ mode, next }: { mode: "signin" | "signup"; next?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(mode === "signup" ? signUp : signIn, {});
  const v = state.values ?? {};
  const signup = mode === "signup";

  return (
    <form action={action} className="space-y-4" noValidate>
      {signup && (
        <>
          <Field label="Your name" name="name" autoComplete="name" defaultValue={v.name} />
          <Field label="Farm name" name="farmName" autoComplete="organization" defaultValue={v.farmName} />
        </>
      )}
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={v.email} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={signup ? "new-password" : "current-password"}
        hint={signup ? "At least 10 characters." : undefined}
      />
      {next && <input type="hidden" name="next" value={next} />}
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {signup && (
        <p className="text-sm text-stone-600">
          By creating an account, you agree to the{" "}
          <Link href="/terms" className="font-semibold text-green-900 underline">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="font-semibold text-green-900 underline">
            privacy policy
          </Link>
          .
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full rounded-lg bg-green-800 px-5 font-semibold text-white disabled:opacity-60"
      >
        {pending ? (signup ? "Creating account…" : "Signing in…") : signup ? "Create account" : "Sign in"}
      </button>
      <p className="text-center text-sm text-stone-600">
        {signup ? "Already have an account? " : "New here? "}
        <Link href={signup ? "/login" : "/signup"} className="font-semibold text-green-900 underline">
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
