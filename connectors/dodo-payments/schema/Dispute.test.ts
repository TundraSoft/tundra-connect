import * as asserts from '@asserts';
import { describe, it } from '@test';
import {
  DISPUTE_STAGES,
  DISPUTE_STATUSES,
  DisputeSchemaObject,
  OPEN_DISPUTE_STATUSES,
} from './Dispute.ts';

describe('DodoPayments.schema.Dispute', () => {
  const DISPUTE = {
    dispute_id: 'dsp_1',
    payment_id: 'pay_1',
    business_id: 'biz_1',
    amount: '1999',
    currency: 'USD',
    dispute_status: 'dispute_challenged',
    dispute_stage: 'pre_arbitration',
    created_at: '2026-01-02T00:00:00Z',
  };

  it('accepts a documented dispute and keeps extra fields', () => {
    const [error, dispute] = DisputeSchemaObject.safeParse({
      ...DISPUTE,
      remarks: 'Evidence sent',
      is_resolved_by_rdr: false,
      reason: 'fraudulent',
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(dispute?.remarks, 'Evidence sent');
    asserts.assertEquals(
      (dispute as Record<string, unknown>).reason,
      'fraudulent',
    );
  });

  it('keeps amount as a string, as Dodo sends it', () => {
    asserts.assertExists(
      DisputeSchemaObject.safeParse({ ...DISPUTE, amount: undefined })[0],
    );
    const [, dispute] = DisputeSchemaObject.safeParse(DISPUTE);
    asserts.assertEquals(dispute?.amount, '1999');
  });

  it('lists the documented statuses and stages', () => {
    asserts.assertEquals(DISPUTE_STATUSES.length, 7);
    asserts.assertEquals(DISPUTE_STAGES, [
      'pre_dispute',
      'dispute',
      'pre_arbitration',
    ]);
    for (const status of OPEN_DISPUTE_STATUSES) {
      asserts.assert(
        (DISPUTE_STATUSES as readonly string[]).includes(status),
        status,
      );
    }
  });
});
