import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateEscrowBreakdown,
  calculatePlatformFee,
  generateShortCode,
  normalizeKenyanPhone,
} from "./escrow.ts";

describe("calculatePlatformFee & calculateEscrowBreakdown", () => {
  it("charges 0 platform & gateway fee when item <= 499 and subtotal <= 500", () => {
    assert.equal(calculatePlatformFee(499), 0);
    const result = calculateEscrowBreakdown(400, 100);
    assert.equal(result.subtotalKes, 500);
    assert.equal(result.gatewayFeeKes, 0);
    assert.equal(result.platformFeeKes, 0);
    assert.equal(result.buyerTotalKes, 500);
    assert.equal(result.sellerPayoutKes, 500);
  });

  it("computes Kopo Kopo 0.55% collection fee + buyer-paid 0.8% platform fee", () => {
    assert.equal(calculatePlatformFee(500), 4);
    const result = calculateEscrowBreakdown(4800, 200);
    // 0.8% of 4800 = 38; ceil(5000 * 0.0055) = 28
    assert.equal(result.subtotalKes, 5000);
    assert.equal(result.platformFeeKes, 38);
    assert.equal(result.gatewayFeeKes, 28);
    assert.equal(result.buyerTotalKes, 5066);
    assert.equal(result.sellerPayoutKes, 5000);
  });

  it("caps Kopo Kopo collection fee at KES 200 for large orders", () => {
    const result = calculateEscrowBreakdown(40000, 500);
    assert.equal(result.gatewayFeeKes, 200);
    assert.equal(result.platformFeeKes, 320);
    assert.equal(result.buyerTotalKes, 41020);
  });
});

describe("generateShortCode", () => {
  it("generates a 6-character lowercase alphanumeric code by default", () => {
    const code = generateShortCode();
    assert.match(code, /^[a-z0-9]{6}$/);
  });
});

describe("normalizeKenyanPhone", () => {
  it("normalizes 07..., +2547..., and 2547... formats", () => {
    assert.equal(normalizeKenyanPhone("0712345678"), "254712345678");
    assert.equal(normalizeKenyanPhone("+254 712-345-678"), "254712345678");
    assert.equal(normalizeKenyanPhone("254112345678"), "254112345678");
  });

  it("returns null for invalid numbers", () => {
    assert.equal(normalizeKenyanPhone("12345"), null);
    assert.equal(normalizeKenyanPhone("254812345678"), null);
  });
});
