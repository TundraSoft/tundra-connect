import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateReferralRequestSchemaObject,
  ReferralSchemaObject,
  ReferralStatsSchemaObject,
  ReferralStatusSchemaObject,
  UpdateReferralRequestSchemaObject,
} from './Referral.ts';

const REFERRAL = {
  id: 'ref_abc123',
  affiliate_id: 'aff_456def',
  email: 'customer@example.com',
  customer_id: 'cust_123',
  external_user_id: 'user_42',
  subscription_id: null,
  status: 'customer',
  name: 'John Doe',
  metadata: { plan: 'enterprise' },
  created_at: '2024-01-20T15:30:00Z',
  converted_at: '2024-01-20T15:30:00Z',
};

describe('Affonso.schema.Referral', () => {
  it('accepts a full referral and the slim embedded copy', () => {
    asserts.assertEquals(ReferralSchemaObject.safeParse(REFERRAL)[0], null);
    asserts.assertEquals(
      ReferralSchemaObject.safeParse({
        id: 'ref_1',
        affiliate_id: 'aff_1',
        email: null,
        status: 'lead',
        created_at: '2024-01-18T12:00:00Z',
        converted_at: null,
      })[0],
      null,
    );
  });

  it('rejects an unknown status, including the webhook-only CLICK', () => {
    asserts.assert(
      ReferralSchemaObject.safeParse({ ...REFERRAL, status: 'CUSTOMER' })[0],
    );
    asserts.assert(ReferralStatusSchemaObject.safeParse('click')[0]);
  });

  it('validates stats', () => {
    asserts.assertEquals(
      ReferralStatsSchemaObject.safeParse({
        total_revenue: 297,
        total_commission: 29.7,
        total_orders: 3,
        last_order_at: null,
      })[0],
      null,
    );
    asserts.assert(
      ReferralStatsSchemaObject.safeParse({
        total_revenue: 1,
        total_commission: 1,
        total_orders: 1.5,
        last_order_at: null,
      })[0],
    );
  });

  it('validates a create request', () => {
    asserts.assertEquals(
      CreateReferralRequestSchemaObject.safeParse({
        affiliate_id: 'aff_1',
        email: 'new@example.com',
        click_id: 'clk_1',
        status: 'trialing',
        metadata: { source: 'webinar' },
      })[0],
      null,
    );
    asserts.assert(
      CreateReferralRequestSchemaObject.safeParse({ affiliate_id: 'aff_1' })[0],
    );
    asserts.assert(
      CreateReferralRequestSchemaObject.safeParse({
        affiliate_id: 'aff_1',
        email: 'x@y.com',
        nope: 1,
      })[0],
    );
  });

  it('validates an update, allowing null on the ids', () => {
    asserts.assertEquals(
      UpdateReferralRequestSchemaObject.safeParse({
        customer_id: null,
        subscription_id: null,
      })[0],
      null,
    );
    asserts.assert(
      UpdateReferralRequestSchemaObject.safeParse({ email: null })[0],
    );
  });
});
