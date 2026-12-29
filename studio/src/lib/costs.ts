export type TokenCost = {
  inputCostUsd: number | null;
  outputCostUsd: number | null;
  totalCostUsd: number | null;
  status: "known" | "unknown";
};

/** Uses USD per one million tokens. Null prices remain explicitly unknown. */
export function calculateTokenCost(
  inputTokens: number,
  outputTokens: number,
  inputPricePerMillion: number | null,
  outputPricePerMillion: number | null
): TokenCost {
  if (
    inputPricePerMillion === null ||
    outputPricePerMillion === null ||
    !Number.isFinite(inputPricePerMillion) ||
    !Number.isFinite(outputPricePerMillion)
  ) {
    return { inputCostUsd: null, outputCostUsd: null, totalCostUsd: null, status: "unknown" };
  }
  if (
    !Number.isFinite(inputTokens) || inputTokens < 0 ||
    !Number.isFinite(outputTokens) || outputTokens < 0 ||
    inputPricePerMillion < 0 || outputPricePerMillion < 0
  ) {
    throw new RangeError("Token counts and reference prices must be finite non-negative values");
  }
  const inputCostUsd = (inputTokens * inputPricePerMillion) / 1_000_000;
  const outputCostUsd = (outputTokens * outputPricePerMillion) / 1_000_000;
  return {
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: inputCostUsd + outputCostUsd,
    status: "known"
  };
}
