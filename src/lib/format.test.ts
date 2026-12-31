import { describe, expect, it } from "vitest";
import { parsePriceInput } from "./format";

describe("parsePriceInput", () => {
  it.each([
    { input: "23.750,00", expected: 23750 },
    { input: "23.750,00 ", expected: 23750 },
    { input: "23,750.00", expected: 23750 },
    { input: "23750.00", expected: 23750 },
    { input: "Rp 23.750,00", expected: 23750 },
    { input: "23.750", expected: 23750 },
    { input: "23,750", expected: 23750 },
    { input: "23750", expected: 23750 },
  ])("parses pasted price $input", ({ input, expected }) => {
    expect(parsePriceInput(input, true)).toBe(expected);
  });

  it("keeps all digits for typing and deletion", () => {
    expect(parsePriceInput("23,75")).toBe(2375);
    expect(parsePriceInput("23,75", true)).toBe(23);
  });
});
