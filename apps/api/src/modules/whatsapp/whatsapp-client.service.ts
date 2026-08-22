import { Injectable, Logger } from '@nestjs/common';
import { Business } from '@prisma/client';
import { decryptSecret } from '../../common/crypto';

/** Thin wrapper over the Meta Cloud API send endpoint. */
@Injectable()
export class WhatsAppClient {
  private readonly log = new Logger('WhatsAppClient');

  private url(business: Business) {
    const version = process.env.META_GRAPH_VERSION || 'v21.0';
    return `https://graph.facebook.com/${version}/${business.waPhoneNumberId}/messages`;
  }

  private token(business: Business) {
    if (!business.waAccessToken) throw new Error('This business has no WhatsApp token.');
    return decryptSecret(business.waAccessToken);
  }

  /** Free-form text. Only legal inside the 24-hour customer service window. */
  async sendText(business: Business, toPhoneE164: string, body: string): Promise<string | null> {
    return this.post(business, {
      messaging_product: 'whatsapp',
      to: toPhoneE164.replace('+', ''),
      type: 'text',
      text: { preview_url: false, body },
    });
  }

  /** Outside the window, only approved templates go through. */
  async sendTemplate(business: Business, toPhoneE164: string, name: string, params: string[]) {
    return this.post(business, {
      messaging_product: 'whatsapp',
      to: toPhoneE164.replace('+', ''),
      type: 'template',
      template: {
        name,
        language: { code: 'en' },
        components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) }],
      },
    });
  }

  private async post(business: Business, payload: unknown): Promise<string | null> {
    if (!business.waPhoneNumberId || !business.waAccessToken) {
      this.log.warn(`[dry-run] ${business.name} is not connected — message not sent: ${JSON.stringify(payload)}`);
      return null;
    }
    const res = await fetch(this.url(business), {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token(business)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      this.log.error(`Send failed ${res.status}: ${await res.text()}`);
      return null;
    }
    const json = (await res.json()) as any;
    return json?.messages?.[0]?.id ?? null;
  }
}
