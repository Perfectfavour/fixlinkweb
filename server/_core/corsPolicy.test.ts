import { describe, expect, it } from "vitest";
import { configuredCorsOrigins, isCorsOriginAllowed } from "./corsPolicy";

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
