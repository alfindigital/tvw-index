import { beforeEach, describe, expect, it } from "vitest";
import { IDX_SHARES } from "@/data/idx-shares";
import { loadBasket } from "./storage";

const stored = (stock: object) => {
  localStorage.setItem("idx-basket-v1", JSON.stringify({ stocks: [stock], lastRefresh: null }));
  return loadBasket().stocks[0]?.shares;
};

describe("share counts in saved lists", () => {
  beforeEach(() => localStorage.clear());

  it("replaces a count saved before a stock split", () => {
    expect(stored({ ticker: "RAJA", shares: 4227.0825 })).toBe(IDX_SHARES.RAJA);
    expect(IDX_SHARES.RAJA).toBeGreaterThan(21_000);
  });

  it("keeps hand-typed counts and unknown tickers", () => {
    expect(stored({ ticker: "RAJA", shares: 5, manualShares: true })).toBe(5);
    expect(stored({ ticker: "ZZZZ", shares: 7 })).toBe(7);
  });
});
