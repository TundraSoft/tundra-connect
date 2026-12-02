import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  PayoutSchemaObject,
  PayoutStatusSchemaObject,
  PayoutTransactionSchemaObject,
  UpdatePayoutRequestSchemaObject,
} from './Payout.ts';

const PAYOUT = {
  id: 'pay_abc123',
  affiliateId: 'aff_456def',
  invoiceNumber: 1001,
  amount: 150,
  status: 'pending',
  paymentMethod: 'paypal',
  paymentReference: null,
  processedAt: null,
  managedPayout: true,
  affiliate: { name: 'John Doe', email: 'john@example.com' },
  createdAt: '2024-01-25T10:00:00Z',
  updatedAt: '2024-01-25T10:00:00Z',
};

describe('Affonso.schema.Payout', () => {
  it('accepts a payout, with and without transactions', () => {
    asserts.assertEquals(PayoutSchemaObject.safeParse(PAYOUT)[0], null);
    asserts.assertEquals(
      PayoutSchemaObject.safeParse({
        ...PAYOUT,
        affiliate: null,
        transactions: [{
          id: 'txn_123',
          amount: 50,
          commission: {
            id: 'com_456',
            amount: 100,
            commissionAmount: 50,
            createdAt: '2024-01-20T10:00:00Z',
          },
          createdAt: '2024-01-25T10:00:00Z',
        }],
      })[0],
      null,
    );
  });

  it('rejects a snake_case payout and an unknown status', () => {
    asserts.assert(
      PayoutSchemaObject.safeParse({
        id: 'pay_1',
        affiliate_id: 'aff_1',
        invoice_number: 1,
        amount: 1,
        status: 'pending',
      })[0],
    );
    asserts.assert(PayoutStatusSchemaObject.safeParse('paid')[0]);
  });

  it('rejects a transaction missing its amount', () => {
    asserts.assert(
      PayoutTransactionSchemaObject.safeParse({
        id: 'txn_1',
        createdAt: '2024-01-25T10:00:00Z',
      })[0],
    );
  });

  it('validates an update — status required, reference capped', () => {
    asserts.assertEquals(
      UpdatePayoutRequestSchemaObject.safeParse({
        status: 'completed',
        paymentMethod: 'paypal',
        paymentReference: 'PAYPAL-TXN-123456',
      })[0],
      null,
    );
    asserts.assert(
      UpdatePayoutRequestSchemaObject.safeParse({ paymentMethod: 'paypal' })[0],
    );
    asserts.assert(
      UpdatePayoutRequestSchemaObject.safeParse({
        status: 'completed',
        paymentReference: 'x'.repeat(256),
      })[0],
    );
  });
});
