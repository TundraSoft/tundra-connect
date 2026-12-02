import * as asserts from '@asserts';
import { describe, it } from '@test';
import { WEBHOOK_EVENT_TYPES, WebhookEventSchemaObject } from './Webhook.ts';

describe('Affonso.schema.Webhook', () => {
  it('accepts an event envelope', () => {
    const [error, event] = WebhookEventSchemaObject.safeParse({
      id: 'evt_abc123',
      type: 'transaction.paid',
      createdAt: '2024-01-15T10:30:00.000Z',
      data: { transactionId: 'txn_1', commissionAmount: 9.9 },
    });
    asserts.assertEquals(error, null);
    asserts.assertEquals(event?.data.commissionAmount, 9.9);
  });

  it('accepts an event type Affonso adds later', () => {
    asserts.assertEquals(
      WebhookEventSchemaObject.safeParse({
        id: 'evt_1',
        type: 'campaign.created',
        createdAt: '2024-01-15T10:30:00.000Z',
        data: {},
      })[0],
      null,
    );
  });

  it('rejects a body without the envelope', () => {
    asserts.assert(
      WebhookEventSchemaObject.safeParse({ referralId: 'ref_1' })[0],
    );
    asserts.assert(
      WebhookEventSchemaObject.safeParse({
        id: 'evt_1',
        type: 'x',
        createdAt: 'y',
        data: null,
      })[0],
    );
  });

  it('lists every documented event type once', () => {
    asserts.assertEquals(
      new Set(WEBHOOK_EVENT_TYPES).size,
      WEBHOOK_EVENT_TYPES.length,
    );
    asserts.assert(WEBHOOK_EVENT_TYPES.includes('referral.converted'));
  });
});
