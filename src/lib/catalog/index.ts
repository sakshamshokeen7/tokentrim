import { MODELS, PROVIDER_INFO } from "./models";
import { tierFor } from "./tiers";
import type { Catalog } from "./types";

export const defaultCatalog: Catalog = {
  models: MODELS,
  providers: PROVIDER_INFO,
  tierOf: tierFor,
};

export * from "./types";
export { MODELS, PROVIDER_INFO, PRICES_CHECKED, getModel } from "./models";
export { tierFor, baseTier, LONG_PROMPT_TOKENS } from "./tiers";
