import { beforeEach, describe, expect, it, vi } from "vitest";

const { products, accounts } = vi.hoisted(() => ({
  products: { findOne: vi.fn() },
  accounts: { findOne: vi.fn() },
}));

vi.mock("./mongo", () => ({
  mongoCollection: (name: string) => Promise.resolve(name === "products" ? products : accounts),
}));

import { resolveProductConversationPeer } from "./community";
import { isVerifiedPaystackPayment } from "./payments";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("contextual product chat recipient resolution", () => {
  it("resolves the active product's seller without asking the buyer for a seller email", async () => {
    const seller = { email: "seller@fixlink.test", name: "Parts seller" };
    products.findOne.mockResolvedValue({ id: "FL-1048", status: "active", sellerEmail: "Seller@FixLink.Test" });
    accounts.findOne.mockResolvedValue(seller);

    await expect(resolveProductConversationPeer({ role: "buyer", email: "buyer@fixlink.test" }, "FL-1048"))
      .resolves.toBe(seller);
    expect(products.findOne).toHaveBeenCalledWith({ id: "FL-1048", status: "active" });
    expect(accounts.findOne).toHaveBeenCalledWith({ email: "seller@fixlink.test", status: { $ne: "suspended" } });
  });

  it("does not allow a seller to start a product conversation through this buyer contact flow", async () => {
    products.findOne.mockResolvedValue({ id: "FL-1048", status: "active", sellerEmail: "seller@fixlink.test" });

    await expect(resolveProductConversationPeer({ role: "seller", email: "other@fixlink.test" }, "FL-1048"))
      .resolves.toBeNull();
    expect(accounts.findOne).not.toHaveBeenCalled();
  });

  it("does not create a self-conversation for the listing owner", async () => {
    products.findOne.mockResolvedValue({ id: "FL-1048", status: "active", sellerEmail: "Seller@FixLink.Test" });

    await expect(resolveProductConversationPeer({ role: "buyer", email: "seller@fixlink.test" }, "FL-1048"))
      .resolves.toBeNull();
    expect(accounts.findOne).not.toHaveBeenCalled();
  });

  it("ignores inactive or missing products", async () => {
    products.findOne.mockResolvedValue(null);

    await expect(resolveProductConversationPeer({ role: "buyer", email: "buyer@fixlink.test" }, "FL-1048"))
      .resolves.toBeNull();
    expect(accounts.findOne).not.toHaveBeenCalled();
  });
});

describe("Paystack payment recheck verification", () => {
  const valid = { status: "success", reference: "FLPAY-12345678", amount: 125_000_00, currency: "NGN" };

  it("accepts only a successful transaction with the exact reference, NGN currency, and order amount", () => {
    expect(isVerifiedPaystackPayment(valid, "FLPAY-12345678", 125_000)).toBe(true);
  });

  it.each([
    ["pending status", { ...valid, status: "pending" }],
    ["mismatched reference", { ...valid, reference: "FLPAY-87654321" }],
    ["mismatched amount", { ...valid, amount: valid.amount - 1 }],
    ["wrong currency", { ...valid, currency: "USD" }],
  ])("rejects a transaction with %s", (_reason, data) => {
    expect(isVerifiedPaystackPayment(data, "FLPAY-12345678", 125_000)).toBe(false);
  });
});
