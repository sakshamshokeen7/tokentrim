import { getModel, PROVIDER_INFO } from "../catalog";
import type { LeverId, Plan } from "../engine";

export interface Guide {
  text: string;
  url: string;
}

/**
 * Where to read how to make a change, from the provider's own docs. Routing has none: no
 * provider documents it, and the "Try a small model first" tip covers how to start.
 */
export function guideFor(lever: LeverId, plan: Plan): Guide | undefined {
  const model = getModel(plan.primaryModelId);
  if (!model) return undefined;
  const provider = PROVIDER_INFO[model.provider];

  switch (lever) {
    case "downgrade":
      return { text: `${model.name}'s model page`, url: model.context.sourceUrl };
    case "caching":
      return { text: `How caching works on ${provider.name}`, url: provider.cachingUrl };
    case "batch":
      if (model.timeOfDay) return { text: `${provider.name}'s off-peak prices`, url: provider.pricingUrl };
      return provider.batchUrl ? { text: `How ${provider.name}'s Batch API works`, url: provider.batchUrl } : undefined;
    case "routing":
      return undefined;
  }
}
