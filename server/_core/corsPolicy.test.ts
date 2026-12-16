import { describe, expect, it } from "vitest";
import { configuredCorsOrigins, isCorsOriginAllowed, sameOriginFromProxy } from "./corsPolicy";

describe("exact-origin CORS policy", () => {
  const configured = configuredCorsOrigins("https://fixlinkweb.vercel.app, https://preview.example");
  it("allows only exact configured origins and exact same-origin requests", () => {
    expect(isCorsOriginAllowed("https://fixlinkweb.vercel.app", configured, undefined)).toBe(true);
    expect(isCorsOriginAllowed("https://preview.example", configured, undefined)).toBe(true);
    expect(isCorsOriginAllowed("https://fixlinkweb.vercel.app.evil.test", configured, undefined)).toBe(false);
    expect(isCorsOriginAllowed("https://evil.test", configured, "https://fixlinkweb.vercel.app")).toBe(false);
    expect(isCorsOriginAllowed("https://fixlinkweb.vercel.app", configured, "https://fixlinkweb.vercel.app")).toBe(true);
  });
  it("does not use a wildcard and allows non-CORS requests", () => {
    expect(configured.has("*")).toBe(false);
    expect(isCorsOriginAllowed(undefined, configured, undefined)).toBe(true);
  });
});

describe("reverse-proxy same-origin resolution", () => {
  it("uses the forwarded public host while preserving the trusted request protocol", () => {
    const sameOrigin = sameOriginFromProxy("https", "fixlink-internal:3000", "fixlinkweb.vercel.app");
    expect(sameOrigin).toBe("https://fixlinkweb.vercel.app");
    expect(isCorsOriginAllowed("https://fixlinkweb.vercel.app", new Set(), sameOrigin)).toBe(true);
  });

  it("uses the first forwarded host and falls back to the direct host", () => {
    expect(sameOriginFromProxy("https:", "internal:3000", "preview.example, proxy.internal")).toBe("https://preview.example");
    expect(sameOriginFromProxy("http", "localhost:3000")).toBe("http://localhost:3000");
    expect(sameOriginFromProxy("https", undefined)).toBeUndefined();
  });
});
