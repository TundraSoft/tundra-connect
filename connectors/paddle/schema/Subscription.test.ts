import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CancelSubscriptionRequestSchemaObject,
  ChargeSubscriptionRequestSchemaObject,
  PauseSubscriptionRequestSchemaObject,
  ResumeSubscriptionRequestSchemaObject,
  ScheduledChangeSchemaObject,
  SubscriptionSchemaObject,
  SubscriptionStatusSchemaObject,
  UpdateSubscriptionRequestSchemaObject,
} from './Subscription.ts';

const PRICE = {
  id: 'pri_01',
  product_id: 'pro_01',
  description: 'Monthly',
  billing_cycle: { interval: 'month', frequency: 1 },
  tax_mode: 'account_setting',
  unit_price: { amount: '1000', currency_code: 'USD' },
  status: 'active',
};

const SUBSCRIPTION = {
  id: 'sub_01',
  status: 'paused',
  customer_id: 'ctm_01',
  address_id: 'add_01',
  currency_code: 'USD',
  created_at: 'x',
  updated_at: 'x',
  collection_mode: 'automatic',
  current_billing_period: null,
  billing_cycle: { interval: 'month', frequency: 1 },
  scheduled_change: null,
  management_urls: { update_payment_method: null, cancel: 'https://c' },
  items: [{ status: 'active', quantity: 1, recurring: true, price: PRICE }],
};

describe('Paddle.schema.Subscription', () => {
  it('reads a paused subscription with no billing period', () => {
    const sub = SubscriptionSchemaObject.parse(SUBSCRIPTION);
    asserts.assertEquals(sub.current_billing_period, null);
    asserts.assertEquals(sub.management_urls?.update_payment_method, null);
    asserts.assertEquals(
      SubscriptionStatusSchemaObject.parse('trialing'),
      'trialing',
    );
    asserts.assert(SubscriptionStatusSchemaObject.safeParse('expired')[0]);
  });

  it('reads a scheduled change', () => {
    asserts.assertEquals(
      ScheduledChangeSchemaObject.parse({
        action: 'pause',
        effective_at: 'x',
        resume_at: 'y',
      }).resume_at,
      'y',
    );
    asserts.assert(
      ScheduledChangeSchemaObject.safeParse({
        action: 'upgrade',
        effective_at: 'x',
      })[0],
    );
  });

  it('needs a proration mode to change items or the billing date', () => {
    const items = [{ price_id: 'pri_02', quantity: 1 }];
    asserts.assert(
      UpdateSubscriptionRequestSchemaObject.safeParse({ items })[0],
    );
    asserts.assert(
      UpdateSubscriptionRequestSchemaObject.safeParse({
        next_billed_at: '2026-03-01T00:00:00Z',
      })[0],
    );
    asserts.assertEquals(
      UpdateSubscriptionRequestSchemaObject.parse({
        items,
        proration_billing_mode: 'do_not_bill',
      }).proration_billing_mode,
      'do_not_bill',
    );
    asserts.assertEquals(
      UpdateSubscriptionRequestSchemaObject.parse({ custom_data: { a: 1 } })
        .custom_data,
      { a: 1 },
    );
  });

  it('only accepts null for scheduled_change', () => {
    asserts.assertEquals(
      UpdateSubscriptionRequestSchemaObject.parse({ scheduled_change: null }),
      { scheduled_change: null },
    );
    asserts.assert(
      UpdateSubscriptionRequestSchemaObject.safeParse({
        scheduled_change: { action: 'cancel' },
      })[0],
    );
  });

  it('validates cancel, pause, resume and charge requests', () => {
    asserts.assertEquals(CancelSubscriptionRequestSchemaObject.parse({}), {});
    asserts.assert(
      CancelSubscriptionRequestSchemaObject.safeParse({
        effective_from: 'later',
      })[0],
    );
    asserts.assertEquals(
      PauseSubscriptionRequestSchemaObject.parse({
        resume_at: null,
        on_resume: 'continue_existing_billing_period',
      }).resume_at,
      null,
    );
    asserts.assertEquals(
      ResumeSubscriptionRequestSchemaObject.parse({
        effective_from: '2026-06-01T00:00:00Z',
      })
        .effective_from,
      '2026-06-01T00:00:00Z',
    );
    asserts.assert(
      ChargeSubscriptionRequestSchemaObject.safeParse({
        items: [{ price_id: 'pri_01', quantity: 1 }],
      })[0],
    );
  });
});
