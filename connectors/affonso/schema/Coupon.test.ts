import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CouponProviderRecordSchemaObject,
  CouponSchemaObject,
  CreateCouponRequestSchemaObject,
} from './Coupon.ts';

const COUPON = {
  id: 'cpn_abc123',
  code: 'SAVE25',
  affiliate_id: 'aff_123',
  discount_type: 'percentage',
  discount_value: 25,
  duration: 'forever',
  duration_in_months: null,
  currency: null,
  product_ids: [],
  provider: 'stripe',
  provider_coupon_id: 'promo_abc123',
  provider_promo_code_id: 'pc_abc123',
  provider_records: [{
    provider: 'stripe',
    provider_coupon_id: 'promo_abc123',
    provider_promo_code_id: 'pc_abc123',
    created_at: '2024-01-15T10:30:00Z',
  }],
  created_at: '2024-01-15T10:30:00Z',
  updated_at: null,
};

describe('Affonso.schema.Coupon', () => {
  it('accepts a coupon, with an embedded affiliate', () => {
    asserts.assertEquals(CouponSchemaObject.safeParse(COUPON)[0], null);
    asserts.assertEquals(
      CouponSchemaObject.safeParse({
        ...COUPON,
        affiliate: {
          id: 'aff_123',
          name: 'John Doe',
          email: 'john@example.com',
          tracking_id: 'PARTNER123',
          source: 'api',
          onboarding_completed: true,
          group_id: null,
          created_at: '2024-01-15T10:30:00Z',
        },
      })[0],
      null,
    );
  });

  it('rejects an unknown discount type or duration', () => {
    asserts.assert(
      CouponSchemaObject.safeParse({ ...COUPON, discount_type: 'amount' })[0],
    );
    asserts.assert(
      CouponSchemaObject.safeParse({ ...COUPON, duration: 'monthly' })[0],
    );
  });

  it('requires the provider on a provider record', () => {
    asserts.assert(
      CouponProviderRecordSchemaObject.safeParse({
        provider_coupon_id: 'x',
      })[0],
    );
  });

  it('validates a create request', () => {
    asserts.assertEquals(
      CreateCouponRequestSchemaObject.safeParse({
        affiliate_id: 'aff_123',
        code: '10-OFF',
        discount_type: 'fixed',
        discount_value: 10,
        duration: 'once',
        currency: 'USD',
        product_ids: ['prod_1'],
      })[0],
      null,
    );
    for (
      const bad of [
        {
          affiliate_id: 'a',
          code: '',
          discount_type: 'fixed',
          discount_value: 1,
          duration: 'once',
        },
        {
          affiliate_id: 'a',
          code: 'A'.repeat(51),
          discount_type: 'fixed',
          discount_value: 1,
          duration: 'once',
        },
        {
          affiliate_id: 'a',
          code: 'SAVE_25',
          discount_type: 'fixed',
          discount_value: 1,
          duration: 'once',
        },
        {
          affiliate_id: 'a',
          code: 'X',
          discount_type: 'fixed',
          discount_value: 0,
          duration: 'once',
        },
        {
          affiliate_id: 'a',
          code: 'X',
          discount_type: 'fixed',
          discount_value: 1,
          duration: 'repeating',
          duration_in_months: 0,
        },
        {
          affiliate_id: 'a',
          code: 'X',
          discount_type: 'fixed',
          discount_value: 1,
          duration: 'once',
          currency: 'usd',
        },
      ]
    ) {
      asserts.assert(
        CreateCouponRequestSchemaObject.safeParse(bad)[0],
        JSON.stringify(bad),
      );
    }
  });
});
