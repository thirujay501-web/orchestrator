export type ProfitSplit = {
  realizedNetProfitCents: number;
  taxReserveCents: number;
  reinvestCents: number;
  bmoPendingCents: number;
};

/** Split realized CAD profit after the tax reserve, rounding down the reinvestment half. */
export function allocateRealizedProfit(realizedNetProfitCents: number, taxReserveCents: number): ProfitSplit {
  if (!Number.isSafeInteger(realizedNetProfitCents) || realizedNetProfitCents <= 0) {
    throw new Error("Realized net profit must be a positive integer number of cents.");
  }
  if (!Number.isSafeInteger(taxReserveCents) || taxReserveCents < 0 || taxReserveCents > realizedNetProfitCents) {
    throw new Error("Tax reserve must be an integer between zero and realized net profit.");
  }
  const distributable = realizedNetProfitCents - taxReserveCents;
  const reinvestCents = Math.floor(distributable / 2);
  const bmoPendingCents = distributable - reinvestCents;
  return { realizedNetProfitCents, taxReserveCents, reinvestCents, bmoPendingCents };
}
