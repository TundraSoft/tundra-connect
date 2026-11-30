import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  AffiliateSchemaObject,
  AffiliateStatusSchemaObject,
  CreateAffiliateRequestSchemaObject,
  InvoiceDetailsUpdateSchemaObject,
  PayoutDetailsSchemaObject,
  PortalTokenSchemaObject,
  UpdateAffiliateRequestSchemaObject,
} from './Affiliate.ts';

const AFFILIATE = {
  id: 'aff_1',
  name: 'John Doe',
  email: 'john@example.com',
  tracking_id: 'john-doe',
  source: 'api',
  partnership_status: 'APPROVED',
  onboarding_completed: true,
  group_id: null,
  created_at: '2024-01-15T10:30:00Z',
};

describe('Affonso.schema.Affiliate', () => {
  it('accepts an affiliate, with a null partnership and unknown extra fields', () => {
    asserts.assertEquals(AffiliateSchemaObject.safeParse(AFFILIATE)[0], null);
    const [error, value] = AffiliateSchemaObject.safeParse({
      ...AFFILIATE,
      partnership_status: null,
      brand_new_field: 1,
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(
      (value as Record<string, unknown>).brand_new_field,
      1,
    );
  });

  it('accepts the slimmer copy a coupon embeds (no partnership_status)', () => {
    const { partnership_status: _, ...slim } = AFFILIATE;
    asserts.assertEquals(AffiliateSchemaObject.safeParse(slim)[0], null);
  });

  it('accepts every documented expansion', () => {
    const [error] = AffiliateSchemaObject.safeParse({
      ...AFFILIATE,
      promoCodes: [{
        code: 'JOHN25',
        promo_code_id: null,
        coupon_id: 'coupon_123',
        discount_type: 'percentage',
        discount_value: 25,
        duration: 'forever',
        created_at: '2024-01-15T10:30:00Z',
      }],
      commissionOverrides: [{ id: 'override_123', amount: 15 }],
      invoiceDetails: {
        company_name: 'John LLC',
        first_name: 'John',
        last_name: 'Doe',
        address_line_1: '123 Main St',
        address_line_2: null,
        city: 'New York',
        postal_code: '10001',
        state: 'NY',
        country: 'US',
        vat_id: null,
        tax_id: null,
        vat_validated: false,
        vat_validated_at: null,
      },
      payoutMethod: { type: 'paypal', details: { email: 'john@example.com' } },
    });
    asserts.assertEquals(error, null);
  });

  it('rejects an unknown partnership status or a missing field', () => {
    asserts.assert(
      AffiliateSchemaObject.safeParse({
        ...AFFILIATE,
        partnership_status: 'approved',
      })[0],
    );
    const { email: _, ...noEmail } = AFFILIATE;
    asserts.assert(AffiliateSchemaObject.safeParse(noEmail)[0]);
  });

  it('accepts only the lowercase request statuses', () => {
    asserts.assertEquals(
      AffiliateStatusSchemaObject.safeParse('pending')[0],
      null,
    );
    asserts.assert(AffiliateStatusSchemaObject.safeParse('PENDING')[0]);
  });

  it('validates a create request', () => {
    asserts.assertEquals(
      CreateAffiliateRequestSchemaObject.safeParse({
        name: 'Jane Smith',
        email: 'jane@example.com',
        tracking_id: 'janesmith-2024',
        country_code: 'US',
        payout_method: 'wire_transfer',
        payout_details: { bank_name: 'B', iban: 'DE00' },
        metadata: { plan: 'pro' },
      })[0],
      null,
    );
    for (
      const bad of [
        { name: 'J', email: 'not-an-email' },
        { name: 'J', email: 'j@x.com', tracking_id: 'UPPER' },
        { name: 'J', email: 'j@x.com', country_code: 'USA' },
        { name: 'J', email: 'j@x.com', payout_method: 'venmo' },
        { name: 'J', email: 'j@x.com', extra: true },
        { name: 'x'.repeat(101), email: 'j@x.com' },
      ]
    ) {
      asserts.assert(
        CreateAffiliateRequestSchemaObject.safeParse(bad)[0],
        JSON.stringify(bad),
      );
    }
  });

  it('rejects an unknown or malformed payout detail', () => {
    asserts.assert(PayoutDetailsSchemaObject.safeParse({ email: 'nope' })[0]);
    asserts.assert(PayoutDetailsSchemaObject.safeParse({ venmo: 'x' })[0]);
  });

  it('validates an update, allowing null to clear', () => {
    asserts.assertEquals(
      UpdateAffiliateRequestSchemaObject.safeParse({
        group_id: null,
        company_name: null,
        external_user_id: null,
        metadata: null,
        invoice_details: { first_name: 'J', state: null },
      })[0],
      null,
    );
    asserts.assert(
      UpdateAffiliateRequestSchemaObject.safeParse({ name: null })[0],
    );
  });

  it('refuses the read-only VAT fields on an invoice update', () => {
    asserts.assert(
      InvoiceDetailsUpdateSchemaObject.safeParse({ vat_validated: true })[0],
    );
  });

  it('validates a portal token', () => {
    asserts.assertEquals(
      PortalTokenSchemaObject.safeParse({
        token: 'eyJ',
        portalUrl: 'https://x.affonso.io/auth/token?token=eyJ',
        expiresAt: '2026-04-19T12:05:00.000Z',
      })[0],
      null,
    );
    asserts.assert(PortalTokenSchemaObject.safeParse({ token: 'eyJ' })[0]);
  });
});
