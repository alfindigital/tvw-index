// Usage: node scripts/generate-shares.mjs <stocks.json> "<1 Jan 2027>"
// <stocks.json> is the response of the IDX "Daftar Saham" page, opened in a browser:
// https://www.idx.co.id/primary/StockData/GetSecuritiesStock?start=0&length=9999
// Update SHARES_AS_OF in src/lib/site.ts to the same date.
import { readFileSync, writeFileSync } from "node:fs";

const [file, asOf] = process.argv.slice(2);
if (!file || !asOf) throw new Error("Usage: generate-shares.mjs <stocks.json> <as-of date>");

const { data, recordsTotal } = JSON.parse(readFileSync(file, "utf8"));
if (data.length !== recordsTotal) throw new Error(`Got ${data.length} of ${recordsTotal} stocks`);

const lines = data
  .map(({ Code, Shares }) => {
    if (!(Shares > 0)) throw new Error(`Invalid share count for ${Code}`);
    return [Code.trim(), Number((Shares / 1_000_000).toFixed(4))];
  })
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([code, shares]) => `  ${code}: ${shares},`);

writeFileSync(
  "src/data/idx-shares.ts",
  `// AUTO-GENERATED from idx.co.id Daftar Saham (GetSecuritiesStock), ${asOf} — DO NOT EDIT
// Shares dalam satuan juta (millions). Total: ${lines.length} emiten IDX.

export const IDX_SHARES: Record<string, number> = {
${lines.join("\n")}
};

export const IDX_TICKERS: string[] = Object.keys(IDX_SHARES);
`,
);
console.log(`Wrote ${lines.length} tickers`);
