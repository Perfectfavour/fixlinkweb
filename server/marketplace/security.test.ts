import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { authInternals } from "./auth";
import { verifyPaystackWebhookSignature } from "./payments";

describe("marketplace account security", () => {
  it("normalizes valid emails and rejects malformed or oversized values", () => {
    expect(authInternals.normalizeEmail("  Person@Example.COM ")).toBe("person@example.com");
    expect(authInternals.normalizeEmail("not-an-email")).toBeNull();
    expect(authInternals.normalizeEmail("a".repeat(250) + "@example.com")).toBeNull();
    expect(authInternals.normalizeEmail(null)).toBeNull();
  });

  it("hashes passwords with salted scrypt and verifies only the correct password", async () => {
    const encoded = await authInternals.hashPassword("correct horse battery staple");
    expect(encoded.startsWith("scrypt$")).toBe(true);
    expect(await authInternals.verifyPassword("correct horse battery staple", encoded)).toBe(true);
    expect(await authInternals.verifyPassword("wrong password", encoded)).toBe(false);
    expect(await authInternals.verifyPassword("anything", "invalid")).toBe(false);
  });
});

describe("Paystack webhook signatures", () => {
  const raw = Buffer.from('{"event":"charge.success","data":{"reference":"FLPAY-test"}}');
  const now = 1_800_000_000;

  it("accepts a valid legacy HMAC over the exact raw body", () => {
    const secret = "provider-test-secret";
    const signature = createHmac("sha512", secret).update(raw).digest("hex");
    expect(verifyPaystackWebhookSignature(raw, signature, undefined, secret, now)).toBe(true);
    expect(verifyPaystackWebhookSignature(Buffer.from("different"), signature, undefined, secret, now)).toBe(false);
  });

  it("accepts fresh timestamped v1 signatures and rejects stale or tampered signatures", () => {
    const secret = "webhook_test_secret";
    const timestamp = String(now - 30);
    const signature = createHmac("sha512", secret).update(`${timestamp}.`).update(raw).digest("hex");
    const header = `t=${timestamp},v1=key-1:${signature},v1=key-2:${"0".repeat(128)}`;
    expect(verifyPaystackWebhookSignature(raw, header, secret, undefined, now)).toBe(true);
    expect(verifyPaystackWebhookSignature(raw, `t=${now - 301},v1=key-1:${signature}`, secret, undefined, now)).toBe(false);
    expect(verifyPaystackWebhookSignature(Buffer.from("tampered"), header, secret, undefined, now)).toBe(false);
    expect(verifyPaystackWebhookSignature(raw, `t=${timestamp},v1=key-1:${"z".repeat(128)}`, secret, undefined, now)).toBe(false);
  });
});
