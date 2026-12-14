import { afterEach, describe, expect, it, vi } from "vitest";
import { decrypt, encrypt, hashPassword, newToken, sha256, totpCode, verifyPassword, verifyTotp } from "@/lib/admin/crypto";

// Admin sign-in: passwords (scrypt), authenticator codes (TOTP) and the encrypted
// authenticator secrets (AES-256-GCM). These use node:crypto, which differs
// between Node.js and Cloudflare Workers, so they're worth pinning down.

// RFC 6238 test secret ("12345678901234567890"), in base32.
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

describe("passwords", () => {
  it("verifies the right password and rejects others", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(stored).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("correct horse batterY", stored)).toBe(false);
    expect(await verifyPassword("anything", "not-a-hash")).toBe(false);
  });

  it("salts every hash", async () => {
    expect(await hashPassword("same password")).not.toBe(await hashPassword("same password"));
  });
});

describe("authenticator codes", () => {
  afterEach(() => vi.useRealTimers());

  it("matches the RFC 6238 test vectors", () => {
    // The RFC lists 8-digit codes; apps show the last 6.
    expect(totpCode(RFC_SECRET, Math.floor(59 / 30))).toBe("287082");
    expect(totpCode(RFC_SECRET, Math.floor(1111111109 / 30))).toBe("081804");
    expect(totpCode(RFC_SECRET, Math.floor(2000000000 / 30))).toBe("279037");
  });

  it("accepts the current code and one step either side, with spaces", () => {
    vi.useFakeTimers({ now: 1111111109 * 1000 });
    const step = Math.floor(1111111109 / 30);
    expect(verifyTotp(RFC_SECRET, "081 804")).toBe(true);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 1))).toBe(true);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 1))).toBe(true);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 2))).toBe(false);
    expect(verifyTotp(RFC_SECRET, "12345")).toBe(false);
    expect(verifyTotp(RFC_SECRET, "abcdef")).toBe(false);
  });
});

describe("encrypted secrets", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("round-trips and detects tampering", () => {
    vi.stubEnv("ADMIN_SECRET", "x".repeat(32));
    const sealed = encrypt(RFC_SECRET);
    expect(sealed).not.toContain(RFC_SECRET);
    expect(decrypt(sealed)).toBe(RFC_SECRET);

    const [iv, tag, data] = sealed.split(".");
    const flipped = data!.slice(0, -1) + (data!.endsWith("A") ? "B" : "A");
    expect(() => decrypt([iv, tag, flipped].join("."))).toThrow();
  });

  it("can't be read with a different ADMIN_SECRET", () => {
    vi.stubEnv("ADMIN_SECRET", "x".repeat(32));
    const sealed = encrypt("secret");
    vi.stubEnv("ADMIN_SECRET", "y".repeat(32));
    expect(() => decrypt(sealed)).toThrow();
  });

  it("refuses to run without a long enough ADMIN_SECRET", () => {
    vi.stubEnv("ADMIN_SECRET", "too short");
    expect(() => encrypt("secret")).toThrow(/ADMIN_SECRET/);
  });
});

describe("tokens", () => {
  it("stores only the hash of a token", () => {
    const { token, hash } = newToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hash).toBe(sha256(token));
    expect(hash).not.toBe(token);
  });
});
