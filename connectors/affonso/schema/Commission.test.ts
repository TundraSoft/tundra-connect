import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  BonusSchemaObject,
  CommissionSchemaObject,
  CommissionStatusSchemaObject,
  CreateBonusRequestSchemaObject,
  CreateCommissionRequestSchemaObject,
  SalesStatusSchemaObject,
  UpdateCommissionRequestSchemaObject,
} from './Commission.ts';

const COMMISSION = {
  id: 'com_abc123',
  referral_id: 'ref_456def',
  affiliate_id: 'aff_789ghi',
  sale_amount: 99,
  sale_amount_currency: 'USD',
  commission_amount: 9.9,
  commission_currency: 'USD',
  status: 'ready_for_payment',
  sales_status: 'complete',
  hold_period_days: null,
  payment_intent_id: null,
  invoice_id: null,
  created_at: '2024-01-20T15:30:00Z',
  updated_at: '2024-01-20T15:30:00Z',
};

describe('Affonso.schema.Commission', () => {
  it('accepts a commission, with expansions and a null commission currency', () => {
    asserts.assertEquals(CommissionSchemaObject.safeParse(COMMISSION)[0], null);
    asserts.assertEquals(
      CommissionSchemaObject.safeParse({
        ...COMMISSION,
        commission_currency: null,
        referral: {
          id: 'ref_456def',
          affiliate_id: 'aff_789ghi',
          email: 'c@example.com',
          customer_id: 'cust_123',
          subscription_id: null,
          status: 'customer',
          created_at: '2024-01-18T12:00:00Z',
          converted_at: '2024-01-18T12:00:00Z',
        },
        affiliate_program: { id: 'prog_1' },
      })[0],
      null,
    );
  });

  it('accepts the system-managed statuses on a response but not on a request', () => {
    for (const status of ['processing_payout', 'refunded', 'dispute']) {
      asserts.assertEquals(
        CommissionSchemaObject.safeParse({ ...COMMISSION, status })[0],
        null,
      );
      asserts.assert(CommissionStatusSchemaObject.safeParse(status)[0]);
    }
  });

  it('rejects an unknown sales status', () => {
    asserts.assert(SalesStatusSchemaObject.safeParse('COMPLETE')[0]);
    asserts.assert(
      CommissionSchemaObject.safeParse({
        ...COMMISSION,
        sales_status: 'done',
      })[0],
    );
  });

  it('validates a create request', () => {
    asserts.assertEquals(
      CreateCommissionRequestSchemaObject.safeParse({
        referral_id: 'ref_1',
        sale_amount: 99,
        commission_amount: 0,
        sale_amount_currency: 'EUR',
        is_subscription: true,
        status: 'pending_manual_approval',
        hold_period_days: 0,
      })[0],
      null,
    );
    for (
      const bad of [
        { referral_id: 'r', sale_amount: 0, commission_amount: 1 },
        { referral_id: 'r', sale_amount: 1, commission_amount: -0.01 },
        {
          referral_id: 'r',
          sale_amount: 1,
          commission_amount: 1,
          sale_amount_currency: 'usd',
        },
        {
          referral_id: 'r',
          sale_amount: 1,
          commission_amount: 1,
          hold_period_days: 1.5,
        },
        { referral_id: 'r', sale_amount: '1', commission_amount: 1 },
        {
          referral_id: 'r',
          sale_amount: 1,
          commission_amount: 1,
          is_subscription: 'yes',
        },
      ]
    ) {
      asserts.assert(
        CreateCommissionRequestSchemaObject.safeParse(bad)[0],
        JSON.stringify(bad),
      );
    }
  });

  it('validates an update', () => {
    asserts.assertEquals(
      UpdateCommissionRequestSchemaObject.safeParse({ status: 'declined' })[0],
      null,
    );
    asserts.assert(
      UpdateCommissionRequestSchemaObject.safeParse({ status: 'refunded' })[0],
    );
  });

  it('validates a bonus request — amount bounds and no extra fields', () => {
    asserts.assertEquals(
      CreateBonusRequestSchemaObject.safeParse({
        affiliate_id: 'aff_1',
        amount: 0.0001,
      })[0],
      null,
    );
    for (
      const bad of [
        { affiliate_id: 'a', amount: 0 },
        { affiliate_id: 'a', amount: 1_000_000 },
        { affiliate_id: 'a', amount: 1, referral_id: 'r' },
        { affiliate_id: 'a', amount: 1, note: 'x'.repeat(2001) },
      ]
    ) {
      asserts.assert(
        CreateBonusRequestSchemaObject.safeParse(bad)[0],
        JSON.stringify(bad),
      );
    }
  });

  it('validates a bonus earning', () => {
    asserts.assertEquals(
      BonusSchemaObject.safeParse({
        id: 'earn_1',
        affiliate_id: 'aff_1',
        amount: 50,
        currency: 'USD',
        earning_type: 'bonus',
        status: 'ready_for_payment',
        incentive_type: 'commission',
        hold_period_days: null,
        note: null,
        created_at: '2024-01-20T15:30:00Z',
        updated_at: '2024-01-20T15:30:00Z',
      })[0],
      null,
    );
    asserts.assert(BonusSchemaObject.safeParse({ id: 'earn_1' })[0]);
  });
});
