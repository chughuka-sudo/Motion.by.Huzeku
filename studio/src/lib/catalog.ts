import catalog from "../../config/iishko-models.json";

export type ModelEntry = {
  id: string;
  name: string;
  family: string;
  context_window: number | null;
  max_input_tokens: number | null;
  max_output_tokens: number | null;
  context_scope: string;
  metadata_source: string | null;
  gateway_verified: boolean;
  price_in_per_1m_usd: number | null;
  price_out_per_1m_usd: number | null;
  min_rank: number;
  recommended: boolean;
};

export const iishkoCatalog = catalog as {
  gateway: string;
  base_url: string;
  scope: string;
  your_rank: number;
  rank_name: string;
  available_count: number;
  pricing_unit: string;
  pricing_scope: string;
  note: string;
  models: ModelEntry[];
};

export function findModel(modelId: string) {
  return iishkoCatalog.models.find(model => model.id === modelId);
}

export function formatModelPrice(value: number | null) {
  return value === null ? "unknown" : `$${value.toLocaleString("en-US", { maximumFractionDigits: 6 })} / 1M`;
}
