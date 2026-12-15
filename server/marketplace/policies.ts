import type { ObjectId } from "mongodb";

export function validCommissionPercent(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
}

export function isFulfillmentTransitionAllowed(from: unknown, to: unknown): boolean {
  const transitions: Record<string, readonly string[]> = { Paid: ["Processing", "Cancelled"], Processing: ["Completed", "Cancelled"] };
  return typeof from === "string" && typeof to === "string" && Boolean(transitions[from]?.includes(to));
}

export function orderHasSeller(orderItems: unknown, sellerId: ObjectId, sellerEmail: string): boolean {
  if (!Array.isArray(orderItems)) return false;
  return orderItems.some((line) => {
    if (!line || typeof line !== "object") return false;
    const item = line as { sellerId?: ObjectId | null; sellerEmail?: string | null };
    return Boolean(item.sellerId?.equals?.(sellerId) || item.sellerEmail?.toLowerCase() === sellerEmail.toLowerCase());
  });
}
