import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreateDiscountRequestSchemaObject,
  DiscountSchemaObject,
  DiscountTypeSchemaObject,
  UpdateDiscountRequestSchemaObject,
} from './Discount.ts';

describe('Paddle.schema.Discount', () => {
  it('reads a discount', () => {
    const discount = DiscountSchemaObject.parse({
      id: 'dsc_01',
      status: 'active',
      description: 'Launch',
      enabled_for_checkout: true,
      code: null,
      type: 'flat',
      amount: '500',
      currency_code: 'USD',
      recur: true,
      maximum_recurring_intervals: 3,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
    asserts.assertEquals(discount.maximum_recurring_intervals, 3);
    asserts.assertEquals(
      DiscountTypeSchemaObject.parse('flat_per_seat'),
      'flat_per_seat',
    );
  });

  it('needs a currency for flat discounts only', () => {
    const base = { amount: '500', description: 'x' };
    asserts.assert(
      CreateDiscountRequestSchemaObject.safeParse({ ...base, type: 'flat' })[0],
    );
    asserts.assert(
      CreateDiscountRequestSchemaObject.safeParse({
        ...base,
        type: 'flat_per_seat',
      })[0],
    );
    asserts.assertEquals(
      CreateDiscountRequestSchemaObject.parse({
        ...base,
        type: 'flat',
        currency_code: 'USD',
      })
        .currency_code,
      'USD',
    );
    asserts.assertEquals(
      CreateDiscountRequestSchemaObject.parse({ ...base, type: 'percentage' })
        .type,
      'percentage',
    );
  });

  it('limits codes to 1-32 letters or digits', () => {
    const base = { amount: '10', description: 'x', type: 'percentage' };
    asserts.assert(
      CreateDiscountRequestSchemaObject.safeParse({
        ...base,
        code: 'NO-DASH',
      })[0],
    );
    asserts.assert(
      CreateDiscountRequestSchemaObject.safeParse({
        ...base,
        code: 'A'.repeat(33),
      })[0],
    );
    asserts.assertEquals(
      CreateDiscountRequestSchemaObject.parse({ ...base, code: 'LAUNCH20' })
        .code,
      'LAUNCH20',
    );
  });

  it('accepts a partial update and rejects unknown fields', () => {
    asserts.assertEquals(
      UpdateDiscountRequestSchemaObject.parse({ status: 'archived' }).status,
      'archived',
    );
    asserts.assert(
      UpdateDiscountRequestSchemaObject.safeParse({ times_used: 1 })[0],
    );
  });
});
