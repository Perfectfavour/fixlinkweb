import { describe, expect, it } from "vitest";
import { parseUpload, publicUpload } from "./uploads";

describe("protected upload validation", () => {
  it("accepts a real bounded PDF signature and never includes payload in public metadata", () => {
    const upload = parseUpload(`data:application/pdf;base64,${Buffer.from("%PDF-1.4\n").toString("base64")}`, "Registration");
    expect(upload?.mimeType).toBe("application/pdf");
    expect(upload?.sizeBytes).toBeGreaterThan(0);
    expect(publicUpload(upload!)).not.toHaveProperty("data");
  });
  it("rejects mismatched type, malformed data URL, and decoded payloads over 1 MiB", () => {
    expect(() => parseUpload("data:image/png;base64,SGVsbG8=" )).toThrow(/does not match/);
    expect(() => parseUpload("https://example.test/file.png")).toThrow(/data URL/);
    const tooLarge = Buffer.alloc(1024 * 1024 + 1, 1).toString("base64");
    expect(() => parseUpload(`data:application/pdf;base64,${tooLarge}`)).toThrow(/1 MiB/);
  });
  it("rejects invalid base64 and unsupported media types", () => {
    expect(() => parseUpload("data:image/gif;base64,R0lGODlh")).toThrow();
    expect(() => parseUpload("data:image/png;base64,%%%%")).toThrow();
  });
});
