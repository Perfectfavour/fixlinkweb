import { randomUUID } from "node:crypto";

const MIME_EXT: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export type StoredUpload = { id: string; label: string; filename: string; mimeType: string; sizeBytes: number; data: string; createdAt: Date };
export function parseUpload(input: unknown, labelInput?: unknown): StoredUpload | null {
  if (input === undefined || input === null || input === "") return null;
  if (typeof input !== "string") throw new Error("Upload must be a base64 data URL");
  const match = /^data:(application\/pdf|image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]*={0,2})$/.exec(input);
  if (!match || !match[2] || match[2].length % 4 !== 0) throw new Error("Upload must be a valid PDF, JPEG, PNG, or WebP base64 data URL");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length < 1 || bytes.length > 1024 * 1024 || bytes.toString("base64") !== match[2]) throw new Error("Upload exceeds 1 MiB or has invalid base64 data");
  const mimeType = match[1];
  const signature = mimeType === "application/pdf" ? bytes.subarray(0, 5).toString() === "%PDF-" : mimeType === "image/jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff : mimeType === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
  if (!signature) throw new Error("Upload content does not match its declared file type");
  const label = typeof labelInput === "string" ? labelInput.trim().slice(0, 80) : "Evidence";
  return { id: randomUUID(), label, filename: `upload-${randomUUID()}.${MIME_EXT[mimeType]}`, mimeType, sizeBytes: bytes.length, data: bytes.toString("base64"), createdAt: new Date() };
}
export function publicUpload(upload: StoredUpload) { const { data: _data, ...metadata } = upload; return metadata; }
