import { Injectable } from '@nestjs/common';
import { CatalogItem, NluEngine, ParsedIntent } from './nlu.interface';

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  a: 1, an: 1, couple: 2, half: 1, dozen: 12,
};

const NOISE = new Set([
  'please', 'pls', 'abeg', 'good', 'morning', 'afternoon', 'evening', 'hello', 'hi', 'hey',
  'i', 'me', 'my', 'want', 'need', 'give', 'send', 'order', 'buy', 'get', 'like', 'would',
  'and', 'plus', 'with', 'for', 'the', 'some', 'of', 'to', 'ok', 'okay', 'boss', 'madam',
  'sending', 'momo', 'now', 'today', 'thanks', 'thank', 'you', 'chale', 'da', 'be', 'is', 'are',
]);

const STATUS_HINTS = ['where', 'reach', 'ready', 'status', 'coming', 'left', 'far', 'done', 'track'];
const MENU_HINTS = ['menu', 'what do you have', 'price list', 'wetin you get', 'options'];
const AVAIL_HINTS = ['do you have', 'you get', 'available', 'still have', 'any '];
const GREETINGS = ['hello', 'hi', 'good morning', 'good afternoon', 'good evening', 'hey'];

/**
 * v1 brain. Deliberately boring and inspectable: when it gets an order wrong
 * you can point at the exact rule. It never creates an order by itself — a
 * human taps confirm on the draft it produces.
 */
@Injectable()
export class RulesEngine extends NluEngine {
  async parse({ text, catalog }: { text: string; catalog: CatalogItem[] }): Promise<ParsedIntent> {
    const lower = normalise(text);

    if (MENU_HINTS.some((h) => lower.includes(h))) return { kind: 'MENU', confidence: 0.9 };

    const order = this.extractOrder(lower, catalog);
    if (order.lines.length) return order;

    if (AVAIL_HINTS.some((h) => lower.includes(h))) {
      const ids = catalog.filter((c) => nameVariants(c).some((v) => lower.includes(v))).map((c) => c.id);
      if (ids.length) return { kind: 'AVAILABILITY', productIds: ids, confidence: 0.85 };
    }

    if (STATUS_HINTS.some((h) => lower.includes(h))) {
      const ref = text.match(/ORD-\d+/i)?.[0]?.toUpperCase();
      return { kind: 'ORDER_STATUS', orderRef: ref, confidence: ref ? 0.9 : 0.75 };
    }

    if (GREETINGS.some((g) => lower.startsWith(g)) && lower.length < 30) {
      return { kind: 'GREETING', confidence: 0.8 };
    }

    return { kind: 'UNKNOWN', confidence: 0.2 };
  }

  private extractOrder(lower: string, catalog: CatalogItem[]): Extract<ParsedIntent, { kind: 'ORDER' }> {
    const tokens = lower.split(/\s+/).filter(Boolean);
    const lines: { productId: string; productName: string; qty: number }[] = [];
    const matchedPhrases: string[] = [];
    const consumed = new Set<number>();

    for (const item of catalog) {
      for (const variant of nameVariants(item)) {
        const vTokens = variant.split(' ');
        for (let i = 0; i <= tokens.length - vTokens.length; i++) {
          if (consumed.has(i)) continue;
          const window = tokens.slice(i, i + vTokens.length);
          if (!vTokens.every((t, k) => fuzzyEq(window[k], t))) continue;

          // Quantity is the nearest number to the left (word or digit).
          let qty = 1;
          for (let back = i - 1; back >= Math.max(0, i - 3); back--) {
            const q = readNumber(tokens[back]);
            if (q) { qty = q; consumed.add(back); matchedPhrases.push(`${tokens[back]} ${window.join(' ')}`); break; }
          }
          if (matchedPhrases.length === 0 || !matchedPhrases[matchedPhrases.length - 1].includes(window[0])) {
            matchedPhrases.push(window.join(' '));
          }

          for (let k = 0; k < vTokens.length; k++) consumed.add(i + k);

          const existing = lines.find((l) => l.productId === item.id);
          if (existing) existing.qty += qty;
          else lines.push({ productId: item.id, productName: item.name, qty });
          break;
        }
      }
    }

    const unmatched = tokens.filter((t, i) => !consumed.has(i) && !NOISE.has(t) && !readNumber(t) && t.length > 2);
    const coverage = tokens.length ? (tokens.length - unmatched.length) / tokens.length : 0;
    const confidence = lines.length ? Math.min(0.99, 0.6 + coverage * 0.4) : 0;

    return { kind: 'ORDER', lines, confidence: round(confidence), unmatched, matchedPhrases };
  }
}

function normalise(s: string) {
  return s.toLowerCase().replace(/[^\w\s\u20B5+]/g, ' ').replace(/\s+/g, ' ').trim();
}

function readNumber(token?: string): number | null {
  if (!token) return null;
  if (/^\d{1,2}$/.test(token)) return parseInt(token, 10);
  return NUMBER_WORDS[token] ?? null;
}

/** Ghanaian spellings vary wildly. Aliases carry what fuzzy matching cannot. */
function nameVariants(item: CatalogItem): string[] {
  const base = normalise(item.name);
  const words = base.split(' ').filter((w) => !NOISE.has(w));
  return [base, words.join(' '), words[0], ...item.aliases.map(normalise)]
    .filter((v, i, arr) => v && v.length > 2 && arr.indexOf(v) === i);
}

/** Levenshtein ≤ 2 for words over 4 chars — "jelof" still finds "jollof". */
function fuzzyEq(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.startsWith(b) || b.startsWith(a)) return Math.abs(a.length - b.length) <= 2;
  if (b.length <= 4) return false;
  return levenshtein(a, b) <= 2;
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

const round = (n: number) => Math.round(n * 100) / 100;
