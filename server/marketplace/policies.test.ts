import { describe, expect, it } from "vitest";
import { ObjectId } from "mongodb";
import { isFulfillmentTransitionAllowed, orderHasSeller, validCommissionPercent } from "./policies";

describe("marketplace write policies", () => {
  it("accepts only bounded commission percentages", () => {
    expect(validCommissionPercent(0)).toBe(true);
    expect(validCommissionPercent(100)).toBe(true);
    expect(validCommissionPercent(-0.1)).toBe(false);
    expect(validCommissionPercent(100.01)).toBe(false);
    expect(validCommissionPercent(Number.NaN)).toBe(false);
  });

  it("allows only forward fulfillment transitions", () => {
    expect(isFulfillmentTransitionAllowed("Paid", "Processing")).toBe(true);
    expect(isFulfillmentTransitionAllowed("Processing", "Completed")).toBe(true);
    expect(isFulfillmentTransitionAllowed("Paid", "Completed")).toBe(false);
    expect(isFulfillmentTransitionAllowed("Completed", "Processing")).toBe(false);
    expect(isFulfillmentTransitionAllowed("Cancelled", "Processing")).toBe(false);
  });

  it("enforces seller ownership by immutable account ID or normalized seller email", () => {
    const owner = new ObjectId(); const stranger = new ObjectId();
    expect(orderHasSeller([{ sellerId: owner, sellerEmail: "seller@example.com" }], owner, "seller@example.com")).toBe(true);
    expect(orderHasSeller([{ sellerId: owner }], stranger, "seller@example.com")).toBe(false);
    expect(orderHasSeller([{ sellerEmail: "Seller@Example.com" }], stranger, "seller@example.com")).toBe(true);
    expect(orderHasSeller(null, owner, "seller@example.com")).toBe(false);
  });
});

describe("item fulfillment access and transition policies", () => {
  it("supports only paid-to-processing/cancelled and processing-to-completed/cancelled for lines", () => {
    expect(isFulfillmentTransitionAllowed("Paid", "Processing")).toBe(true);
    expect(isFulfillmentTransitionAllowed("Paid", "Cancelled")).toBe(true);
    expect(isFulfillmentTransitionAllowed("Processing", "Completed")).toBe(true);
    expect(isFulfillmentTransitionAllowed("Completed", "Processing")).toBe(false);
    expect(isFulfillmentTransitionAllowed("Pending Payment", "Processing")).toBe(false);
  });
  it("does not grant one seller ownership of another seller's order line", () => {
    const sellerA = new ObjectId(); const sellerB = new ObjectId();
    expect(orderHasSeller([{ itemId: "line-a", sellerId: sellerA }], sellerA, "a@example.test")).toBe(true);
    expect(orderHasSeller([{ itemId: "line-b", sellerId: sellerB }], sellerA, "a@example.test")).toBe(false);
  });
});
