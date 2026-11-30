import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  BillingDetailsRequestSchemaObject,
  CreateTransactionRequestSchemaObject,
  TransactionItemRequestSchemaObject,
  TransactionPaymentSchemaObject,
  TransactionSchemaObject,
  TransactionStatusSchemaObject,
  TransactionTotalsSchemaObject,
  UpdateTransactionRequestSchemaObject,
} from './Transaction.ts';

const PRICE = {
  id: 'pri_01',
  product_id: 'pro_01',
  description: 'Monthly',
  billing_cycle: null,
  tax_mode: 'account_setting',
  unit_price: { amount: '1000', currency_code: 'USD' },
  status: 'active',
};

const TRANSACTION = {
  id: 'txn_01',
  status: 'ready',
  currency_code: 'USD',
  origin: 'api',
  collection_mode: 'automatic',
  items: [{ price: PRICE, quantity: 1 }],
  details: {
    totals: { subtotal: '1000', tax: '0', total: '1000', currency_code: 'USD' },
  },
  payments: [],
  checkout: { url: null },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('Paddle.schema.Transaction', () => {
  it('reads a transaction, including a checkout with no URL yet', () => {
    const txn = TransactionSchemaObject.parse(TRANSACTION);
    asserts.assertEquals(txn.checkout?.url, null);
    asserts.assertEquals(txn.items[0]?.price.id, 'pri_01');
    asserts.assertEquals(
      TransactionStatusSchemaObject.parse('past_due'),
      'past_due',
    );
    asserts.assert(TransactionStatusSchemaObject.safeParse('refunded')[0]);
  });

  it('reads included customer, address and discount', () => {
    const txn = TransactionSchemaObject.parse({
      ...TRANSACTION,
      customer: {
        id: 'ctm_01',
        email: 'ada@example.com',
        status: 'active',
        created_at: 'x',
        updated_at: 'x',
      },
      discount: null,
      business: { id: 'biz_01' },
    });
    asserts.assertEquals(txn.customer?.id, 'ctm_01');
    asserts.assertEquals(
      (txn as Record<string, unknown>).business,
      { id: 'biz_01' },
    );
  });

  it('reads totals and payments', () => {
    asserts.assertEquals(
      TransactionTotalsSchemaObject.parse({
        subtotal: '1',
        tax: '0',
        total: '1',
        fee: null,
        earnings: null,
        currency_code: 'USD',
      }).fee,
      null,
    );
    asserts.assertEquals(
      TransactionPaymentSchemaObject.parse({
        payment_attempt_id: 'a',
        amount: '1000',
        status: 'captured',
        error_code: null,
        created_at: 'x',
        captured_at: 'y',
      }).status,
      'captured',
    );
  });

  it('accepts catalog and non-catalog items, nothing else', () => {
    asserts.assertEquals(
      TransactionItemRequestSchemaObject.parse({
        price_id: 'pri_01',
        quantity: 2,
      }),
      { price_id: 'pri_01', quantity: 2 },
    );
    asserts.assertEquals(
      TransactionItemRequestSchemaObject.parse({
        price: { description: 'x' },
        quantity: 1,
      })
        .quantity,
      1,
    );
    for (
      const item of [
        { price_id: 'pri_01' },
        { price_id: 'pri_01', quantity: 0 },
        { price_id: '', quantity: 1 },
        { price_id: 'pri_01', price: {}, quantity: 1 },
      ]
    ) {
      asserts.assert(
        TransactionItemRequestSchemaObject.safeParse(item)[0],
        JSON.stringify(item),
      );
    }
  });

  it('validates a create request', () => {
    const items = [{ price_id: 'pri_01', quantity: 1 }];
    asserts.assertEquals(
      CreateTransactionRequestSchemaObject.parse({ items }).items,
      items,
    );
    asserts.assert(
      CreateTransactionRequestSchemaObject.safeParse({ items: [] })[0],
    );
    asserts.assert(
      CreateTransactionRequestSchemaObject.safeParse({
        items,
        status: 'paid',
      })[0],
    );
    asserts.assert(
      CreateTransactionRequestSchemaObject.safeParse({
        items,
        collection_mode: 'manual',
      })[0],
    );
    asserts.assertEquals(
      CreateTransactionRequestSchemaObject.parse({
        items,
        collection_mode: 'manual',
        status: 'billed',
        billing_details: BillingDetailsRequestSchemaObject.parse({
          payment_terms: { interval: 'day', frequency: 30 },
        }),
      }).status,
      'billed',
    );
  });

  it('allows only billed or canceled as an update status', () => {
    asserts.assertEquals(
      UpdateTransactionRequestSchemaObject.parse({ status: 'canceled' }).status,
      'canceled',
    );
    asserts.assert(
      UpdateTransactionRequestSchemaObject.safeParse({ status: 'paid' })[0],
    );
  });
});
