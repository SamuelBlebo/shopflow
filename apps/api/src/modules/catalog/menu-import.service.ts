import { Injectable } from '@nestjs/common';

export interface DraftItem { name: string; priceMinor: number; raw: string; ok: boolean }

/**
 * Owners will not fill 30 forms. They will paste the menu they already have.
 * Handles the shapes people actually type:
 *   Jollof Rice with Chicken - 45
 *   Waakye Special — GHS 35
 *   Banku & Tilapia .... 60.00
 *   Kelewele 15
 */
@Injectable()
export class MenuImportService {
  parse(text: string): DraftItem[] {
    return text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 1)
      .map((raw) => {
        const cleaned = raw.replace(/[.\u2022\-–—:]+\s*$/g, '').trim();
        const match = cleaned.match(/^(.*?)[\s.\-–—:]*(?:gh[\u20B5c]?|ghs|\u20B5)?\s*(\d+(?:[.,]\d{1,2})?)\s*$/i);
        if (!match || !match[1].trim()) {
          return { name: cleaned, priceMinor: 0, raw, ok: false };
        }
        const name = match[1].replace(/[\s.\-–—:]+$/g, '').trim();
        const cedis = parseFloat(match[2].replace(',', '.'));
        return { name, priceMinor: Math.round(cedis * 100), raw, ok: name.length > 1 && cedis > 0 };
      });
  }
}
