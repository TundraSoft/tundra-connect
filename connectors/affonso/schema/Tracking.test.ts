import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  ClickSchemaObject,
  ConversionSchemaObject,
  CreateConversionRequestSchemaObject,
  RecordSignupRequestSchemaObject,
  RefundConversionRequestSchemaObject,
  TrackClickRequestSchemaObject,
} from './Tracking.ts';

const CONVERSION = {
  id: 'com_abc123',
  referral_id: 'ref_456def',
  affiliate_id: 'aff_789ghi',
  sale_amount: 99,
  sale_amount_currency: 'USD',
  commission_amount: 29.7,
  commission_currency: 'USD',
  status: 'ready_for_payment',
  sales_status: 'complete',
  hold_period_days: null,
  payment_intent_id: null,
  invoice_id: null,
  earning_id: 'earn_123abc',
  earning_type: 'direct_commission',
  external_event_id: 'inv_2026_000145',
  calculation_mode: 'auto',
  matched_incentive_id: 'inc_monthly_001',
  commission_created: true,
  activity_outcome: 'commission_created',
  created_at: '2026-06-22T12:00:00.000Z',
  updated_at: '2026-06-22T12:00:00.000Z',
};

describe('Affonso.schema.Tracking', () => {
  it('validates a click request — camelCase, capped lengths, no extras', () => {
    asserts.assertEquals(
      TrackClickRequestSchemaObject.safeParse({
        trackingId: 'PARTNER123',
        referrer: 'https://partner-blog.com/review',
        utmSource: 'partner-blog',
        sub1: 'a',
        ttclid: 't',
      })[0],
      null,
    );
    asserts.assert(
      TrackClickRequestSchemaObject.safeParse({ tracking_id: 'x' })[0],
    );
    asserts.assert(
      TrackClickRequestSchemaObject.safeParse({
        trackingId: 'x',
        utmSource: 'x'.repeat(256),
      })[0],
    );
    asserts.assert(
      TrackClickRequestSchemaObject.safeParse({
        trackingId: 'x',
        ip: 'x'.repeat(46),
      })[0],
    );
  });

  it('validates a click', () => {
    asserts.assertEquals(
      ClickSchemaObject.safeParse({
        id: 'clk_xyz789',
        trackingId: 'PARTNER123',
        createdAt: '2024-01-25T12:00:00Z',
      })[0],
      null,
    );
    asserts.assert(ClickSchemaObject.safeParse({ id: 'clk_1' })[0]);
  });

  it('validates a signup request', () => {
    asserts.assertEquals(
      RecordSignupRequestSchemaObject.safeParse({
        click_id: 'clk_1',
        external_user_id: 'user_42',
      })[0],
      null,
    );
    asserts.assert(
      RecordSignupRequestSchemaObject.safeParse({
        click_id: 'clk_1',
        email: 'nope',
      })[0],
    );
    asserts.assert(
      RecordSignupRequestSchemaObject.safeParse({ email: 'a@b.co' })[0],
    );
  });

  it('validates a conversion request', () => {
    asserts.assertEquals(
      CreateConversionRequestSchemaObject.safeParse({
        customer_id: 'cust_123',
        email: 'alex@example.com',
        name: 'Alex Taylor',
        sale_amount: 99,
        sale_amount_currency: 'USD',
        external_event_id: 'inv_2026_000145',
        sales_status: 'complete',
        is_subscription: true,
        interval: 'monthly',
        price_ids: ['price_monthly_usd'],
        status: 'dispute',
      })[0],
      null,
    );
    for (
      const bad of [
        { customer_id: 'c', sale_amount: 99 },
        { customer_id: 'c', sale_amount: 0, external_event_id: 'e' },
        {
          customer_id: 'c',
          sale_amount: 1,
          external_event_id: 'e',
          interval: 'weekly',
        },
        { customer_id: 'c', sale_amount: 1, external_event_id: 'e', amount: 1 },
      ]
    ) {
      asserts.assert(
        CreateConversionRequestSchemaObject.safeParse(bad)[0],
        JSON.stringify(bad),
      );
    }
  });

  it('accepts a created conversion and a refund response', () => {
    asserts.assertEquals(ConversionSchemaObject.safeParse(CONVERSION)[0], null);
    const {
      commission_created: _a,
      activity_outcome: _b,
      ...refunded
    } = CONVERSION;
    asserts.assertEquals(
      ConversionSchemaObject.safeParse({
        ...refunded,
        sale_amount: 49.5,
        sales_status: 'partial_refunded',
        matched_incentive_id: null,
      })[0],
      null,
    );
    asserts.assert(
      ConversionSchemaObject.safeParse({ ...CONVERSION, sale_amount: '99' })[0],
    );
  });

  it('validates a refund request — empty means a full refund', () => {
    asserts.assertEquals(
      RefundConversionRequestSchemaObject.safeParse({})[0],
      null,
    );
    asserts.assertEquals(
      RefundConversionRequestSchemaObject.safeParse({
        amount: 49.5,
        currency: 'USD',
        reason: 'chargeback',
        external_event_id: 'refund_evt_123',
        refunded_at: '2026-06-22T16:10:00.000Z',
      })[0],
      null,
    );
    asserts.assert(
      RefundConversionRequestSchemaObject.safeParse({ amount: 0 })[0],
    );
    asserts.assert(
      RefundConversionRequestSchemaObject.safeParse({
        amount: 1,
        note: 'x',
      })[0],
    );
  });
});
