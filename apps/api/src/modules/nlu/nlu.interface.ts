export interface CatalogItem {
  id: string; name: string; aliases: string[];
  priceMinor: number; stockQty: number; trackStock: boolean;
}

export interface CustomerContext {
  id: string;
  openOrderRefs: string[];
}

export type ParsedIntent =
  | { kind: 'ORDER'; lines: { productId: string; productName: string; qty: number }[]; confidence: number; unmatched: string[]; matchedPhrases: string[] }
  | { kind: 'ORDER_STATUS'; orderRef?: string; confidence: number }
  | { kind: 'AVAILABILITY'; productIds: string[]; confidence: number }
  | { kind: 'MENU'; confidence: number }
  | { kind: 'GREETING'; confidence: number }
  | { kind: 'UNKNOWN'; confidence: number };

/**
 * v1 is RulesEngine. v3 is LlmEngine. Same interface, same output type —
 * the dashboard, the human queue and the escalation path never change.
 */
export abstract class NluEngine {
  abstract parse(input: {
    text: string;
    catalog: CatalogItem[];
    customer?: CustomerContext;
  }): Promise<ParsedIntent>;
}

/** Below this, no auto-reply beyond an acknowledgement and it goes to a human. */
export const HUMAN_THRESHOLD = 0.7;
