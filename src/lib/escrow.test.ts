import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  calculateEscrowBreakdown,
  calculatePlatformFee,
  generateShortCode,
  normalizeKenyanPhone,
} from "./escrow.ts";

describe("calculatePlatformFee & calculateEscrowBreakdown", () => {
  it("charges 0 fee when order amount is <= KES 1,059", () => {
    assert.equal(calculatePlatformFee(1059), 0);
    const result = calculateEscrowBreakdown(859, 200, "buyer");
    assert.equal(result.subtotalKes, 1059);
    assert.equal(result.payondropFeeKes, 0);
    assert.equal(result.buyerFeeKes, 0);
    assert.equal(result.sellerFeeKes, 0);
    assert.equal(result.buyerTotalKes, 1059);
    assert.equal(result.sellerPayoutKes, 1059);
  });

  it("computes 0.8% fee and deducts from seller when seller pays", () => {
    assert.equal(calculatePlatformFee(1060), 8);
    const result = calculateEscrowBreakdown(4800, 200, "seller");
    // 0.8% of 5000 = 40
    assert.equal(result.subtotalKes, 5000);
    assert.equal(result.payondropFeeKes, 40);
    assert.equal(result.buyerFeeKes, 0);
    assert.equal(result.sellerFeeKes, 40);
    assert.equal(result.buyerTotalKes, 5000);
    assert.equal(result.sellerPayoutKes, 4960);
  });

  it("splits odd-numbered 0.8% fee 50-50 cleanly without losing a shilling", () => {
    const result = calculateEscrowBreakdown(5000, 100, "split");
    // 0.8% of 5100 = 40.8 -> 41
    assert.equal(result.payondropFeeKes, 41);
    assert.equal(result.buyerFeeKes, 21);
    assert.equal(result.sellerFeeKes, 20);
    assert.equal(result.buyerFeeKes + result.sellerFeeKes, 41);
    assert.equal(result.buyerTotalKes, 5121);
    assert.equal(result.sellerPayoutKes, 5080);
  });
});

describe("generateShortCode", () => {
  it("generates a 5-character lowercase alphanumeric code by default", () => {
    const code = generateShortCode();
    assert.match(code, /^[a-z0-9]{5}$/);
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
