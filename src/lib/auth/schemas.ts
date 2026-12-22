import { z } from "zod";

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254));

export const signUpInput = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  farmName: z.string().trim().min(1, "Enter your farm's name.").max(80),
  email,
  password: z
    .string()
    .min(10, "Use at least 10 characters for your password.")
    .max(200, "That password is too long."),
});

export const signInInput = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(200),
});

/** Only follow same-site paths after sign-in, never another host. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/dashboard";
  return next;
}
