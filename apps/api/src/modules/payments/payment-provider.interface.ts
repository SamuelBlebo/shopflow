export interface ChargeRequest { orderRef: string; amountMinor: number; payerPhone: string }
export interface ChargeResult { externalRef: string; pending: boolean }

/**
 * v1 is ManualProvider (staff paste the MoMo reference from the SMS).
 * MTN / Telecel / AirtelTigo implement the same interface, so the
 * verification queue UI never changes — it just gets quieter.
 */
export abstract class PaymentProvider {
  abstract readonly name: string;
  abstract charge(req: ChargeRequest): Promise<ChargeResult>;
  abstract verify(externalRef: string): Promise<'VERIFIED' | 'REJECTED' | 'PENDING'>;
}
