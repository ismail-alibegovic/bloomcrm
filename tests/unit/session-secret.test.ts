import { describe, expect, it } from "vitest";
import { getSessionSecretKey } from "../../src/lib/auth/session-secret";

describe("session secret configuration", () => {
  it.each([undefined, "short", "replace-with-at-least-32-character-random-secret",
    "dentora-fallback-dev-secret-do-not-use-in-production-32b"])("rejects a missing, weak, or known secret in production: %s", (AUTH_SECRET) => {
    expect(() => getSessionSecretKey({ NODE_ENV: "production", AUTH_SECRET })).toThrow("AUTH_SECRET");
  });
  it("accepts a configured production secret", () => {
    const s = "vRx1TQAb5HM8Q2xz4LzUbbV6wZsVNEfe27CHFHiiKzU";
    expect(new TextDecoder().decode(getSessionSecretKey({ NODE_ENV: "production", AUTH_SECRET: s }))).toBe(s);
  });
});
