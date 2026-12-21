import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";
import { FailureLimiter } from "./rateLimit";
import { safeNext, signInInput, signUpInput } from "./schemas";

// Small scrypt cost so the tests stay fast; production uses the default.
const fast = { N: 1024, r: 8, p: 1 };

describe("passwords", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const stored = await hashPassword("corn and beans 2027", fast);
    expect(stored.startsWith("scrypt$1024$8$1$")).toBe(true);
    expect(await verifyPassword("corn and beans 2027", stored)).toBe(true);
    expect(await verifyPassword("corn and beans 2028", stored)).toBe(false);
  });

  it("salts each hash", async () => {
    expect(await hashPassword("same password", fast)).not.toBe(await hashPassword("same password", fast));
  });

  it("rejects a malformed stored hash", async () => {
    expect(await verifyPassword("x", "plaintext")).toBe(false);
  });
});

describe("FailureLimiter", () => {
  it("blocks after the limit and forgets after the window", () => {
    const limiter = new FailureLimiter(3, 1000);
    for (let i = 0; i < 3; i++) limiter.fail("a", i);
    expect(limiter.blocked("a", 10)).toBe(true);
    expect(limiter.blocked("b", 10)).toBe(false);
    expect(limiter.blocked("a", 1500)).toBe(false);
  });
});

describe("sign-in inputs", () => {
  it("lowercases email and requires a 10-character password", () => {
    const ok = signUpInput.safeParse({ name: "Sam", farmName: "Ridge", email: " Sam@Example.COM ", password: "0123456789" });
    expect(ok.success && ok.data.email).toBe("sam@example.com");
    expect(signUpInput.safeParse({ name: "Sam", farmName: "Ridge", email: "sam@example.com", password: "short" }).success).toBe(false);
    expect(signInInput.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  });

  it("only redirects to same-site paths", () => {
    expect(safeNext("/fields/abc")).toBe("/fields/abc");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("/\\evil.example")).toBe("/dashboard");
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext(undefined)).toBe("/dashboard");
  });
});
