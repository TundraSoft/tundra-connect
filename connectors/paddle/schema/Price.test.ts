import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  CreatePriceRequestSchemaObject,
  PriceQuantitySchemaObject,
  PriceSchemaObject,
  TrialPeriodSchemaObject,
  UnitPriceOverrideSchemaObject,
  UpdatePriceRequestSchemaObject,
} from './Price.ts';

const PRICE = {
  id: 'pri_01',
  product_id: 'pro_01',
  description: 'Monthly',
  billing_cycle: { interval: 'month', frequency: 1 },
  tax_mode: 'account_setting',
  unit_price: { amount: '1000', currency_code: 'USD' },
  status: 'active',
};

describe('Paddle.schema.Price', () => {
  it('reads recurring and one-time prices', () => {
    asserts.assertEquals(
      PriceSchemaObject.parse(PRICE).billing_cycle?.interval,
      'month',
    );
    asserts.assertEquals(
      PriceSchemaObject.parse({ ...PRICE, billing_cycle: null }).billing_cycle,
      null,
    );
    asserts.assert(
      PriceSchemaObject.safeParse({ ...PRICE, billing_cycle: undefined })[0],
    );
  });

  it('reads trials, overrides and quantity limits', () => {
    asserts.assertEquals(
      TrialPeriodSchemaObject.parse({
        interval: 'day',
        frequency: 14,
        requires_payment_method: true,
      }).frequency,
      14,
    );
    asserts.assertEquals(
      UnitPriceOverrideSchemaObject.parse({
        country_codes: ['IN'],
        unit_price: { amount: '49900', currency_code: 'INR' },
      }).country_codes,
      ['IN'],
    );
    asserts.assertEquals(
      PriceQuantitySchemaObject.parse({ minimum: 1, maximum: 5 }).maximum,
      5,
    );
  });

  it('validates a create request', () => {
    const request = {
      description: 'Monthly',
      product_id: 'pro_01',
      unit_price: { amount: '1000', currency_code: 'USD' },
      billing_cycle: { interval: 'month' as const, frequency: 1 },
      unit_price_overrides: [{
        country_codes: ['IN'],
        unit_price: { amount: '49900', currency_code: 'INR' },
      }],
    };
    asserts.assertEquals(
      CreatePriceRequestSchemaObject.parse(request),
      request,
    );
    for (
      const bad of [
        { ...request, description: '' },
        { ...request, product_id: undefined },
        { ...request, tax_mode: 'sometimes' },
        {
          ...request,
          unit_price_overrides: [{
            country_codes: ['in'],
            unit_price: request.unit_price,
          }],
        },
        {
          ...request,
          unit_price_overrides: [{
            country_codes: [],
            unit_price: request.unit_price,
          }],
        },
      ]
    ) {
      asserts.assert(
        CreatePriceRequestSchemaObject.safeParse(bad)[0],
        JSON.stringify(bad),
      );
    }
  });

  it('does not let an update move a price to another product', () => {
    asserts.assert(
      UpdatePriceRequestSchemaObject.safeParse({ product_id: 'pro_02' })[0],
    );
    asserts.assertEquals(
      UpdatePriceRequestSchemaObject.parse({ status: 'archived' }).status,
      'archived',
    );
  });
});
