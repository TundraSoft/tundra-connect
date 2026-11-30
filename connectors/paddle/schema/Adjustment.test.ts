import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  AdjustmentItemSchemaObject,
  AdjustmentSchemaObject,
  AdjustmentStatusSchemaObject,
  CreateAdjustmentRequestSchemaObject,
} from './Adjustment.ts';

describe('Paddle.schema.Adjustment', () => {
  it('reads an adjustment', () => {
    const adjustment = AdjustmentSchemaObject.parse({
      id: 'adj_01',
      action: 'chargeback',
      transaction_id: 'txn_01',
      customer_id: 'ctm_01',
      reason: 'fraud',
      currency_code: 'USD',
      status: 'approved',
      items: [{ item_id: 'txnitm_01', type: 'full', amount: null }],
      totals: { subtotal: '1', tax: '0', total: '1', currency_code: 'USD' },
      created_at: 'x',
    });
    asserts.assertEquals(adjustment.action, 'chargeback');
    asserts.assertEquals(
      AdjustmentStatusSchemaObject.parse('reversed'),
      'reversed',
    );
    asserts.assertEquals(
      AdjustmentItemSchemaObject.parse({ item_id: 'i', type: 'tax' }).type,
      'tax',
    );
  });

  it('only creates refunds and credits', () => {
    const base = { transaction_id: 'txn_01', reason: 'r', type: 'full' };
    asserts.assertEquals(
      CreateAdjustmentRequestSchemaObject.parse({ ...base, action: 'credit' })
        .action,
      'credit',
    );
    asserts.assert(
      CreateAdjustmentRequestSchemaObject.safeParse({
        ...base,
        action: 'chargeback',
      })[0],
    );
  });

  it('ties items to the adjustment type', () => {
    const base = { action: 'refund', transaction_id: 'txn_01', reason: 'r' };
    const partialItem = {
      item_id: 'txnitm_01',
      type: 'partial',
      amount: '100',
    };
    asserts.assertEquals(
      CreateAdjustmentRequestSchemaObject.parse({
        ...base,
        items: [partialItem],
      }).items
        ?.length,
      1,
    );
    for (
      const request of [
        base,
        { ...base, items: [] },
        { ...base, items: [{ ...partialItem, amount: undefined }] },
        { ...base, items: [{ ...partialItem, amount: '1.50' }] },
        { ...base, type: 'full', items: [partialItem] },
        { ...base, reason: '' },
      ]
    ) {
      asserts.assert(
        CreateAdjustmentRequestSchemaObject.safeParse(request)[0],
        JSON.stringify(request),
      );
    }
  });
});
